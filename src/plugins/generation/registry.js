import { atlasCloudManifest } from "./providers/atlascloud/manifest.js";
import { comfyuiManifest } from "./providers/comfyui/manifest.js";
import { haryaiManifest } from "./providers/haryai/manifest.js";
import { imagineArtManifest } from "./providers/imagineart/manifest.js";
import { looplingManifest } from "./providers/loopling/manifest.js";
import { liteLLMManifest } from "./providers/litellm/manifest.js";
import { magicHourManifest } from "./providers/magichour/manifest.js";
import { martLLMManifest } from "./providers/martllm/manifest.js";
import { puterManifest } from "./providers/puter/manifest.js";
import { studioRouterManifest } from "./providers/studiorouter/manifest.js";
import { wanManifest } from "./providers/wan/manifest.js";
import { webuiManifest } from "./providers/webui/manifest.js";

export const GENERATION_PROVIDERS = Object.freeze([puterManifest, imagineArtManifest, atlasCloudManifest, magicHourManifest, martLLMManifest, liteLLMManifest, looplingManifest, studioRouterManifest, haryaiManifest, wanManifest, comfyuiManifest, webuiManifest]);

const PROVIDERS_BY_ID = new Map(GENERATION_PROVIDERS.map((provider) => [provider.id, provider]));

export function getGenerationProvider(providerId) {
  const provider = PROVIDERS_BY_ID.get(providerId);
  if (!provider) throw new Error(`Unknown generation provider: ${providerId}`);
  return provider;
}
