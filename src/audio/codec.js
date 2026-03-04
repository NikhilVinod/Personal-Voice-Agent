/**
 * Audio codec utilities for converting between μ-law buffers and PCM16 arrays
 */

import { muLawToLinear, linearToMuLaw } from "./mulaw.js";

export function decodeMuLaw8kToPcm16Array(mulawBuf) {
  const out = new Int16Array(mulawBuf.length);
  for (let i = 0; i < mulawBuf.length; i++) {
    out[i] = muLawToLinear(mulawBuf[i]);
  }
  return out;
}

export function encodePcm16ArrayToMuLawBuf(pcm8) {
  const buf = Buffer.alloc(pcm8.length);
  for (let i = 0; i < pcm8.length; i++) {
    buf[i] = linearToMuLaw(pcm8[i]);
  }
  return buf;
}
