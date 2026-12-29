// Route only standalone requests. Questions, negation, mixed edits and time
// ranges need the conversation's context instead of a greedy keyword match.
export function speechIntent(input) {
  let text = String(input || "").normalize("NFKC").trim().toLowerCase()
    .replace(/[。.!！]+$/u, "").replace(/[“”"‘’「」]/gu, "").trim();
  if (!text || text.length > 100 || /[@\d?？\n]|不要|别删|不用|保留|跳过|不想|不剪|如何|怎么|能否|选中|当前|这一段|这个片段|先.+再|然后|同时|并且/u.test(text)) return "";
  text = text.replace(/^(?:我想要?|我需要|麻烦|请|能不能|帮我|给我|替我|可以|再|先|直接|自动|智能|\s)+/u, "")
    .replace(/(?:吧|一下|谢谢|就好|就行|一下吧)$/u, "").replace(/\s+/gu, " ").trim();
  const zh = text.replace(/\s+/gu, "").replace(/(?:(?:所有|全部)(?:的)?(?:视频)?片段(?:里|里面|中)?的?|所有的?|全部的?|整段的?|整个的?|全片的?|整条的?|这段视频的?|(?:这段|这个|这条)?视频(?:里面|里|中)的?|口播里(?:面)?的?|原片的?|口播中的?|时间线上?的?)/gu, "");
  if (/^(?:给|为|帮)?(?:这个|这条|这段|全)?(?:视频|音频|原声|片段|主画面)?(?:加上?|添加|生成|转成?|转写|识别|打上?|做|提取|配上?)?(?:一下)?(?:智能|自动|语音识别|语音|视频|原声|的|转写)*(?:字幕|文字稿)$/u.test(zh)
    || /^(?:把|将)?(?:视频|音频|原声|语音|片段)?(?:转字幕|转写|转为字幕|识别成字幕|加字幕)$/u.test(zh)
    || /^(?:please )?(?:(?:generate|create|add|make|auto|show) )?(?:automatic |auto )?(?:captions|subtitles)(?: for (?:the )?(?:whole |entire )?(?:video|timeline|film|all clips))?$|^(?:please )?transcribe(?: (?:the |this |my )?(?:whole |entire )?(?:video|audio|timeline|all clips))?$/u.test(text)) return "browser-captions";

  const action = /^(?:请|把|将|对|视频|音频|给|去掉|去除|删除|删掉|剪去|剪掉|剪除|移除|清理|清除|找出|查看|查找|去|压缩|缩短|精简|裁剪|一下)+/u;
  const target = zh.replace(action, "")
    .replace(/(?:都|全都|全部)?(?:剪掉|剪去|剪除|去掉|删掉|删除|去除|移除|缩短|清理|清除)$/u, "");
  // Consume one token per pass. Nested repetitions here could stall the UI
  // on a sentence containing a long run of e.g. 嗯 followed by a non-match.
  const filler = target.replace(/(?:uh+m*|um+|嗯+|呃+|唔+|以及|和|、|,|等|这类|这些|这样的?|这种|类似|多余的?|的)/gu, "");
  if (/^(?:语气词|停顿|填充词|口头禅)?$/u.test(filler)
      && /语气词|填充词|口头禅|um|uh|嗯|呃|唔/u.test(target)) return "fillers";
  if (/^(?:过长的?|较长的?|大段的?|长时间的?|长的?|多余的?|说话的?|说话时的?|中间的?)?(?:静音|无声|没有声音|没声音|没有人声|没人说话|没有说话|空白|停顿|沉默|静默|停顿和静音)(?:的|部分|片段|画面|地方|时间|段落|停顿|间隔)*$/u.test(target)) return "remove-pauses";
  const english = text.replace(/^(?:please )?(?:remove|cut out|cut|trim|delete|find|clean up|shorten) (?:all |the |any )*/u, "")
    .replace(/ (?:from|in) (?:this |the |my )?(?:entire |whole )?(?:video|timeline|all clips)$/u, "");
  if (/^(?:(?:u(?:hm?|m)s?)(?:(?:,? (?:and )?|,)(?:u(?:hm?|m)s?))*|(?:verbal )?fillers?(?: words?)?)$/u.test(english)) return "fillers";
  if (/^(?:long |dead |silent )?(?:silences?|pauses?|gaps?|dead air|silent parts)$/u.test(english)) return "remove-pauses";
  return "";
}

export const SPEECH_REVIEW_TOOL = {
  name: "timeline_speech_review",
  description: "Open the editor's whole-timeline review. Use for captions across all retained clips, long pauses, or spoken fillers (um, uh, 嗯, 呃). Never removes content or starts billing. Do not choose a single clip by default.",
  inputSchema: { type: "object", additionalProperties: false, required: ["kind"],
    properties: { kind: { enum: ["captions", "pauses", "fillers"] } } },
};

export function reviewMode(args) {
  if (!args || Object.keys(args).length !== 1 || !["captions", "pauses", "fillers"].includes(args.kind)) {
    throw new Error("Invalid speech review");
  }
  return { captions: "browser-captions", pauses: "remove-pauses", fillers: "fillers" }[args.kind];
}

// A model may pick the first inspected clip on its own. Only retain the
// single-clip editing path if the *user* actually narrowed the request.
export function requestsSingleSpeechClip(instruction) {
  const text = String(instruction || "").normalize("NFKC");
  if (/(?:全部|所有|整条|整段视频|所有的|全片|整片|整部)|\b(?:all|whole|entire|every)\b/iu.test(text)) return false;
  return /(?:当前|选中|这一段|这个片段|该片段|第[一二三四五六七八九十百零\d]+(?:个)?(?:片段|段)|播放头下|指定的|只对|这段音频|音乐轨|原声轨|音频轨)|\b(?:selected|current|this|first|second|last|single|that)\s+(?:video |audio )?(?:clip|segment|track)\b|\bclip\s*#?\d+/iu.test(text);
}

// Text and voice start only local analysis. A separate button in the shared
// review is always needed to request Anna transcription or commit cuts.
export function startSpeechReview(speech, mode, analyze = true) {
  const { tool } = speech;
  if (speech.busy || tool.job.running) return;
  tool.reset();
  if (analyze && tool.videos.some(item => item.supported)
    && (mode === "remove-pauses" || (mode === "fillers" && tool.hasCaptions && !speech.locked))) {
    tool.run(mode, "");
  }
}
