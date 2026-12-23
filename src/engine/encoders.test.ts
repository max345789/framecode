import { describe, expect, it } from 'vitest';
import { buildZipArchive, encodeAnimatedGif } from './encoders';
import { remixSceneCode } from './remix';

describe('Sprint 3 encoders & remix', () => {
  it('builds a valid ZIP archive with PK header and file entries', () => {
    const zip = buildZipArchive([
      { name: 'frame-0001.png', data: new Uint8Array([1, 2, 3, 4]) },
      { name: 'frame-0002.png', data: new Uint8Array([5, 6, 7, 8]) },
    ]);
    expect(zip[0]).toBe(0x50); // 'P'
    expect(zip[1]).toBe(0x4b); // 'K'
    expect(zip.length).toBeGreaterThan(60);
  });

  it('encodes a looping GIF89a animation', () => {
    const rgba = new Uint8ClampedArray(4 * 4 * 4).fill(255);
    const gif = encodeAnimatedGif(
      [
        { rgba, delayCs: 5 },
        { rgba, delayCs: 5 },
      ],
      4,
      4,
    );
    const header = new TextDecoder().decode(gif.slice(0, 6));
    expect(header).toBe('GIF89a');
    expect(gif[gif.length - 1]).toBe(0x3b); // GIF trailer
  });

  it('remixes hex colors and rng seeds deterministically', () => {
    const src = `const bg = '#0D0E12'; const fg = '#FF6736'; const r = rng(42);`;
    const remixed = remixSceneCode(src, 1);
    expect(remixed).not.toBe(src);
    expect(remixed).toContain('rng(');
    expect(remixed).toBe(remixSceneCode(src, 1));
  });
});
