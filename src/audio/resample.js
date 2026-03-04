/**
 * Audio resampling utilities for converting between 8kHz and 24kHz
 */

export function resample8kTo24k(pcm8) {
  if (pcm8.length === 0) return new Int16Array(0);
  const out = new Int16Array(pcm8.length * 3);
  let j = 0;
  for (let i = 0; i < pcm8.length; i++) {
    const s0 = pcm8[i];
    const s1 = i + 1 < pcm8.length ? pcm8[i + 1] : s0;
    out[j++] = s0;
    out[j++] = (s0 + s1) >> 1;
    out[j++] = s1;
  }
  return out;
}

export function resample24kTo8k(pcm24) {
  if (pcm24.length < 3) return new Int16Array(0);
  const groups = Math.floor(pcm24.length / 3);
  const out = new Int16Array(groups);
  for (let g = 0; g < groups; g++) {
    const i = g * 3;
    out[g] = Math.round((pcm24[i] + pcm24[i + 1] + pcm24[i + 2]) / 3);
  }
  return out;
}
