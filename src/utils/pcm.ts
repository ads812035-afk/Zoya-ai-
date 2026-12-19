/**
 * Pure PCM16 audio encoding, decoding, resampling, and RMS amplitude helpers.
 * Safe in both browser and Node environments (no DOM dependencies).
 */

export const INPUT_SAMPLE_RATE = 16000;
export const OUTPUT_SAMPLE_RATE = 24000;

/**
 * Downsamples Float32 mono audio from `sourceRate` to `targetRate`
 * using simple box-averaging antialiasing for clean voice intelligibility.
 */
export function downsampleFloat32(
  samples: Float32Array,
  sourceRate: number,
  targetRate: number
): Float32Array {
  if (sourceRate === targetRate || samples.length === 0) {
    return samples;
  }
  if (targetRate > sourceRate) {
    const ratio = sourceRate / targetRate;
    const outLength = Math.floor(samples.length / ratio);
    const result = new Float32Array(outLength);
    for (let i = 0; i < outLength; i++) {
      const idx = i * ratio;
      const low = Math.floor(idx);
      const high = Math.min(low + 1, samples.length - 1);
      const frac = idx - low;
      result[i] = samples[low] * (1 - frac) + samples[high] * frac;
    }
    return result;
  }

  const ratio = sourceRate / targetRate;
  const outLength = Math.max(1, Math.floor(samples.length / ratio));
  const result = new Float32Array(outLength);

  for (let i = 0; i < outLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(samples.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += samples[j];
      count++;
    }
    result[i] = count > 0 ? sum / count : 0;
  }
  return result;
}

/**
 * Converts normalized Float32 samples [-1, 1] to signed 16-bit little-endian PCM bytes.
 */
export function float32ToPcm16Bytes(samples: Float32Array): Uint8Array {
  const bytes = new Uint8Array(samples.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    const int16 = clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);
    view.setInt16(i * 2, int16, true);
  }
  return bytes;
}

/**
 * Converts signed 16-bit little-endian PCM bytes to normalized Float32 samples [-1, 1].
 */
export function pcm16BytesToFloat32(bytes: Uint8Array): Float32Array<ArrayBuffer> {
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const out = new Float32Array(sampleCount);
  const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
  for (let i = 0; i < sampleCount; i++) {
    out[i] = view.getInt16(i * 2, true) / 32768;
  }
  return out;
}

/**
 * Encodes a byte array into standard Base64.
 */
export function bytesToBase64(bytes: Uint8Array): string {
  if (typeof btoa === 'function') {
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const slice = bytes.subarray(i, i + chunkSize);
      binary += String.fromCharCode(...slice);
    }
    return btoa(binary);
  }
  return Buffer.from(bytes).toString('base64');
}

/**
 * Decodes standard Base64 into a Uint8Array.
 */
export function base64ToBytes(base64: string): Uint8Array {
  if (typeof atob === 'function') {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  const buf = Buffer.from(base64, 'base64');
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

/**
 * Encodes Float32 mic samples directly into Base64 PCM16 little-endian at 16kHz.
 */
export function encodeMicChunkToBase64(
  samples: Float32Array,
  sourceSampleRate: number
): string {
  const resampled = downsampleFloat32(samples, sourceSampleRate, INPUT_SAMPLE_RATE);
  const pcmBytes = float32ToPcm16Bytes(resampled);
  return bytesToBase64(pcmBytes);
}

/**
 * Computes smoothed RMS amplitude normalized to [0, 1] for visualizer reactivity.
 */
export function computeRmsLevel(samples: Float32Array, gain = 2.6): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i];
    sumSq += v * v;
  }
  const rms = Math.sqrt(sumSq / samples.length);
  return Math.max(0, Math.min(1, rms * gain));
}
