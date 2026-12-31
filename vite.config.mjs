import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import vibegarden from "vibegarden/vite";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { agentDiscoveryLinkHeader, agentDiscoveryPlugin } from "./scripts/agent-discovery.mjs";
import { wanProxyPlugin } from "./scripts/wan-proxy.mjs";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));
const isolationHeaders = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
  "Cross-Origin-Resource-Policy": "same-origin",
  Link: agentDiscoveryLinkHeader,
};

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        editor: resolve(projectRoot, "index.html"),
      },
      output: {
        // These are already startup dependencies. Keep them cacheable across
        // editor updates without pulling optional features into their chunks.
        onlyExplicitManualChunks: true,
        manualChunks(id) {
          if (/\/node_modules\/(?:react|react-dom|scheduler)\//.test(id)) return "react-runtime";
          if (/\/src\/(?:i18n|i18nCompletion|i18nMessages|i18nMessageRuntime)\.js$/.test(id)) return "editor-copy";
        },
      },
    },
  },
  test: {
    include: ["src/**/*.test.{js,jsx}"],
    coverage: {
      include: ["src/**/*.{js,jsx,ts,tsx}"],
      exclude: ["src/**/*.test.*", "src/**/__fixtures__/**"],
    },
  },
  optimizeDeps: {
    include: ["react", "react-dom/client"],
  },
  worker: {
    format: "es",
  },
  server: {
    headers: isolationHeaders,
    // In-app Claude chat: the API key stays in server/claude-chat.mjs.
    proxy: { "/api/chat": `http://127.0.0.1:${process.env.CHAT_PORT || 8787}` },
    warmup: {
      clientFiles: ["./src/main.jsx"],
    },
  },
  preview: {
    headers: isolationHeaders,
  },
  // wanProxyPlugin: same-origin relay for the Wan (Alibaba Model Studio) generation plugin.
  plugins: [agentDiscoveryPlugin(), wanProxyPlugin(), react(), vibegarden()],
});
