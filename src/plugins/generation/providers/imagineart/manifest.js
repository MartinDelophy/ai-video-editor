import { Sparkle } from "@phosphor-icons/react";
import { defineGenerationProvider } from "../../contract.js";

export const imagineArtManifest = defineGenerationProvider({
  schemaVersion: 1,
  id: "imagineart",
  displayName: "ImagineArt",
  version: "1.0.0",
  runtime: "browser-session",
  auth: "user-credential",
  capabilities: ["text-to-image", "text-to-video", "reference-to-video"],
  outputTypes: ["image", "video"],
  defaultEndpoint: "https://api.imagine.art/v1",
  connectingState: "connecting",
  Icon: Sparkle,
  tone: "orange",
  badges: ["T2I", "T2V", "BYOK"],
  descriptionKey: "imagineDescription",
});
