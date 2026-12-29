// Chat-only tools that let Claude direct generation: it can see which
// generation plugins the user connected and ask one of them for a new shot.
// Every generation spends the user's provider balance, so each call waits for
// the user to approve it in the chat panel (auto-apply never covers this).
// New media lands in My assets; Claude then places it with timeline_edit_preview.

import { WAN_DEFAULT_MODEL, WAN_MODELS } from "../plugins/generation/providers/wan/adapter.js";

const MODES = ["text-to-video", "image-to-video", "text-to-image"];
const RATIOS = ["16:9", "9:16", "1:1", "4:3", "3:4", "21:9"];
const WEBUI_SIZES = { "16:9": [896, 512], "9:16": [512, 896], "1:1": [512, 512], "4:3": [704, 512], "3:4": [512, 704], "21:9": [1024, 448] };

function providerSummary(provider, connection) {
  const summary = {
    providerId: provider.id,
    name: provider.displayName,
    connected: connection?.state === "connected",
    modes: provider.capabilities.filter((mode) => MODES.includes(mode)),
  };
  if (provider.id === "wan") {
    summary.models = Object.entries(WAN_MODELS).map(([id, spec]) => ({
      model: id, label: spec.label, ratios: spec.ratios.filter((ratio) => ratio !== "adaptive"),
      resolutions: spec.resolutions, durationSeconds: [spec.minDuration, spec.maxDuration], imageToVideo: spec.imageToVideo,
    }));
    summary.defaultModel = WAN_DEFAULT_MODEL;
    summary.notes = "Generates sound with the picture on Wan 3.0. Typical run: 1-5 minutes per clip.";
  } else if (provider.id === "webui") {
    summary.notes = "Local Stable Diffusion (Forge) on the user's own GPU: free and offline, images only, about 1 minute per image on a small GPU. "
      + "Use it for scene images, then animate them in the editor (Cinematic Depth parallax, keyframed zoom/pan).";
  } else {
    summary.durationSeconds = [5, 10];
  }
  return summary;
}

// getStudio() returns { providers, plugins, assets } at call time, so a tool
// created at the start of a conversation always sees the latest connections.
export function createGenerationTools(getStudio) {
  const statusTool = {
    name: "studio_generation_status",
    title: "Generation plugins",
    description: "List the generation plugins (AI video/image models) and whether the user has connected them, with the options each accepts, "
      + "and whether a generation is already running. Call this before studio_generate_media. Only connected plugins can generate; "
      + "if none is connected, ask the user to connect one in the Plugins panel (for example Wan with an Alibaba Cloud Model Studio key).",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
    async execute() {
      const { providers, plugins } = getStudio();
      return {
        ok: true,
        plugins: providers.filter((provider) => provider.capabilities.some((mode) => MODES.includes(mode)))
          .map((provider) => providerSummary(provider, plugins.connections[provider.id])),
        running: ["queued", "running"].includes(plugins.job?.state) ? { providerId: plugins.job.providerId } : null,
      };
    },
  };

  const generateTool = {
    name: "studio_generate_media",
    title: "Generate a shot",
    description: "Generate ONE new video clip (or image) with a connected generation plugin and save it to My assets. "
      + "Each call costs the user money on their provider account, so the user must approve it in the chat panel first; "
      + "a USER_DECLINED result means do not retry that shot unless the user asks. Plan the shot list in text first and generate one shot per call. "
      + "Write prompts as a director: subject, action, camera move, lighting, style; keep one idea per shot. "
      + "For image-to-video pass firstFrameAssetId (an image in My assets; Wan 3.0 only). "
      + "On success the result has assetIds: place them with timeline_edit_preview (asset.insert), after timeline_assets_inspect.",
    inputSchema: {
      type: "object",
      properties: {
        providerId: { type: "string", description: "A connected plugin from studio_generation_status, e.g. \"wan\"." },
        mode: { type: "string", enum: MODES, description: "Default text-to-video." },
        prompt: { type: "string", minLength: 1, maxLength: 5000 },
        model: { type: "string", description: "Wan only: a model id from studio_generation_status." },
        ratio: { type: "string", enum: RATIOS, description: "Use the project's aspect ratio, e.g. 9:16 for Shorts/Reels/TikTok." },
        resolution: { type: "string", enum: ["480P", "720P", "1080P"], description: "Wan only. 720P is a good default." },
        durationSeconds: { type: "integer", minimum: 2, maximum: 30 },
        audio: { type: "boolean", description: "Wan 3.0 only: generate sound with the picture (default true)." },
        firstFrameAssetId: { type: "string", description: "image-to-video: id of an image asset to animate." },
        purpose: { type: "string", maxLength: 200, description: "One short line shown to the user in the approval card: what this shot is for." },
      },
      required: ["providerId", "prompt", "purpose"],
      additionalProperties: false,
    },
    async execute(input, options = {}) {
      const { providers, plugins, assets } = getStudio();
      const provider = providers.find((item) => item.id === input.providerId);
      if (!provider) return { ok: false, error: { code: "UNKNOWN_PROVIDER", message: "Use a providerId from studio_generation_status." } };
      if (plugins.connections[provider.id]?.state !== "connected") {
        return { ok: false, error: { code: "NOT_CONNECTED", message: `${provider.displayName} is not connected. Ask the user to connect it in the Plugins panel.` } };
      }
      if (input.mode && !MODES.includes(input.mode)) {
        return { ok: false, error: { code: "UNSUPPORTED_MODE", message: "This generation mode is unavailable in chat." } };
      }
      const mode = input.mode || "text-to-video";
      if (!provider.capabilities.includes(mode)) {
        return { ok: false, error: { code: "UNSUPPORTED_MODE", message: `${provider.displayName} supports: ${provider.capabilities.filter((item) => MODES.includes(item)).join(", ")}.` } };
      }
      if (["queued", "running"].includes(plugins.job?.state)) {
        return { ok: false, error: { code: "BUSY", message: "Another generation is running. Wait for it to finish." } };
      }
      let firstFrame;
      if (mode === "image-to-video") {
        const asset = (assets || []).find((item) => String(item.assetId || item.id) === String(input.firstFrameAssetId || ""));
        if (!asset || asset.type !== "image" || !(asset.blob instanceof Blob)) {
          return { ok: false, error: { code: "ASSET_NOT_FOUND", message: "firstFrameAssetId must be an image in My assets (see timeline_assets_inspect)." } };
        }
        firstFrame = asset.blob;
      }
      const prompt = String(input.prompt || "").trim();
      const duration = Number(input.durationSeconds) || 5;
      let request;
      if (provider.id === "wan") {
        request = { model: input.model, prompt, ratio: input.ratio, resolution: input.resolution, duration, audio: input.audio, firstFrame };
      } else if (provider.id === "webui") {
        // Local Stable Diffusion WebUI / Forge: SD 1.5-friendly sizes that fit small GPUs.
        const [width, height] = WEBUI_SIZES[input.ratio] || WEBUI_SIZES["16:9"];
        request = { mode: "txt2img", prompt, negativePrompt: "low quality, blurry, text, watermark", width, height, steps: 20, seed: -1 };
      } else {
        request = { mode, prompt, ratio: input.ratio || "16:9", duration };
      }

      // Generation spends the user's money, so it never runs without an approval
      // step. A caller that has none gets a clear error, not a fake decline.
      if (typeof options.requestApproval !== "function") {
        return { ok: false, error: { code: "APPROVAL_UNAVAILABLE", message: "This tool needs the chat panel's approval step to generate. Nothing was generated." } };
      }
      const approved = await options.requestApproval({
        provider: provider.displayName,
        purpose: String(input.purpose || "").slice(0, 200),
        prompt,
        details: [
          mode,
          provider.id === "wan" ? (WAN_MODELS[input.model]?.label || WAN_MODELS[WAN_DEFAULT_MODEL].label) : null,
          input.ratio, input.resolution, mode === "text-to-image" ? null : `${duration}s`,
        ].filter(Boolean).join(" · "),
      });
      if (!approved) return { ok: false, error: { code: "USER_DECLINED", message: "The user declined this generation. Do not retry it unless they ask." } };
      if (options.signal?.aborted) return { ok: false, error: { code: "CANCELLED", message: "Stopped." } };

      // Stop in the chat aborts the generation job itself, so a stopped chat
      // never keeps polling the provider or commits the finished clip.
      const result = await plugins.generateProvider(provider.id, request, { signal: options.signal });
      if (!result?.ok) return { ok: false, error: { code: result?.code || "FAILED", message: result?.message || "Generation failed." } };
      return {
        ok: true,
        assetIds: result.assetIds,
        next: "The new asset is in My assets. Call timeline_assets_inspect, optionally timeline_asset_view to check it, then timeline_edit_preview with asset.insert.",
      };
    },
  };

  return [statusTool, generateTool];
}
