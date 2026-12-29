import { FilmReel } from "@phosphor-icons/react";
import { defineGenerationProvider } from "../../contract.js";

export const looplingManifest = defineGenerationProvider({
  schemaVersion: 1,
  id: "loopling",
  displayName: "loopling",
  version: "1.0.0",
  runtime: "browser-session",
  auth: "user-credential",
  capabilities: ["text-to-video", "image-to-video", "reference-to-video"],
  outputTypes: ["video"],
  defaultEndpoint: "https://loopling.ai/v1",
  connectingState: "connecting",
  Icon: FilmReel,
  tone: "mint",
  badges: ["T2V", "I2V", "BYOK"],
  descriptionKey: "looplingDescription",
});
