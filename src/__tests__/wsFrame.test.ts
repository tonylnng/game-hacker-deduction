import { describe, expect, it } from 'vitest';
// @ts-expect-error Pure ESM backend module
import { createWsFrameDecoder, encodeWsFrame } from '../../server/wsFrame.mjs';

function buildMaskedClientFrame(text: string): Buffer {
  const payload = Buffer.from(text, 'utf8');
  const maskKey = Buffer.from([0x11, 0x22, 0x33, 0x44]);
  const masked = Buffer.allocUnsafe(payload.length);
  for (let i = 0; i < payload.length; i++) {
    masked[i] = payload[i] ^ maskKey[i & 3];
  }
  const header = Buffer.from([0x81, 0x80 | payload.length]);
  return Buffer.concat([header, maskKey, masked]);
}

describe('wsFrame codec', () => {
  it('encodes and decodes unmasked frames cleanly', () => {
    const frames: string[] = [];
    const decode = createWsFrameDecoder(({ opcode, payload }: { opcode: number; payload: Buffer }) => {
      expect(opcode).toBe(0x01);
      frames.push(payload.toString('utf8'));
    });

    const f1 = encodeWsFrame(0x01, Buffer.from('hello', 'utf8'));
    const f2 = encodeWsFrame(0x01, Buffer.from('x'.repeat(200), 'utf8'));
    const combined = Buffer.concat([f1, f2]);

    // Feed in fragmented chunks
    decode(combined.subarray(0, 3));
    decode(combined.subarray(3, 12));
    decode(combined.subarray(12));

    expect(frames).toEqual(['hello', 'x'.repeat(200)]);
  });

  it('unmasks client frames properly', () => {
    const out: string[] = [];
    const decode = createWsFrameDecoder(({ payload }: { payload: Buffer }) => {
      out.push(payload.toString('utf8'));
    });
    decode(buildMaskedClientFrame('{"type":"PING"}'));
    expect(out).toEqual(['{"type":"PING"}']);
  });
});
