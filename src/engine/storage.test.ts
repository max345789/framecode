import { describe, expect, it } from 'vitest';
import { decodeSharePayload, encodeSharePayload, parseProjectFile, serializeProjectFile } from './storage';

describe('Project serialization & share links', () => {
  const sample = {
    title: 'Pulse Test',
    code: 'function render(ctx, w, h, t, env) { ctx.fillRect(0, 0, w, h); }',
    duration: 6,
    fps: 60,
    aspect: '4:5' as const,
    inPoint: 1,
    outPoint: 5,
  };

  it('round-trips .framecode.json serialization', () => {
    const raw = serializeProjectFile(sample);
    const parsed = parseProjectFile(raw);
    expect(parsed.title).toBe('Pulse Test');
    expect(parsed.aspect).toBe('4:5');
    expect(parsed.fps).toBe(60);
    expect(parsed.inPoint).toBe(1);
    expect(parsed.outPoint).toBe(5);
  });

  it('rejects invalid .framecode.json without code', () => {
    expect(() => parseProjectFile(JSON.stringify({ version: 1, title: 'Empty' }))).toThrow();
  });

  it('round-trips gzip share payloads', async () => {
    const encoded = await encodeSharePayload(sample);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    const decoded = await decodeSharePayload(encoded);
    expect(decoded).not.toBeNull();
    expect(decoded?.title).toBe('Pulse Test');
    expect(decoded?.code).toBe(sample.code);
    expect(decoded?.inPoint).toBe(1);
    expect(decoded?.outPoint).toBe(5);
  });
});
