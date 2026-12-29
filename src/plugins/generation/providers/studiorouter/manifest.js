import { FlowArrow } from "@phosphor-icons/react";
import { defineGenerationProvider } from "../../contract.js";

export const studioRouterManifest = defineGenerationProvider({
  schemaVersion: 1,
  id: "studiorouter",
  displayName: "Studio Router",
  version: "1.0.0",
  runtime: "browser-session",
  auth: "user-credential",
  capabilities: ["text-to-image", "text-to-video", "image-to-video", "reference-to-video"],
  outputTypes: ["image", "video"],
  defaultEndpoint: "https://api.studiorouter.com/v1",
  connectingState: "connecting",
  Icon: FlowArrow,
  tone: "violet",
  badges: ["T2I", "T2V", "I2V", "BYOK"],
  descriptionKey: "studioRouterDescription",
});
