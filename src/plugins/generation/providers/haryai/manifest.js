import { FilmStrip } from "@phosphor-icons/react";
import { defineGenerationProvider } from "../../contract.js";

export const haryaiManifest = defineGenerationProvider({
  schemaVersion: 1,
  id: "haryai",
  displayName: "HaryAI",
  version: "1.0.0",
  runtime: "browser-session",
  auth: "user-credential",
  capabilities: ["text-to-video", "image-to-video", "reference-to-video"],
  outputTypes: ["video"],
  defaultEndpoint: "https://api.haryai.com",
  connectingState: "connecting",
  Icon: FilmStrip,
  tone: "mint",
  badges: ["T2V", "I2V", "BYOK"],
  descriptionKey: "haryaiDescription",
});
