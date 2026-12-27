import { ArrowsSplit } from "@phosphor-icons/react";
import { defineGenerationProvider } from "../../contract.js";
import { LITELLM_DEFAULT_ENDPOINT } from "./adapter.js";

export const liteLLMManifest = defineGenerationProvider({
  schemaVersion: 1,
  id: "litellm",
  displayName: "LiteLLM",
  version: "1.0.0",
  runtime: "browser-session",
  auth: "user-credential",
  capabilities: ["text-to-image", "text-to-video"],
  outputTypes: ["image", "video"],
  defaultEndpoint: LITELLM_DEFAULT_ENDPOINT,
  connectingState: "connecting",
  Icon: ArrowsSplit,
  tone: "violet",
  badges: ["Proxy", "T2I", "T2V"],
  descriptionKey: "litellmDescription",
});
