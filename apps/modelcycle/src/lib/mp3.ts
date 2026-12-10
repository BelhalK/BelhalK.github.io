// Stereo MP3 from float samples, encoded in the browser with lamejs (LGPL), loaded only when used.

const BLOCK = 1152 * 20;

const toInt16 = (data: Float32Array, from: number, to: number) => {
  const out = new Int16Array(to - from);
  for (let i = from; i < to; i++) {
    const v = Math.max(-1, Math.min(1, data[i]));
    out[i - from] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  return out;
};

/** Yields to the page between blocks, so a long loop does not freeze the canvas. */
export async function encodeMp3(left: Float32Array, right: Float32Array, sampleRate: number, kbps = 192, onProgress?: (done: number) => void) {
  const { Mp3Encoder } = await import('@breezystack/lamejs');
  const encoder = new Mp3Encoder(2, sampleRate, kbps);
  const parts: Uint8Array[] = [];
  for (let i = 0; i < left.length; i += BLOCK) {
    const end = Math.min(left.length, i + BLOCK);
    const chunk = encoder.encodeBuffer(toInt16(left, i, end), toInt16(right, i, end));
    if (chunk.length) parts.push(chunk.slice());
    onProgress?.(end / left.length);
    await new Promise((r) => setTimeout(r));
  }
  const last = encoder.flush();
  if (last.length) parts.push(last.slice());
  return new Blob(parts as BlobPart[], { type: 'audio/mpeg' });
}

/** Fades the last seconds out, so the file ends on the loop's tail instead of a cut. */
export function fadeOut(data: Float32Array, samples: number) {
  const n = Math.min(samples, data.length);
  for (let i = 0; i < n; i++) data[data.length - 1 - i] *= i / n;
}
