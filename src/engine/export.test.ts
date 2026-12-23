import { describe, expect, it } from 'vitest';
import { defaultBitrate, exportDimensions, PLATFORM_PRESETS, QUALITY_PRESETS } from './export';
import { ASPECTS } from './runtime';

describe('Export presets & math', () => {
  it('scales bitrate across draft, standard, and high presets', () => {
    const draft = defaultBitrate(1920, 1080, 30, 'draft');
    const standard = defaultBitrate(1920, 1080, 30, 'standard');
    const high = defaultBitrate(1920, 1080, 30, 'high');
    expect(draft).toBeLessThan(standard);
    expect(standard).toBeLessThan(high);
  });

  it('allows higher bitrate cap for 4K high quality exports', () => {
    const fourKHigh = defaultBitrate(3840, 2160, 60, 'high');
    expect(fourKHigh).toBeGreaterThan(24_000_000);
    expect(fourKHigh).toBeLessThanOrEqual(QUALITY_PRESETS.high.maxBitrate);
  });

  it('computes 2x 4K and 4:5 export dimensions with even pixels', () => {
    expect(exportDimensions('16:9', 2)).toEqual({ width: 3840, height: 2160 });
    expect(exportDimensions('4:5', 1)).toEqual({ width: 1080, height: 1350 });
    expect(exportDimensions('16:9', 2 / 3)).toEqual({ width: 1280, height: 720 });
  });

  it('defines valid platform presets', () => {
    expect(PLATFORM_PRESETS.length).toBeGreaterThanOrEqual(4);
    for (const preset of PLATFORM_PRESETS) {
      expect(ASPECTS[preset.aspect]).toBeDefined();
      expect(QUALITY_PRESETS[preset.quality]).toBeDefined();
      expect([30, 60]).toContain(preset.fps);
    }
  });
});
