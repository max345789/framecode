import * as acorn from 'acorn';

export type AspectId = '16:9' | '4:5' | '1:1' | '9:16';

export interface AspectInfo {
  id: AspectId;
  label: string;
  ratio: number;
  width: number;
  height: number;
}

export const ASPECTS: Record<AspectId, AspectInfo> = {
  '16:9': { id: '16:9', label: '16:9', ratio: 16 / 9, width: 1920, height: 1080 },
  '4:5': { id: '4:5', label: '4:5', ratio: 4 / 5, width: 1080, height: 1350 },
  '1:1': { id: '1:1', label: '1:1', ratio: 1, width: 1080, height: 1080 },
  '9:16': { id: '9:16', label: '9:16', ratio: 9 / 16, width: 1080, height: 1920 },
};

export interface SceneEnv {
  duration: number;
  fps: number;
  frame: number;
  progress: number;
  aspect: AspectId;
  width: number;
  height: number;
}

export type AnyCanvasContext2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export type SceneRunner = (ctx: AnyCanvasContext2D, w: number, h: number, t: number, env: SceneEnv) => void;

export type EaseFn = (t: number, overshoot?: number) => number;

const clampNum = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const lerpNum = (a: number, b: number, t: number) => a + (b - a) * t;

export const clamp = clampNum;
export const lerp = lerpNum;

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = clampNum((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function remap(value: number, inMin: number, inMax: number, outMin: number, outMax: number, shouldClamp = true) {
  const t = (value - inMin) / (inMax - inMin);
  return lerpNum(outMin, outMax, shouldClamp ? clampNum(t) : t);
}

export const MAX_DURATION = 600;
export const TAU = Math.PI * 2;

export function shot(
  t: number,
  start: number,
  end: number,
  fn: (localT: number, progress: number) => void,
): boolean {
  if (t < start || t >= end) return false;
  const dur = Math.max(0.0001, end - start);
  fn(t - start, clampNum((t - start) / dur));
  return true;
}

export const ease: Record<string, EaseFn> = {
  linear: (t) => clampNum(t),
  inQuad: (t) => Math.pow(clampNum(t), 2),
  outQuad: (t) => 1 - Math.pow(1 - clampNum(t), 2),
  inOutQuad: (t) => {
    const x = clampNum(t);
    return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  },
  inCubic: (t) => Math.pow(clampNum(t), 3),
  outCubic: (t) => 1 - Math.pow(1 - clampNum(t), 3),
  inOutCubic: (t) => {
    const x = clampNum(t);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  },
  inQuart: (t) => Math.pow(clampNum(t), 4),
  outQuart: (t) => 1 - Math.pow(1 - clampNum(t), 4),
  inOutQuart: (t) => {
    const x = clampNum(t);
    return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
  },
  inQuint: (t) => Math.pow(clampNum(t), 5),
  outQuint: (t) => 1 - Math.pow(1 - clampNum(t), 5),
  inOutQuint: (t) => {
    const x = clampNum(t);
    return x < 0.5 ? 16 * x * x * x * x * x : 1 - Math.pow(-2 * x + 2, 5) / 2;
  },
  inExpo: (t) => {
    const x = clampNum(t);
    return x === 0 ? 0 : Math.pow(2, 10 * x - 10);
  },
  outExpo: (t) => {
    const x = clampNum(t);
    return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
  },
  inOutExpo: (t) => {
    const x = clampNum(t);
    if (x === 0) return 0;
    if (x === 1) return 1;
    return x < 0.5 ? Math.pow(2, 20 * x - 10) / 2 : (2 - Math.pow(2, -20 * x + 10)) / 2;
  },
  inBack: (t, s = 1.70158) => {
    const x = clampNum(t);
    return (s + 1) * x * x * x - s * x * x;
  },
  outBack: (t, s = 1.70158) => {
    const x = clampNum(t);
    return 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);
  },
  inOutBack: (t, s = 1.70158) => {
    const x = clampNum(t);
    const c = s * 1.525;
    return x < 0.5
      ? (Math.pow(2 * x, 2) * ((c + 1) * 2 * x - c)) / 2
      : (Math.pow(2 * x - 2, 2) * ((c + 1) * (x * 2 - 2) + c) + 2) / 2;
  },
  outElastic: (t) => {
    const x = clampNum(t);
    if (x === 0 || x === 1) return x;
    return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
  },
  outBounce: (t) => {
    let x = clampNum(t);
    const n1 = 7.5625;
    const d1 = 2.75;
    if (x < 1 / d1) return n1 * x * x;
    if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75;
    if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375;
    return n1 * (x -= 2.625 / d1) * x + 0.984375;
  },
};

/** Small, fast, seedable PRNG (mulberry32). Deterministic across frames and exports. */
export function rng(seed = 1): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type GrainCanvas = HTMLCanvasElement | OffscreenCanvas;
const grainTiles = new Map<number, GrainCanvas>();

function createTileCanvas(size: number): GrainCanvas {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(size, size);
  }
  const el = document.createElement('canvas');
  el.width = size;
  el.height = size;
  return el;
}

function getGrainTile(seed: number): GrainCanvas {
  const key = seed % 17;
  const cached = grainTiles.get(key);
  if (cached) return cached;
  const size = 180;
  const tile = createTileCanvas(size);
  const tctx = tile.getContext('2d') as AnyCanvasContext2D | null;
  if (!tctx) return tile;
  const image = tctx.createImageData(size, size);
  const random = rng(key * 7919 + 13);
  for (let i = 0; i < image.data.length; i += 4) {
    const bright = random() > 0.48 ? 255 : 0;
    image.data[i] = bright;
    image.data[i + 1] = bright;
    image.data[i + 2] = bright;
    image.data[i + 3] = Math.floor(random() * random() * 120);
  }
  tctx.putImageData(image, 0, 0);
  grainTiles.set(key, tile);
  return tile;
}

/** Film-grain overlay. `opacity` ~0.04–0.10, `seed` changes the pattern. */
export function grain(ctx: AnyCanvasContext2D, w: number, h: number, opacity = 0.07, seed = 1) {
  const tile = getGrainTile(seed);
  const pattern = ctx.createPattern(tile as CanvasImageSource, 'repeat');
  if (!pattern) return;
  ctx.save();
  ctx.globalAlpha = clampNum(opacity, 0, 1);
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

const RUNTIME_PARAMS = ['ctx', 'w', 'h', 't', 'env', 'clamp', 'lerp', 'smoothstep', 'remap', 'ease', 'rng', 'grain', 'shot', 'TAU'] as const;

/** Lines added before user code in the generated function body (plus 2 V8 wrapper lines). */
const WRAPPER_OFFSET = 3;

export class SceneError extends Error {
  line?: number;
  column?: number;
  constructor(message: string, line?: number, column?: number) {
    super(message);
    this.name = 'SceneError';
    this.line = line;
    this.column = column;
  }
}

export interface SceneWarning {
  code: 'non-deterministic';
  message: string;
  line: number;
  column: number;
}

export interface CompileResult {
  runner: SceneRunner;
  warnings: SceneWarning[];
}

function parseSceneLocation(stack: string | undefined): { line?: number; column?: number } {
  if (!stack) return {};
  const match = stack.match(/scene\.js:(\d+):(\d+)/);
  if (!match) return {};
  const rawLine = Number(match[1]) - WRAPPER_OFFSET;
  return { line: rawLine > 0 ? rawLine : undefined, column: Number(match[2]) };
}

function getMemberPath(node: acorn.AnyNode): string | null {
  if (node.type === 'Identifier') return node.name;
  if (node.type === 'MemberExpression' && !node.computed && node.property.type === 'Identifier') {
    const objectName = getMemberPath(node.object as acorn.AnyNode);
    return objectName ? `${objectName}.${node.property.name}` : null;
  }
  return null;
}

function walkAst(node: unknown, visit: (node: acorn.AnyNode) => void): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) walkAst(item, visit);
    return;
  }
  const maybeNode = node as { type?: unknown };
  if (typeof maybeNode.type === 'string') {
    visit(node as acorn.AnyNode);
  }
  for (const key of Object.keys(node)) {
    if (key === 'loc' || key === 'start' || key === 'end') continue;
    const child = (node as Record<string, unknown>)[key];
    if (child && typeof child === 'object') {
      walkAst(child, visit);
    }
  }
}

function analyzeSceneAst(code: string): SceneWarning[] {
  let program: acorn.Program;
  try {
    program = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script', locations: true });
  } catch (error) {
    const err = error as SyntaxError & { loc?: { line: number; column: number } };
    const cleanMessage = (err.message || 'Syntax error').replace(/\s*\(\d+:\d+\)\s*$/, '');
    const line = err.loc?.line;
    const column = typeof err.loc?.column === 'number' ? err.loc.column + 1 : undefined;
    throw new SceneError(cleanMessage, line, column);
  }

  let hasRender = false;
  for (const stmt of program.body) {
    if (stmt.type === 'FunctionDeclaration' && stmt.id?.name === 'render') {
      hasRender = true;
      break;
    }
    if (stmt.type === 'VariableDeclaration') {
      for (const decl of stmt.declarations) {
        if (decl.id.type === 'Identifier' && decl.id.name === 'render') {
          hasRender = true;
          break;
        }
      }
      if (hasRender) break;
    }
  }

  if (!hasRender) {
    throw new SceneError('No render function found. Define function render(ctx, w, h, t, env) { ... }', 1, 1);
  }

  const warnings: SceneWarning[] = [];
  walkAst(program, (node) => {
    if (!node.loc) return;
    const line = node.loc.start.line;
    const column = node.loc.start.column + 1;

    if (node.type === 'CallExpression') {
      const path = getMemberPath(node.callee as acorn.AnyNode);
      if (path === 'Math.random') {
        warnings.push({
          code: 'non-deterministic',
          message: 'Math.random() is non-deterministic across frames — use rng(seed) instead.',
          line,
          column,
        });
      } else if (path === 'Date.now') {
        warnings.push({
          code: 'non-deterministic',
          message: 'Date.now() is non-deterministic — use t or env.progress instead.',
          line,
          column,
        });
      } else if (path === 'performance.now') {
        warnings.push({
          code: 'non-deterministic',
          message: 'performance.now() is non-deterministic — use t instead.',
          line,
          column,
        });
      } else if (path === 'crypto.getRandomValues' || path === 'crypto.randomUUID') {
        warnings.push({
          code: 'non-deterministic',
          message: `${path}() is non-deterministic across frames — use rng(seed) instead.`,
          line,
          column,
        });
      }
    } else if (node.type === 'NewExpression') {
      const path = getMemberPath(node.callee as acorn.AnyNode);
      if (path === 'Date' && node.arguments.length === 0) {
        warnings.push({
          code: 'non-deterministic',
          message: 'new Date() without arguments is non-deterministic — use t or env.progress instead.',
          line,
          column,
        });
      }
    }
  });

  return warnings;
}

/** Compile user scene code and return both runner and static warnings. Throws SceneError on syntax/compile problems. */
export function compileSceneWithWarnings(code: string): CompileResult {
  const warnings = analyzeSceneAst(code);
  const body =
    '"use strict";\n' +
    code +
    '\n;if (typeof render !== "function") {' +
    ' throw new Error("No render function found. Define function render(ctx, w, h, t, env) { ... }");' +
    ' }\nrender(ctx, w, h, t, env);\n//# sourceURL=scene.js';

  let factory: (...args: unknown[]) => void;
  try {
    factory = new Function(...RUNTIME_PARAMS, body) as (...args: unknown[]) => void;
  } catch (error) {
    const err = error as Error;
    const message = err.message || 'Syntax error';
    const loc = parseSceneLocation(err.stack);
    const msgLoc = message.match(/<anonymous>:(\d+):(\d+)/);
    if (!loc.line && msgLoc) {
      loc.line = Number(msgLoc[1]) - WRAPPER_OFFSET;
      loc.column = Number(msgLoc[2]);
    }
    throw new SceneError(message, loc.line && loc.line > 0 ? loc.line : undefined, loc.column);
  }

  const runner: SceneRunner = (ctx, w, h, t, env) => {
    try {
      factory(ctx, w, h, t, env, clamp, lerp, smoothstep, remap, ease, rng, grain, shot, TAU);
    } catch (error) {
      if (error instanceof SceneError) throw error;
      const err = error as Error;
      const loc = parseSceneLocation(err.stack);
      throw new SceneError(err.message || 'Runtime error', loc.line, loc.column);
    }
  };

  return { runner, warnings };
}

/** Compile user scene code. Throws SceneError on syntax problems. */
export function compileScene(code: string): SceneRunner {
  return compileSceneWithWarnings(code).runner;
}

export function snapTimeToFrame(time: number, fps: number, duration: number): number {
  const safeFps = fps > 0 ? fps : 30;
  const safeDuration = Math.max(0, duration);
  const frame = Math.round(clampNum(time, 0, safeDuration) * safeFps);
  return clampNum(frame / safeFps, 0, safeDuration);
}

export function normalizeExportRange(
  inPoint: number | undefined,
  outPoint: number | undefined,
  duration: number,
): { startTime: number; endTime: number; rangeDuration: number } {
  const safeDuration = Math.max(0.1, duration);
  const startTime = clampNum(typeof inPoint === 'number' && Number.isFinite(inPoint) ? inPoint : 0, 0, safeDuration);
  const rawEnd = typeof outPoint === 'number' && Number.isFinite(outPoint) ? outPoint : safeDuration;
  const endTime = clampNum(Math.max(startTime + 0.1, rawEnd), 0, safeDuration);
  return {
    startTime,
    endTime,
    rangeDuration: Math.max(0.1, endTime - startTime),
  };
}

export function drawScene(
  ctx: AnyCanvasContext2D,
  width: number,
  height: number,
  time: number,
  duration: number,
  fps: number,
  aspect: AspectId,
  runner: SceneRunner,
  pixelScale = 1,
) {
  const frame = Math.round(time * fps);
  const env: SceneEnv = {
    duration,
    fps,
    frame,
    progress: duration > 0 ? clampNum(time / duration) : 0,
    aspect,
    width,
    height,
  };
  ctx.save();
  ctx.setTransform(pixelScale, 0, 0, pixelScale, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.filter = 'none';
  runner(ctx, width, height, time, env);
  ctx.restore();
}

export function formatTime(seconds: number, withFrames = false): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const cs = Math.floor((safe % 1) * 100);
  const base = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
  if (!withFrames) return base;
  const frames = Math.floor((safe % 1) * 60);
  return `${base}:${String(frames).padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatFileStem(title: string): string {
  return (
    title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'framecode-scene'
  );
}
