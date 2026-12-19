import test from 'node:test';
import assert from 'node:assert/strict';
import {
  base64ToBytes,
  bytesToBase64,
  computeRmsLevel,
  downsampleFloat32,
  encodeMicChunkToBase64,
  float32ToPcm16Bytes,
  pcm16BytesToFloat32,
} from './pcm';

test('float32 <-> PCM16 little-endian round-trips within quantization tolerance', () => {
  const input = new Float32Array([-1.0, -0.5, 0, 0.25, 0.75, 1.0]);
  const bytes = float32ToPcm16Bytes(input);
  assert.equal(bytes.byteLength, input.length * 2);

  const output = pcm16BytesToFloat32(bytes);
  assert.equal(output.length, input.length);
  for (let i = 0; i < input.length; i++) {
    assert.ok(Math.abs(output[i] - input[i]) < 0.001, `Mismatch at ${i}: ${output[i]} vs ${input[i]}`);
  }
});

test('float32ToPcm16Bytes clamps out-of-range samples', () => {
  const input = new Float32Array([-2.5, 3.8]);
  const bytes = float32ToPcm16Bytes(input);
  const view = new DataView(bytes.buffer);
  assert.equal(view.getInt16(0, true), -32768);
  assert.equal(view.getInt16(2, true), 32767);
});

test('base64 round-trip preserves raw PCM bytes', () => {
  const sample = new Float32Array([0.1, -0.2, 0.45, -0.9, 0]);
  const pcm = float32ToPcm16Bytes(sample);
  const encoded = bytesToBase64(pcm);
  const decoded = base64ToBytes(encoded);
  assert.deepEqual(decoded, pcm);
});

test('downsampleFloat32 converts 48kHz to 16kHz cleanly', () => {
  const source = new Float32Array(480).fill(0.5);
  const result = downsampleFloat32(source, 48000, 16000);
  assert.equal(result.length, 160);
  assert.ok(Math.abs(result[0] - 0.5) < 1e-6);
});

test('encodeMicChunkToBase64 returns valid base64 matching expected 16kHz sample count', () => {
  const source = new Float32Array(960);
  for (let i = 0; i < source.length; i++) {
    source[i] = Math.sin((i / source.length) * Math.PI * 2) * 0.4;
  }
  const encoded = encodeMicChunkToBase64(source, 48000);
  const decodedBytes = base64ToBytes(encoded);
  assert.equal(decodedBytes.byteLength, 320 * 2);
});

test('computeRmsLevel returns 0 for silence and clamps loud signals to 1', () => {
  assert.equal(computeRmsLevel(new Float32Array(128)), 0);
  assert.equal(computeRmsLevel(new Float32Array(128).fill(1.0)), 1);
  const mid = computeRmsLevel(new Float32Array(128).fill(0.1), 2.5);
  assert.ok(mid > 0.2 && mid < 0.3);
});
