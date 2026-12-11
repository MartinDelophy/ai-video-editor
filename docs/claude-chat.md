# In-app Claude chat (fork addition)

A chat panel ("✦ AI Chat", bottom-left) that edits the open project with Claude. It reuses the editor's WebMCP tool contract (`createWebMcpTools`), so every edit is a reviewed, undoable transaction, the same as external agents.

## How it works

- `src/components/ClaudeChat.jsx`: chat UI + agent loop in the browser. Each turn is sent to the proxy; `tool_use` blocks run against the live editor through `session.run`. Frames from `timeline_media_sample` are sent back as images so Claude can check its work.
- `server/claude-chat.mjs`: small Node server that holds the API key and calls the Claude API (`claude-opus-5-5` by default, adaptive thinking, prompt caching, server-side refusal fallback). In production it also serves `dist/` with the cross-origin isolation headers.
- `src/hooks/useWebMcpEditor.js`: exposes `getChatTools()`.
- `vite.config.mjs`: dev proxy `/api/chat` -> chat server.

"AI boleh Apply sendiri" off (default): Claude only prepares a preview; you press Apply in the review card. On: Claude applies its own previews (still undoable).

## Run locally

```bash
cp .env.example .env    # fill ANTHROPIC_API_KEY (+ ANTHROPIC_WORKSPACE_ID if needed)
npm install
npm run chat:server     # terminal 1, port 8787
npm run dev             # terminal 2, open the printed URL (Chrome/Edge)
```

## Deploy (VPS)

```bash
npm ci && npm run build
CHAT_HOST=0.0.0.0 CHAT_AUTH_USER=... CHAT_AUTH_PASSWORD=... npm run chat:serve
```

Put it behind HTTPS (Caddy/nginx). `chat:serve` refuses to listen on a public address without basic-auth credentials, so nobody else can spend the API balance. Media stays in the user's browser; the server only relays chat turns.
