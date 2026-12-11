import { useEffect, useRef, useState } from "react";
import "./ClaudeChat.css";

// In-app Claude chat. The browser runs the agent loop: each model turn goes
// through the local proxy (server/claude-chat.mjs, which holds the API key);
// tool_use blocks are executed against the live editor via the same WebMCP
// tool contract external agents use. Edits stay reviewable and undoable.

const MAX_STEPS = 40;
const MAX_RESULT_CHARS = 60_000;
const AUTO_APPLY_KEY = "claudeChat.autoApply";
const OPEN_KEY = "claudeChat.open";

const store = {
  get(key, fallback) { try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ } },
};

// tool result -> Claude content: frames from timeline_media_sample become image blocks.
function toToolResultContent(result) {
  const content = [];
  const frames = result?.frames;
  let rest = result;
  if (Array.isArray(frames) && frames.length) {
    rest = { ...result, frames: frames.map(({ dataUrl: _d, ...meta }) => meta) };
    for (const frame of frames) {
      const match = /^data:(image\/[a-z+]+);base64,(.+)$/i.exec(frame?.dataUrl || "");
      if (match) content.push({ type: "image", source: { type: "base64", media_type: match[1], data: match[2] } });
    }
  }
  if (rest?.audio?.dataUrl) rest = { ...rest, audio: { ...rest.audio, dataUrl: "(omitted: audio is not sent to the model)" } };
  let text = JSON.stringify(rest ?? null);
  if (text.length > MAX_RESULT_CHARS) text = `${text.slice(0, MAX_RESULT_CHARS)}… (truncated; use offset/limit to page)`;
  return [{ type: "text", text }, ...content];
}

function shortInput(name, input) {
  if (!input || typeof input !== "object") return "";
  if (input.operations) return `${input.operations.length} operasi`;
  if (input.template) return `template ${input.template.templateId || ""}`;
  if (input.track) return input.track;
  if (input.clipId) return input.clipId;
  if (input.times) return `${input.times.length} frame`;
  if (input.assetIds) return `${input.assetIds.length} aset`;
  if (typeof input.time === "number") return `${input.time}s`;
  if (input.query) return `"${String(input.query).slice(0, 40)}"`;
  return name === "timeline_project_inspect" ? "" : Object.keys(input).slice(0, 3).join(", ");
}

// Minimal formatting for replies: **bold** and `code`; everything else stays plain text.
function renderInline(text) {
  return String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, index) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (/^`[^`]+`$/.test(part)) return <code key={index}>{part.slice(1, -1)}</code>;
    return part;
  });
}

async function readTurn(response, onDelta, signal) {
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let final = null;
  while (!signal.aborted) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    let index;
    while ((index = buffer.indexOf("\n\n")) >= 0) {
      const chunk = buffer.slice(0, index);
      buffer = buffer.slice(index + 2);
      const event = /^event: (.*)$/m.exec(chunk)?.[1];
      const data = JSON.parse(/^data: (.*)$/m.exec(chunk)?.[1] || "{}");
      if (event === "delta") onDelta(data.text);
      else if (event === "message") final = data.message;
      else if (event === "error") throw new Error(data.message);
    }
  }
  return final;
}

export function ClaudeChat({ agent }) {
  const [open, setOpen] = useState(() => store.get(OPEN_KEY, false));
  const [autoApply, setAutoApply] = useState(() => store.get(AUTO_APPLY_KEY, false));
  const [items, setItems] = useState([]); // display log
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [usage, setUsage] = useState({ input: 0, output: 0, cacheRead: 0, cacheWrite: 0 });
  const history = useRef([]); // Claude API messages, assistant content kept unchanged
  const toolSignature = useRef("");
  const abortRef = useRef(null);
  const logRef = useRef(null);

  useEffect(() => { store.set(OPEN_KEY, open); }, [open]);
  useEffect(() => { store.set(AUTO_APPLY_KEY, autoApply); }, [autoApply]);
  useEffect(() => { logRef.current?.scrollTo(0, logRef.current.scrollHeight); }, [items, open]);

  const push = (item) => setItems((list) => [...list, { id: crypto.randomUUID(), ...item }]);
  const patchLast = (fn) => setItems((list) => list.length ? [...list.slice(0, -1), fn(list.at(-1))] : list);

  // The tool list must stay identical for the whole conversation: Claude's thinking
  // blocks are bound to it. The auto-apply switch is enforced when a tool runs.
  const autoApplyRef = useRef(autoApply);
  autoApplyRef.current = autoApply;

  async function runConversation(text) {
    const tools = agent.getChatTools();
    // Tool descriptions follow the UI language; a changed list cannot continue old thinking blocks.
    const signature = tools.map((tool) => `${tool.name}:${tool.description}`).join("|");
    if (history.current.length && toolSignature.current !== signature) {
      history.current = [];
      push({ kind: "meta", text: "Bahasa/tool editor berubah, percakapan dimulai ulang." });
    }
    toolSignature.current = signature;
    const startLength = history.current.length;
    if (!tools.length) { push({ kind: "error", text: "Editor belum siap. Tunggu sebentar lalu coba lagi." }); return; }
    const byName = new Map(tools.map((tool) => [tool.name, tool]));
    const toolDefs = tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema }));
    history.current.push({ role: "user", content: text });
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    try {
      for (let step = 0; step < MAX_STEPS && !controller.signal.aborted; step += 1) {
        push({ kind: "assistant", text: "", streaming: true });
        const response = await fetch("/api/chat/turn", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: history.current, tools: toolDefs }), signal: controller.signal,
        });
        if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || `Server chat ${response.status}`);
        const message = await readTurn(response, (delta) => patchLast((item) => ({ ...item, text: item.text + delta })), controller.signal);
        if (!message) break;
        patchLast((item) => ({ ...item, streaming: false }));
        setItems((list) => (list.at(-1)?.kind === "assistant" && !list.at(-1).text ? list.slice(0, -1) : list));
        const u = message.usage || {};
        setUsage((prev) => ({ input: prev.input + (u.input_tokens || 0), output: prev.output + (u.output_tokens || 0),
          cacheRead: prev.cacheRead + (u.cache_read_input_tokens || 0), cacheWrite: prev.cacheWrite + (u.cache_creation_input_tokens || 0) }));
        history.current.push({ role: "assistant", content: message.content });

        if (message.stop_reason === "refusal") { push({ kind: "error", text: "Claude menolak permintaan ini." }); break; }
        if (message.stop_reason === "max_tokens") { push({ kind: "error", text: "Jawaban terpotong (batas token). Coba pecah permintaannya." }); break; }
        const calls = message.content.filter((block) => block.type === "tool_use");
        if (message.stop_reason !== "tool_use" || !calls.length) break;

        const results = [];
        for (const call of calls) {
          push({ kind: "tool", text: `${call.name} ${shortInput(call.name, call.input)}`.trim() });
          const tool = byName.get(call.name);
          let result;
          try {
            if (call.name === "timeline_edit_apply" && !autoApplyRef.current) {
              result = { ok: false, error: { code: "USER_APPLIES", message: "Auto-apply is off. The preview is waiting in the review card; the user applies it with the Apply button. Do not retry; tell the user what will change." } };
            } else {
              result = tool ? await tool.execute(call.input || {}, { signal: controller.signal })
                : { ok: false, error: { code: "UNKNOWN_TOOL", message: `Tool ${call.name} tidak tersedia.` } };
            }
          } catch (error) {
            result = { ok: false, error: { code: "FAILED", message: String(error?.message || error) } };
          }
          if (result?.ok === false) patchLast((item) => ({ ...item, failed: true, text: `${item.text} → ${result.error?.code || "gagal"}` }));
          results.push({ type: "tool_result", tool_use_id: call.id, content: toToolResultContent(result), ...(result?.ok === false ? { is_error: true } : {}) });
        }
        history.current.push({ role: "user", content: results });
      }
    } catch (error) {
      if (!controller.signal.aborted) push({ kind: "error", text: String(error?.message || error) });
      // Drop the failed exchange so the next request starts from a valid history.
      // Edits already applied stay in the project; Claude re-inspects next time.
      history.current.length = startLength;
    } finally {
      setItems((list) => list.map((item) => (item.streaming ? { ...item, streaming: false } : item)).filter((item) => item.kind !== "assistant" || item.text));
      if (controller.signal.aborted) push({ kind: "meta", text: "Dihentikan." });
      setBusy(false);
      abortRef.current = null;
    }
  }

  const submit = (event) => {
    event.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    push({ kind: "user", text });
    void runConversation(text);
  };

  const reset = () => {
    if (busy) return;
    history.current = [];
    setItems([]);
    setUsage({ input: 0, output: 0, cacheRead: 0, cacheWrite: 0 });
  };

  if (!open) {
    return <button type="button" className="claude-chat-toggle" onClick={() => setOpen(true)} title="Buka chat AI">✦ AI Chat</button>;
  }

  const tokens = usage.input + usage.output + usage.cacheRead + usage.cacheWrite;
  return (
    <aside className="claude-chat" aria-label="AI chat">
      <header>
        <strong>✦ AI Chat</strong>
        <button type="button" onClick={reset} disabled={busy} title="Percakapan baru">Baru</button>
        <button type="button" onClick={() => setOpen(false)} title="Tutup" aria-label="Tutup">×</button>
      </header>
      <div className="claude-chat-log" ref={logRef}>
        {!items.length && (
          <p className="claude-chat-hint">
            Tulis perintah edit, misalnya: “tambahkan caption ‘Coba gratis 7 hari’ di detik 3–6”, “potong klip pertama jadi 5 detik”, “ubah rasio ke 9:16”.
            Aset baru: seret dulu ke My assets.
          </p>
        )}
        {items.map((item) => (
          <div key={item.id} className={`claude-chat-msg ${item.kind}${item.failed ? " failed" : ""}`}>
            {item.kind === "tool" ? `⚙ ${item.text}` : renderInline(item.text)}
            {item.streaming && <span className="claude-chat-caret" />}
          </div>
        ))}
      </div>
      <form onSubmit={submit}>
        <textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) submit(event); }}
          placeholder="Perintah untuk AI… (Enter kirim, Shift+Enter baris baru)"
          rows={3}
        />
        <div className="claude-chat-row">
          <label title="Jika mati, AI hanya menyiapkan preview dan Anda klik Apply di kartu review.">
            <input type="checkbox" checked={autoApply} onChange={(event) => setAutoApply(event.target.checked)} disabled={busy} />
            AI boleh Apply sendiri
          </label>
          {busy
            ? <button type="button" onClick={() => abortRef.current?.abort()}>Stop</button>
            : <button type="submit" className="primary" disabled={!input.trim()}>Kirim</button>}
        </div>
        {tokens > 0 && (
          <div className="claude-chat-usage" title="Token sesi ini (input / cache baca / cache tulis / output)">
            {usage.input.toLocaleString()} in · {usage.cacheRead.toLocaleString()} cache · {usage.cacheWrite.toLocaleString()} tulis · {usage.output.toLocaleString()} out
          </div>
        )}
      </form>
    </aside>
  );
}
