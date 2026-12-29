import { FilmSlate } from "@phosphor-icons/react";
import { defineGenerationProvider } from "../../contract.js";

export const magicHourManifest = defineGenerationProvider({
  schemaVersion: 1,
  id: "magichour",
  displayName: "Magic Hour",
  version: "1.0.0",
  runtime: "browser-session",
  auth: "user-credential",
  capabilities: ["text-to-image", "text-to-video", "reference-to-video"],
  outputTypes: ["image", "video"],
  defaultEndpoint: "https://api.magichour.ai/v1",
  connectingState: "connecting",
  Icon: FilmSlate,
  tone: "yellow",
  badges: ["T2I", "T2V", "BYOK"],
  descriptionKey: "magicHourDescription",
});
