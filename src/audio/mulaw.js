/**
 * μ-law (G.711) encoding/decoding utilities
 */

export function muLawToLinear(uVal) {
  let u = ~uVal & 0xff;
  const sign = u & 0x80;
  let exponent = (u >> 4) & 0x07;
  let mantissa = u & 0x0f;
  let sample = ((mantissa << 3) + 0x84) << exponent;
  sample -= 0x84;
  if (sign) sample = -sample;
  return sample;
}

export function linearToMuLaw(sample) {
  const MULAW_MAX = 0x1fff;
  const MULAW_BIAS = 0x84;
  let s = sample;
  let sign = (s >> 8) & 0x80;
  if (sign) s = -s;
  if (s > MULAW_MAX) s = MULAW_MAX;
  s = s + MULAW_BIAS;
  let exponent = 7;
  for (let expMask = 0x4000; (s & expMask) === 0 && exponent > 0; expMask >>= 1) {
    exponent--;
  }
  let mantissa = (s >> (exponent + 3)) & 0x0f;
  return ~(sign | (exponent << 4) | mantissa) & 0xff;
}
