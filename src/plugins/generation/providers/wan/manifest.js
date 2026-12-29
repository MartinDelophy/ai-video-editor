import { FilmReel } from "@phosphor-icons/react";
import { defineGenerationProvider } from "../../contract.js";

export const wanManifest = defineGenerationProvider({
  schemaVersion: 1,
  id: "wan",
  displayName: "Wan (Alibaba)",
  version: "1.0.0",
  runtime: "browser-session",
  auth: "user-credential",
  capabilities: ["text-to-video", "image-to-video", "reference-to-video"],
  outputTypes: ["video"],
  defaultEndpoint: "/api/wan/ap-southeast-1/-/api/v1",
  connectingState: "connecting",
  Icon: FilmReel,
  tone: "orange",
  badges: ["T2V", "I2V", "BYOK"],
  descriptionKey: "wanDescription",
});
