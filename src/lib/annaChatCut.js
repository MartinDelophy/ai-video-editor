import { requestsSingleSpeechClip, reviewMode, speechIntent, SPEECH_REVIEW_TOOL } from "./speechIntent.js";
import { CHATCUT_FRAME_TOOL } from "./chatCutMedia.js";
import { requestAnnaChatCompletion } from "./annaRuntime.js";

// Only inspections and a validated preview are callable by the model. Applying
// remains an explicit editor action; never execute model-supplied JavaScript.
export const CHATCUT_TOOLS = new Set([
  "timeline_animation_generate", "timeline_image_generate", "timeline_video_generate", "timeline_ai_process", "timeline_ai_preview", "timeline_ai_result_frames",
  "timeline_ui_inspect", "timeline_ui_navigate", "timeline_ui_control", "timeline_preview_seek",
  "timeline_voice_catalog", "timeline_project_inspect", "timeline_track_inspect", "timeline_clip_inspect",
  "timeline_transcript_inspect", "timeline_assets_inspect", "timeline_markers_inspect", "timeline_edit_preview",
]);
export async function runAnnaChatCut({ instruction, speechReview = false, generationCommand = null, referencedAssets = [], history = [], tools, execute, image, captureFrame, inspectMedia, language, signal, onStage, onAssets, onActivity, autoApply = false, voice = false, complete = requestAnnaChatCompletion }) {
  const trace = async (name, args, action) => {
    const id = crypto.randomUUID();
    const startedAt = Date.now();
    const input = Object.fromEntries(Object.entries(args || {}).filter(([key]) => ["assetId", "clipId", "kind", "times", "language", "summary", "duration"].includes(key)));
    onActivity?.({ id, name, input, startedAt, status: "running" });
    try {
      const result = await action();
      const output = { ok: result?.ok !== false, ...(result?.error?.code ? { code: result.error.code } : {}), ...(result?.assets ? { assets: result.assets.map(asset => ({ assetId: asset.assetId, name: asset.name, type: asset.type })) } : {}), ...(result?.frames ? { sourceTimes: result.frames.map(frame => frame.sourceTime) } : {}) };
      onActivity?.({ id, name, input, startedAt, duration: Date.now() - startedAt, status: result?.ok === false ? "error" : "done", output });
      return result;
    } catch (error) {
      onActivity?.({ id, name, input, startedAt, duration: Date.now() - startedAt, status: signal?.aborted ? "stopped" : "error" });
      throw error;
    }
  };
  const originalExecute = execute;
  execute = (name, args, options) => trace(name, args, () => originalExecute(name, args, options));
  const check = () => { if (signal?.aborted) throw new DOMException("Cancelled", "AbortError"); };
  check();
  const canReview = speechReview && !generationCommand;
  const direct = canReview && speechIntent(instruction);
  if (direct) return { speechMode: direct, assetIds: [] };
  const initial = await execute("timeline_project_inspect", {}, { signal });
  if (!initial?.ok) throw new Error(initial?.error?.message || "Editor unavailable");
  const catalog = tools.filter(tool => CHATCUT_TOOLS.has(tool.name) && !(generationCommand === "image" && tool.name === "timeline_animation_generate") && !(generationCommand === "remotion" && tool.name === "timeline_image_generate")).map(({ name, description, inputSchema }) => ({ name, description, inputSchema }));
  if (canReview) catalog.push(SPEECH_REVIEW_TOOL);
  if (inspectMedia) catalog.push(CHATCUT_FRAME_TOOL);
  const currentFrameTool = { name: "timeline_current_frame", description: "Read the current source-media frame at the playhead when visual evidence is needed. Excludes effects, captions and overlays.", inputSchema: { type: "object", properties: {}, additionalProperties: false } };
  if (captureFrame) catalog.push(currentFrameTool);
  let sampledFrames = 0;
  const assetIds = [];
  const auditionResults = new Set(), auditionAssets = new Set();
  const messages = [{ role: "user", content: [{ type: "text", text: JSON.stringify({ instruction, generationCommand, referencedAssets, language, history: history.slice(-8).map(({ role, text, edit, assetIds }) => ({ role, text, assetIds, ...(edit ? { previousEdit: { status: edit.status, transactionId: edit.transactionId, rows: edit.preview?.rows, diff: edit.preview?.diff, entities: edit.preview?.entities } } : {}) })), project: initial, image: image ? "One current source-media frame at the reported playhead; excludes editor effects, captions and overlays. Not the whole video." : "No images or audio supplied." }) }, ...(image ? [{ type: "image", data: image, mimeType: "image/jpeg" }] : [])] }];
  for (let step = 0; step < 16; step += 1) {
    check();
    onStage?.("thinking");
    const reply = await complete({ messages, catalog, language, signal, voice });
    check();
    if (canReview && reply.type === "tool" && reply.name === SPEECH_REVIEW_TOOL.name) {
      return { speechMode: reviewMode(reply.arguments), assetIds };
    }
    if (canReview && reply.type === "tool" && reply.name === "timeline_ai_process"
      && ["captions", "pauses"].includes(reply.arguments?.kind) && !requestsSingleSpeechClip(instruction)) {
      return { speechMode: reviewMode({ kind: reply.arguments.kind }), assetIds };
    }
    if (reply.type === "message" && typeof reply.text === "string" && reply.text.length <= 6000) return { text: reply.text, assetIds };
    if (generationCommand === "image" && reply.name === "timeline_animation_generate" || generationCommand === "remotion" && reply.name === "timeline_image_generate") throw new Error("Generation command mismatch");
    if (reply.type !== "tool" || !(CHATCUT_TOOLS.has(reply.name) || (inspectMedia && reply.name === CHATCUT_FRAME_TOOL.name) || (captureFrame && reply.name === currentFrameTool.name)) || !reply.arguments || typeof reply.arguments !== "object" || Array.isArray(reply.arguments)) throw new Error("Invalid model response");
    onStage?.(["timeline_animation_generate", "timeline_image_generate", "timeline_video_generate", "timeline_ai_process"].includes(reply.name) ? "processing" : ["timeline_edit_preview", "timeline_ai_preview"].includes(reply.name) ? "validating" : "inspecting");
    if (reply.name === currentFrameTool.name) {
      if (Object.keys(reply.arguments).length || sampledFrames >= 18) throw new Error("Invalid current frame request");
      sampledFrames += 1;
      const frame = await trace(currentFrameTool.name, {}, async () => captureFrame());
      check();
      messages.push({ role: "assistant", content: { type: "text", text: JSON.stringify(reply) } }, { role: "user", content: frame ? [{ type: "text", text: "Current source frame; excludes effects, captions and overlays." }, { type: "image", data: frame, mimeType: "image/jpeg" }] : [{ type: "text", text: "Current frame unavailable. Inspect imported media instead." }] });
      continue;
    }
    if (reply.name === CHATCUT_FRAME_TOOL.name) {
      let content;
      try {
        const requested = reply.arguments.times?.length || 0;
        if (!requested || sampledFrames + requested > 18) throw new Error("Visual sample budget exceeded; ask the user to narrow the request");
        sampledFrames += requested;
        const result = await trace(CHATCUT_FRAME_TOOL.name, reply.arguments, () => inspectMedia(reply.arguments, { signal }));
        check();
        content = [{ type: "text", text: JSON.stringify({ assetId: result.assetId, sourceTimes: result.frames.map(frame => frame.sourceTime), note: "Sparse source frames in this order; no audio, effects or overlays." }) }, ...result.frames.map(frame => ({ type: "image", data: frame.data, mimeType: "image/jpeg" }))];
      } catch (error) {
        check();
        content = [{ type: "text", text: JSON.stringify({ error: error.message }) }];
      }
      messages.push({ role: "assistant", content: { type: "text", text: JSON.stringify(reply) } }, { role: "user", content });
      continue;
    }
    // Reject edits computed from an older project, even if the model re-reads it.
    const args = ["timeline_edit_preview", "timeline_ai_preview", "timeline_ai_process", "timeline_image_generate", "timeline_video_generate", "timeline_animation_generate"].includes(reply.name) ? { ...reply.arguments, stateToken: initial.stateToken } : reply.arguments;
    if (reply.name === "timeline_ai_result_frames") {
      const count = args.times?.length || 0;
      if (!count || sampledFrames + count > 18) throw new Error("Visual sample budget exceeded");
      sampledFrames += count;
    }
    const result = await execute(reply.name, args, { signal });
    check();
    if (reply.name === "timeline_ai_process" && result.ok && ["audio-processing", "narration", "pauses"].includes(args.kind)) {
      auditionResults.add(result.resultId);
      for (const operation of result.operations || []) if (operation.assetId) auditionAssets.add(operation.assetId);
    }
    if (["timeline_animation_generate", "timeline_image_generate", "timeline_video_generate", "timeline_ai_process"].includes(reply.name) && result.ok && result.assets?.length) {
      assetIds.push(...result.assets.map(asset => asset.assetId));
      onAssets?.([...assetIds]);
    }
    if (["timeline_edit_preview", "timeline_ai_preview"].includes(reply.name) && result.ok) {
      const review = { status: "pending", preview: result, summary: args.summary || "" };
      const requiresListening = auditionResults.has(args.resultId) || (args.operations || []).some(operation => operation.type === "audio.replace_media" || auditionAssets.has(operation.assetId));
      if (autoApply && !requiresListening) {
        check();
        const applied = await execute("timeline_edit_apply", { previewId: result.previewId }, { signal });
        if (!applied?.ok) throw new Error(applied?.error?.message || "Could not apply changes");
        review.status = "applied";
        review.transactionId = applied.transactionId;
      }
      return { assetIds: requiresListening ? [] : assetIds, preview: true, review, text: args.summary || "" };
    }
    if (result.error?.code === "STALE_STATE") throw new Error(result.error.message);
    const content = reply.name === "timeline_ai_result_frames" && result.ok
      ? [{ type: "text", text: JSON.stringify({ resultId: args.resultId, sourceTimes: result.frames.map(frame => frame.sourceTime), note: "Generated/processed media source frames; inspect content, readability and quality before proposing placement or replacement." }) }, ...result.frames.map(frame => ({ type: "image", data: frame.data, mimeType: "image/jpeg" }))]
      : { type: "text", text: JSON.stringify({ toolResult: result }) };
    messages.push({ role: "assistant", content: { type: "text", text: JSON.stringify(reply) } }, { role: "user", content });
  }
  throw new Error("Tool step limit reached");
}
