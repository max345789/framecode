import { describe, expect, it } from 'vitest';
import {
  ASPECTS,
  clamp,
  compileSceneWithWarnings,
  ease,
  formatBytes,
  formatFileStem,
  formatTime,
  lerp,
  MAX_DURATION,
  normalizeExportRange,
  rng,
  SceneError,
  shot,
  snapTimeToFrame,
} from './runtime';

describe('Acorn compiler & runtime', () => {
  it('compiles a valid scene with zero warnings', () => {
    const code = `
function render(ctx, w, h, t, env) {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
}`;
    const result = compileSceneWithWarnings(code);
    expect(typeof result.runner).toBe('function');
    expect(result.warnings).toEqual([]);
  });

  it('reports exact line and column on syntax errors', () => {
    const code = `function render(ctx, w, h, t, env) {
  const x = ;
}`;
    let caught: unknown;
    try {
      compileSceneWithWarnings(code);
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(SceneError);
    const sceneErr = caught as SceneError;
    expect(sceneErr.line).toBe(2);
    expect(sceneErr.column).toBeGreaterThan(10);
  });

  it('verifies render function exists at compile time', () => {
    const code = `const x = 42;`;
    expect(() => compileSceneWithWarnings(code)).toThrowError(/No render function found/);
  });

  it('warns on non-deterministic calls with exact locations', () => {
    const code = `function render(ctx, w, h, t, env) {
  const a = Math.random();
  const b = Date.now();
  const c = new Date();
  const d = performance.now();
}`;
    const { warnings } = compileSceneWithWarnings(code);
    expect(warnings).toHaveLength(4);
    expect(warnings[0]).toMatchObject({ code: 'non-deterministic', line: 2 });
    expect(warnings[1]).toMatchObject({ code: 'non-deterministic', line: 3 });
    expect(warnings[2]).toMatchObject({ code: 'non-deterministic', line: 4 });
    expect(warnings[3]).toMatchObject({ code: 'non-deterministic', line: 5 });
  });

  it('includes 4:5 portrait aspect ratio', () => {
    expect(ASPECTS['4:5']).toEqual({
      id: '4:5',
      label: '4:5',
      ratio: 4 / 5,
      width: 1080,
      height: 1350,
    });
  });

  it('snaps time accurately to frames', () => {
    expect(snapTimeToFrame(1.01, 30, 5)).toBeCloseTo(30 / 30, 6);
    expect(snapTimeToFrame(1.02, 30, 5)).toBeCloseTo(31 / 30, 6);
    expect(snapTimeToFrame(-1, 30, 5)).toBe(0);
    expect(snapTimeToFrame(99, 30, 5)).toBe(5);
  });

  it('produces deterministic sequences from rng(seed)', () => {
    const a = rng(12345);
    const b = rng(12345);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('computes math & formatting helpers correctly', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(lerp(10, 20, 0.25)).toBe(12.5);
    expect(ease.linear(0.5)).toBe(0.5);
    expect(ease.outCubic(1)).toBe(1);
    expect(formatTime(65.5)).toBe('01:05.50');
    expect(formatBytes(1536)).toBe('2 KB');
    expect(formatFileStem('  Bloom & Glow! ')).toBe('bloom-glow');
  });

  it('normalizes in/out export ranges safely', () => {
    expect(normalizeExportRange(1.5, 4.5, 8)).toEqual({
      startTime: 1.5,
      endTime: 4.5,
      rangeDuration: 3,
    });
    expect(normalizeExportRange(undefined, undefined, 6)).toEqual({
      startTime: 0,
      endTime: 6,
      rangeDuration: 6,
    });
    expect(normalizeExportRange(5, 2, 6).rangeDuration).toBeGreaterThanOrEqual(0.1);
  });

  it('supports long 2D movie durations and shot() time slicing', () => {
    expect(MAX_DURATION).toBe(600);
    let hit = false;
    expect(shot(1.5, 0, 1, () => (hit = true))).toBe(false);
    expect(hit).toBe(false);
    expect(
      shot(2.5, 2, 4, (lt, p) => {
        hit = true;
        expect(lt).toBeCloseTo(0.5);
        expect(p).toBeCloseTo(0.25);
      }),
    ).toBe(true);
    expect(hit).toBe(true);
  });
});
