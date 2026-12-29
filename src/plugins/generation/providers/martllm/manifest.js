import { Storefront } from "@phosphor-icons/react";
import { defineGenerationProvider } from "../../contract.js";

export const martLLMManifest = defineGenerationProvider({
  schemaVersion: 1,
  id: "martllm",
  displayName: "MartLLM",
  version: "1.0.0",
  runtime: "browser-session",
  auth: "user-credential",
  capabilities: ["text-to-image", "text-to-video", "reference-to-video"],
  outputTypes: ["image", "video"],
  defaultEndpoint: "https://api.martllm.com/v1",
  connectingState: "connecting",
  Icon: Storefront,
  tone: "red",
  badges: ["T2I", "T2V", "BYOK"],
  descriptionKey: "martllmDescription",
});
