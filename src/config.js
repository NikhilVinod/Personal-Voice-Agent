import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function normalizeWsBaseUrl(value) {
  if (value == null || value === "") return "wss://localhost:3000";
  const s = String(value).trim().replace(/^WS_BASE_URL=/, "").trim();
  return s.replace(/\/+$/, "");
}

export const config = {
  OPENAI_API_KEY: process.env.OPENAI_API_KEY,
  LD_SDK_KEY: process.env.LD_SDK_KEY,
  WS_BASE_URL: normalizeWsBaseUrl(process.env.WS_BASE_URL),
  PORT: Number(process.env.PORT) || 3000,
  TWILIO_STREAM_TOKEN: process.env.TWILIO_STREAM_TOKEN,
  MAX_RESUME_CHARS: 8000,
  RESUME_PATH: path.join(__dirname, "..", "data", "resume.txt"),
  OPENAI_REALTIME_URL: "wss://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview",
};
