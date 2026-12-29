import { Cloud } from "@phosphor-icons/react";
import { defineGenerationProvider } from "../../contract.js";

export const atlasCloudManifest = defineGenerationProvider({
  schemaVersion: 1,
  id: "atlascloud",
  displayName: "Atlas Cloud",
  version: "1.0.0",
  runtime: "browser-session",
  auth: "user-credential",
  capabilities: ["text-to-image", "text-to-video", "reference-to-video"],
  outputTypes: ["image", "video"],
  defaultEndpoint: "https://api.atlascloud.ai/api/v1",
  connectingState: "connecting",
  Icon: Cloud,
  tone: "blue",
  badges: ["T2I", "T2V", "BYOK"],
  descriptionKey: "atlasDescription",
});
