/**
 * Resume content loader
 */

import fs from "fs";
import { config } from "../config.js";

export function loadResumeContext() {
  try {
    const raw = fs.readFileSync(config.RESUME_PATH, "utf-8");
    const trimmed = raw.trim();
    if (trimmed.length <= config.MAX_RESUME_CHARS) return trimmed;
    return (
      trimmed.slice(0, config.MAX_RESUME_CHARS) +
      "\n\n[Resume truncated for length.]"
    );
  } catch (err) {
    console.warn(`Could not load resume from ${config.RESUME_PATH}:`, err.message);
    return "";
  }
}
