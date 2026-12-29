import { createAtlasCloudAdapter } from "./providers/atlascloud/adapter.js";
import { createComfyUIAdapter } from "./providers/comfyui/adapter.js";
import { createHaryAIAdapter } from "./providers/haryai/adapter.js";
import { createImagineArtAdapter } from "./providers/imagineart/adapter.js";
import { createLooplingAdapter } from "./providers/loopling/adapter.js";
import { createLiteLLMAdapter } from "./providers/litellm/adapter.js";
import { createMagicHourAdapter } from "./providers/magichour/adapter.js";
import { createMartLLMAdapter } from "./providers/martllm/adapter.js";
import { createStudioRouterAdapter } from "./providers/studiorouter/adapter.js";
import { createWanAdapter } from "./providers/wan/adapter.js";
import { createWebUIAdapter } from "./providers/webui/adapter.js";

const ADAPTERS = new Map([
  ["atlascloud", createAtlasCloudAdapter()],
  ["comfyui", createComfyUIAdapter()],
  ["haryai", createHaryAIAdapter()],
  ["imagineart", createImagineArtAdapter()],
  ["loopling", createLooplingAdapter()],
  ["litellm", createLiteLLMAdapter()],
  ["magichour", createMagicHourAdapter()],
  ["martllm", createMartLLMAdapter()],
  ["studiorouter", createStudioRouterAdapter()],
  ["wan", createWanAdapter()],
  ["webui", createWebUIAdapter()],
]);

let puterPreparation;

// Prepare before the sign-in button is enabled; connect itself must run
// synchronously inside the user's click to open the real Puter popup.
export function preparePuterAdapter() {
  puterPreparation ??= import("./providers/puter/adapter.js")
    .then(({ createPuterAdapter }) => {
      ADAPTERS.set("puter", createPuterAdapter());
    })
    .catch((error) => {
      puterPreparation = null;
      throw error;
    });
  return puterPreparation;
}

export function getGenerationAdapter(providerId) {
  const adapter = ADAPTERS.get(providerId);
  if (!adapter) throw new Error(`No generation adapter registered for ${providerId}`);
  return adapter;
}
