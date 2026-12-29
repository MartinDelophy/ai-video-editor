# In-app Claude chat (fork addition)

A chat panel ("✦ AI Chat", bottom-left) that edits the open project with Claude. It reuses the editor's WebMCP tool contract (`createWebMcpTools`), so every edit is a reviewed, undoable transaction, the same as external agents.

## How it works

- `src/components/ClaudeChat.jsx`: chat UI + agent loop in the browser. Each turn is sent to the proxy; `tool_use` blocks run against the live editor through `session.run`. Frames from `timeline_media_sample` are sent back as images so Claude can check its work.
- `server/claude-chat.mjs`: small Node server that holds the API key and calls the Claude API (`claude-opus-5-5` by default, adaptive thinking, prompt caching, server-side refusal fallback). In production it also serves `dist/` with the cross-origin isolation headers.
- `src/hooks/useWebMcpEditor.js`: exposes `getChatTools()`.
- `vite.config.mjs`: dev proxy `/api/chat` -> chat server.

"AI boleh Apply sendiri" off (default): Claude only prepares a preview; you press Apply in the review card. On: Claude applies its own previews (still undoable).

## AI-directed generation (Wan and other plugins)

Claude can also create new shots. Connect a generation plugin in **Plugins** first (for example **Wan (Alibaba)** with an Alibaba Cloud Model Studio API key and region). Then ask in the chat, e.g. "make a 15-second 9:16 promo for my coffee shop: three shots, captions, upbeat music".

- `studio_generation_status` lists the connected plugins and their options; `studio_generate_media` makes one clip or image per call (`src/lib/chatGenerationTools.js`).
- Every generation costs money on your provider account, so each call shows an approval card (Generate / Skip). The auto-apply switch never covers generation.
- New clips go to My assets; Claude checks them with `timeline_asset_view` and places them with `timeline_edit_preview` (`asset.insert`), which you review as usual.
- Wan requests go through a same-origin relay (`scripts/wan-proxy.mjs`) that only forwards to Alibaba Cloud hosts. It runs in `npm run dev`, `npm run preview` and `npm run chat:serve`. Netlify uses the equivalent [edge relay](video-reference.md#hosting-wan). Video references are selected in the Plugins panel.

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
