import { CHAT_COPY } from "../i18nChat.js";
import { useEffect, useRef, useState } from "react";
import { createGenerationTools } from "../lib/chatGenerationTools.js";
import { GENERATION_PROVIDERS } from "../plugins/generation/registry.js";
import "./ClaudeChat.css";

// Approval card copy for AI-requested generations (other languages use English).
const APPROVAL_COPY = {
  en: { title: "Generate a shot?", cost: "Uses your {provider} balance.", approve: "Generate", decline: "Skip", approved: "Approved", declined: "Skipped" },
  zh: { title: "生成这个镜头？", cost: "将使用你的 {provider} 账户额度。", approve: "生成", decline: "跳过", approved: "已同意", declined: "已跳过" },
  id: { title: "Buat shot ini?", cost: "Memakai saldo {provider} kamu.", approve: "Buat", decline: "Lewati", approved: "Disetujui", declined: "Dilewati" },
};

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

function shortInput(name, input, copy) {
  if (!input || typeof input !== "object") return "";
  if (input.operations) return `${copy.operations}: ${input.operations.length}`;
  if (input.template) return `${copy.template}: ${input.template.templateId || ""}`;
  if (input.track) return input.track;
  if (input.clipId) return input.clipId;
  if (input.times) return `${copy.frames}: ${input.times.length}`;
  if (input.assetIds) return `${copy.assets}: ${input.assetIds.length}`;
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

export function ClaudeChat(props) {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function checkChat() {
      try {
        const response = await fetch("/api/chat/config", {
          signal: controller.signal, cache: "no-store", headers: { Accept: "application/json" },
        });
        // Static hosts may serve index.html for unknown API routes.
        if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) return;
        const config = await response.json();
        if (!controller.signal.aborted && typeof config?.model === "string" && config.model.trim()) {
          setAvailable(true);
        }
      } catch {
        // The optional Claude server is not configured or is unreachable.
      }
    }
    void checkChat();
    return () => controller.abort();
  }, []);
  return available ? <ClaudeChatPanel {...props} /> : null;
}

function ClaudeChatPanel({ agent, generation, assets, language = "en" }) {
  const copy = CHAT_COPY[language] ?? CHAT_COPY.en;
  const approvalCopy = APPROVAL_COPY[language] ?? APPROVAL_COPY.en;
  // Generation tools read the latest plugin connections and assets when they run.
  const studioRef = useRef({});
  studioRef.current = { providers: GENERATION_PROVIDERS, plugins: generation, assets };
  const approvals = useRef(new Map());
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

  // Shows an approval card and resolves true/false when the user answers (false on Stop).
  function requestApproval(request, signal) {
    const id = crypto.randomUUID();
    setItems((list) => [...list, { id, kind: "approval", status: "pending", request }]);
    return new Promise((resolve) => {
      const finish = (approved) => {
        if (!approvals.current.has(id)) return;
        approvals.current.delete(id);
        setItems((list) => list.map((item) => (item.id === id ? { ...item, status: approved ? "approved" : "declined" } : item)));
        resolve(approved);
      };
      approvals.current.set(id, finish);
      if (signal?.aborted) finish(false);
      signal?.addEventListener("abort", () => finish(false), { once: true });
    });
  }

  async function runConversation(text) {
    const tools = generation
      ? [...agent.getChatTools(), ...createGenerationTools(() => studioRef.current)]
      : agent.getChatTools();
    // Tool descriptions follow the UI language; a changed list cannot continue old thinking blocks.
    const signature = tools.map((tool) => `${tool.name}:${tool.description}`).join("|");
    if (history.current.length && toolSignature.current !== signature) {
      history.current = [];
      push({ kind: "meta", messageKey: "restart" });
    }
    toolSignature.current = signature;
    const startLength = history.current.length;
    if (!tools.length) { push({ kind: "error", messageKey: "wait" }); return; }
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
        if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || `${copy.unavailable} (HTTP ${response.status})`);
        const message = await readTurn(response, (delta) => patchLast((item) => ({ ...item, text: item.text + delta })), controller.signal);
        if (!message) break;
        patchLast((item) => ({ ...item, streaming: false }));
        setItems((list) => (list.at(-1)?.kind === "assistant" && !list.at(-1).text ? list.slice(0, -1) : list));
        const u = message.usage || {};
        setUsage((prev) => ({ input: prev.input + (u.input_tokens || 0), output: prev.output + (u.output_tokens || 0),
          cacheRead: prev.cacheRead + (u.cache_read_input_tokens || 0), cacheWrite: prev.cacheWrite + (u.cache_creation_input_tokens || 0) }));
        history.current.push({ role: "assistant", content: message.content });

        if (message.stop_reason === "refusal") { push({ kind: "error", messageKey: "refused" }); break; }
        if (message.stop_reason === "max_tokens") { push({ kind: "error", messageKey: "limit" }); break; }
        const calls = message.content.filter((block) => block.type === "tool_use");
        if (message.stop_reason !== "tool_use" || !calls.length) break;

        const results = [];
        for (const call of calls) {
          const toolItemId = crypto.randomUUID();
          setItems((list) => [...list, { id: toolItemId, kind: "tool", text: `${call.name} ${shortInput(call.name, call.input, copy)}`.trim() }]);
          const tool = byName.get(call.name);
          let result;
          try {
            if (call.name === "timeline_edit_apply" && !autoApplyRef.current) {
              result = { ok: false, error: { code: "USER_APPLIES", message: "Auto-apply is off. The preview is waiting in the review card; the user applies it with the Apply button. Do not retry; tell the user what will change." } };
            } else {
              result = tool ? await tool.execute(call.input || {}, {
                signal: controller.signal,
                requestApproval: (request) => requestApproval(request, controller.signal),
              })
                : { ok: false, error: { code: "UNKNOWN_TOOL", message: `${call.name}: ${copy.unavailable}` } };
            }
          } catch (error) {
            result = { ok: false, error: { code: "FAILED", message: String(error?.message || error) } };
          }
          // Patch this call's own line: an approval card may have been added after it.
          if (result?.ok === false) {
            setItems((list) => list.map((item) => (item.id === toolItemId ? { ...item, failed: true, text: `${item.text} → ${result.error?.code || copy.failed}` } : item)));
          }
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
      if (controller.signal.aborted) push({ kind: "meta", messageKey: "stopped" });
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
    return <button type="button" className="claude-chat-toggle" onClick={() => setOpen(true)} title={copy.title}>✦ {copy.title}</button>;
  }

  const tokens = usage.input + usage.output + usage.cacheRead + usage.cacheWrite;
  return (
    <aside className="claude-chat" aria-label={copy.title}>
      <header>
        <strong>✦ {copy.title}</strong>
        <button type="button" onClick={reset} disabled={busy} title={copy.newChat}>{copy.newChat}</button>
        <button type="button" onClick={() => setOpen(false)} title={copy.close} aria-label={copy.close}>×</button>
      </header>
      <div className="claude-chat-log" ref={logRef}>
        {!items.length && (
          <p className="claude-chat-hint">
            {copy.hint}
          </p>
        )}
        {items.map((item) => (item.kind === "approval" ? (
          <div key={item.id} className={`claude-chat-msg approval ${item.status}`} role="group" aria-label={approvalCopy.title}>
            <strong>{approvalCopy.title}</strong>
            {item.request.purpose ? <span>{item.request.purpose}</span> : null}
            <q>{item.request.prompt}</q>
            <small>{item.request.provider} · {item.request.details}</small>
            <small>{approvalCopy.cost.replace("{provider}", item.request.provider)}</small>
            {item.status === "pending" ? (
              <div className="claude-chat-row">
                <button type="button" className="primary" onClick={() => approvals.current.get(item.id)?.(true)}>{approvalCopy.approve}</button>
                <button type="button" onClick={() => approvals.current.get(item.id)?.(false)}>{approvalCopy.decline}</button>
              </div>
            ) : <small>{item.status === "approved" ? approvalCopy.approved : approvalCopy.declined}</small>}
          </div>
        ) : (
          <div key={item.id} className={`claude-chat-msg ${item.kind}${item.failed ? " failed" : ""}`}>
            {item.kind === "tool" ? `⚙ ${item.text}` : renderInline(item.messageKey ? copy[item.messageKey] : item.text)}
            {item.streaming && <span className="claude-chat-caret" />}
          </div>
        )))}
      </div>
      <form onSubmit={submit}>
        <textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) submit(event); }}
          placeholder={copy.prompt}
          rows={3}
        />
        <div className="claude-chat-row">
          <label title={copy.manual}>
            <input type="checkbox" checked={autoApply} onChange={(event) => setAutoApply(event.target.checked)} disabled={busy} />
            {copy.auto}
          </label>
          {busy
            ? <button type="button" onClick={() => abortRef.current?.abort()}>{copy.stop}</button>
            : <button type="submit" className="primary" disabled={!input.trim()}>{copy.send}</button>}
        </div>
        {tokens > 0 && (
          <div className="claude-chat-usage" title={copy.usage}>
            {[usage.input, usage.cacheRead, usage.cacheWrite, usage.output].map((value) => value.toLocaleString(language)).join(" / ")}
          </div>
        )}
      </form>
    </aside>
  );
}
