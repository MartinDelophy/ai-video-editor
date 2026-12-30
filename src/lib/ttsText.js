const CHINESE_SPOKEN_DIGITS = {
  0: "零",
  1: "一",
  2: "二",
  3: "三",
  4: "四",
  5: "五",
  6: "六",
  7: "七",
  8: "八",
  9: "九",
};

const CHINESE_SPOKEN_LETTERS = {
  A: "诶",
  B: "比",
  C: "西",
  D: "迪",
  E: "伊",
  F: "艾弗",
  G: "吉",
  H: "艾尺",
  I: "艾",
  J: "杰",
  K: "开",
  L: "艾勒",
  M: "艾姆",
  N: "恩",
  O: "欧",
  P: "皮",
  Q: "丘",
  R: "阿尔",
  S: "艾斯",
  T: "提",
  U: "优",
  V: "维",
  W: "达不溜",
  X: "艾克斯",
  Y: "歪",
  Z: "泽德",
};

const ASCII_PUNCTUATION_MAP = new Map([
  [",", "，"],
  [".", "。"],
  ["?", "？"],
  ["!", "！"],
  [";", "；"],
  [":", "："],
]);

export class TtsInputError extends Error {
  constructor(code) {
    super(code);
    this.name = "TtsInputError";
    this.code = code;
  }
}

export function splitTextAtSentenceEnd(rawText) {
  const normalized = normalizeBaseText(rawText);
  if (!normalized) return [];

  if (typeof Intl?.Segmenter === "function") {
    const segmenter = new Intl.Segmenter("zh", { granularity: "sentence" });
    const segments = Array.from(segmenter.segment(normalized), ({ segment }) => segment.trim()).filter(Boolean);
    if (segments.length) return segments;
  }

  return normalized
    .match(/[^。！？!?\.\n]+(?:[。！？!?\.]+|(?=\n|$))/g)
    ?.map((segment) => segment.trim())
    .filter(Boolean) ?? [normalized];
}

function countMatches(text, pattern) {
  return text.match(pattern)?.join("").length ?? 0;
}

function normalizeBaseText(text) {
  return text
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\r\n?/g, "\n")
    .trim();
}

function speakShortLatinTokenInChinese(token) {
  return [...token.toUpperCase()]
    .map((char) => CHINESE_SPOKEN_DIGITS[char] ?? CHINESE_SPOKEN_LETTERS[char] ?? "")
    .join("");
}

function prepareChinesePiperText(rawText) {
  const normalized = normalizeBaseText(rawText);
  const latinCount = countMatches(normalized, /[A-Za-z]/g);
  const hanCount = countMatches(normalized, /\p{Script=Han}/gu);

  if (latinCount > Math.max(14, hanCount * 0.8)) {
    throw new TtsInputError("ttsErrorChineseVoiceEnglishText");
  }

  let changed = false;
  let text = normalized
    .replace(/[A-Za-z0-9]+/g, (token) => {
      changed = true;
      return token.length <= 8 ? speakShortLatinTokenInChinese(token) : "，";
    })
    .replace(/[()（）\[\]{}【】<>《》]/g, () => {
      changed = true;
      return "，";
    })
    .replace(/[-_/\\|~`^+=*@#$%&]/g, () => {
      changed = true;
      return "，";
    })
    .replace(/[,.?!;:]/g, (mark) => {
      changed = true;
      return ASCII_PUNCTUATION_MAP.get(mark) ?? "，";
    })
    .replace(/\s+/g, "，")
    .replace(/[^\p{Script=Han}零一二三四五六七八九十百千万亿两，。！？；：、\n]/gu, () => {
      changed = true;
      return "";
    })
    .replace(/[，、]{2,}/g, "，")
    .replace(/[。！？；：]{2,}/g, (marks) => marks[0])
    .replace(/^[，。！？；：、]+|[，。！？；：、]+$/g, "")
    .trim();

  if (!text) {
    throw new TtsInputError("ttsErrorNoChineseContent");
  }

  return {
    text,
    warningKey: changed ? "ttsWarningChineseSymbolsCleaned" : "",
  };
}

function prepareKokoroText(rawText) {
  const normalized = normalizeBaseText(rawText)
    .replace(/\s+/g, " ")
    // Kokoro reads "10-20" as "10 to 20" and pauses at an em dash, but knows no en dash.
    .replace(/\u2010|(?<=\d) ?\u2013 ?(?=\d)/g, "-")
    .replace(/\u2013/g, "\u2014");
  const hanCount = countMatches(normalized, /\p{Script=Han}/gu);
  const latinCount = countMatches(normalized, /[A-Za-z]/g);

  if (hanCount > Math.max(4, latinCount * 0.5)) {
    throw new TtsInputError("ttsErrorEnglishVoiceChineseText");
  }

  // Curly quotes, dashes, currency, "%" and "&" are spoken or shape the speech:
  // without them "we’re" is read as "were" and "$5" as "five".
  const text = normalized.replace(/[^\p{Script=Latin}0-9\s.,!?;:'"()\-\u2018\u2019\u201c\u201d\u2014$£%&]/gu, "").trim();
  if (!text) {
    throw new TtsInputError("ttsErrorNoEnglishContent");
  }

  return {
    text,
    warningKey: text !== normalized ? "ttsWarningEnglishCharactersCleaned" : "",
  };
}

function prepareKokoroMultilangText(rawText) {
  const normalized = normalizeBaseText(rawText)
    // Only "-" is kept between numbers. Dropping another mark joins them: "10～20" became "1020".
    .replace(/(?<=\d%?)[ \t]*[~/\u2010\u2012\u2013\u301c][ \t]*(?=\p{Sc}?\d)/gu, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"');
  const text = normalized
    .replace(/[^\p{Script=Han}\p{Script=Latin}0-9\s，。！？；：、,.!?;:\-""''()…—·]/gu, "")
    .replace(/,/g, "，")
    .replace(/!/g, "！")
    .replace(/\?/g, "？")
    .replace(/;/g, "；")
    .replace(/:/g, "：")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n+ */g, "。")
    .replace(/[，、]{2,}/g, "，")
    .replace(/[。！？；：]{2,}/g, (marks) => marks[0])
    .trim();
  if (!text) throw new TtsInputError("ttsErrorEmptyScript");
  return {
    text,
    warningKey: text !== normalized ? "ttsWarningChineseSymbolsCleaned" : "",
  };
}

export function prepareTextForVoice(rawText, voice) {
  if (voice?.engine === "piper" && voice.language === "中文") {
    return prepareChinesePiperText(rawText);
  }

  if (voice?.engine === "kokoro") {
    return prepareKokoroText(rawText);
  }

  if (voice?.engine === "hojo") {
    return prepareKokoroMultilangText(rawText);
  }

  const text = normalizeBaseText(rawText);
  if (!text) {
    throw new TtsInputError("ttsErrorEmptyScript");
  }
  return { text, warningKey: "" };
}

export function isPiperSymbolError(error) {
  const message = error instanceof Error ? error.message : String(error);
  return /Gather|indices element out of data bounds|OrtRun|emb\/Gather/i.test(message);
}

export function isStorageQuotaError(error) {
  const message = error instanceof Error ? error.message : String(error);
  return /QuotaExceededError|storage quota|exceed.*quota/i.test(message);
}

export async function clearPiperCacheIfStorageTight(tts, voiceId = "") {
  if (!navigator.storage?.estimate || typeof tts?.stored !== "function") {
    return false;
  }

  try {
    const estimate = await navigator.storage.estimate();
    const usage = estimate.usage ?? 0;
    const quota = estimate.quota ?? 0;
    const remaining = quota > usage ? quota - usage : 0;
    if (quota > 0 && (usage / quota > 0.85 || remaining < 200 * 1024 * 1024)) {
      const storedVoices = await tts.stored();
      let cleared = false;
      for (const storedVoice of storedVoices) {
        if (storedVoice === voiceId || typeof tts.remove !== "function") continue;
        await tts.remove(storedVoice);
        cleared = true;
      }
      return cleared;
    }
  } catch {
    return false;
  }

  return false;
}
