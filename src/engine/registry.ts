export interface EnvFieldDoc {
  name: string;
  key: string;
  type: string;
  description: string;
}

export interface HelperDoc {
  name: string;
  signature: string;
  description: string;
  snippet?: string;
}

export interface EaseDoc {
  name: string;
  description: string;
}

export interface CtxMemberDoc {
  name: string;
  kind: 'method' | 'property';
  detail: string;
  description: string;
  snippet?: string;
}

export interface SnippetDoc {
  label: string;
  detail: string;
  description: string;
  template: string;
}

export interface BundledFontSpec {
  family: string;
  descriptors: string[];
}

export const BUNDLED_FONTS: BundledFontSpec[] = [
  {
    family: 'Inter Variable',
    descriptors: ['400 16px "Inter Variable"', '600 16px "Inter Variable"', '700 16px "Inter Variable"'],
  },
  {
    family: 'Space Grotesk Variable',
    descriptors: ['400 16px "Space Grotesk Variable"', '600 16px "Space Grotesk Variable"', '700 16px "Space Grotesk Variable"'],
  },
  {
    family: 'JetBrains Mono Variable',
    descriptors: ['400 16px "JetBrains Mono Variable"', '600 16px "JetBrains Mono Variable"'],
  },
  {
    family: 'Instrument Serif',
    descriptors: ['400 16px "Instrument Serif"', 'italic 400 16px "Instrument Serif"'],
  },
];

export const ENV_FIELDS: EnvFieldDoc[] = [
  { name: 'duration', key: 'env.duration', type: 'number', description: 'total length in seconds' },
  { name: 'fps', key: 'env.fps', type: 'number', description: 'frame rate set in the timeline' },
  { name: 'frame', key: 'env.frame', type: 'number', description: 'current frame index' },
  { name: 'progress', key: 'env.progress', type: 'number', description: '0 → 1 across the timeline' },
  { name: 'aspect', key: 'env.aspect', type: 'AspectId', description: "'16:9' · '4:5' · '1:1' · '9:16'" },
  { name: 'width', key: 'env.width', type: 'number', description: 'canvas pixel width (same as w)' },
  { name: 'height', key: 'env.height', type: 'number', description: 'canvas pixel height (same as h)' },
];

export const SCENE_HELPERS: HelperDoc[] = [
  {
    name: 'clamp',
    signature: 'clamp(v, min = 0, max = 1)',
    description: 'Constrain a number to a range.',
    snippet: 'clamp(${1:v}, ${2:0}, ${3:1})',
  },
  {
    name: 'lerp',
    signature: 'lerp(a, b, t)',
    description: 'Interpolate between a and b by t (0–1).',
    snippet: 'lerp(${1:a}, ${2:b}, ${3:t})',
  },
  {
    name: 'smoothstep',
    signature: 'smoothstep(edge0, edge1, x)',
    description: 'Smooth ease between two edges.',
    snippet: 'smoothstep(${1:0}, ${2:1}, ${3:x})',
  },
  {
    name: 'remap',
    signature: 'remap(v, inMin, inMax, outMin, outMax, clamp?)',
    description: 'Map a value from one range to another.',
    snippet: 'remap(${1:v}, ${2:0}, ${3:1}, ${4:0}, ${5:100})',
  },
  {
    name: 'rng',
    signature: 'rng(seed)',
    description: 'Seeded random generator. Deterministic across renders — use it instead of Math.random().',
    snippet: 'rng(${1:42})',
  },
  {
    name: 'grain',
    signature: 'grain(ctx, w, h, opacity?, seed?)',
    description: 'Film-grain overlay. Try 0.04–0.08.',
    snippet: 'grain(ctx, w, h, ${1:0.06}, ${2:1})',
  },
  {
    name: 'shot',
    signature: 'shot(t, start, end, (localT, progress) => ...)',
    description: 'Run a scene shot only while t is within [start, end) — ideal for multi-scene 2D movies.',
    snippet: 'shot(t, ${1:0}, ${2:4}, (lt, p) => {\n  ${3}\n});',
  },
  {
    name: 'TAU',
    signature: 'TAU',
    description: '2π, handy for angles and orbits.',
  },
];

export const EASE_DOCS: EaseDoc[] = [
  { name: 'linear', description: 'Constant rate from 0 to 1.' },
  { name: 'inQuad', description: 'Gentle acceleration from 0.' },
  { name: 'outQuad', description: 'Gentle deceleration to 1.' },
  { name: 'inOutQuad', description: 'Smooth quadratic acceleration and deceleration.' },
  { name: 'inCubic', description: 'Stronger cubic acceleration from 0.' },
  { name: 'outCubic', description: 'Stronger cubic deceleration to 1.' },
  { name: 'inOutCubic', description: 'Smooth cubic S-curve.' },
  { name: 'inQuart', description: 'Sharp quartic acceleration.' },
  { name: 'outQuart', description: 'Sharp quartic deceleration.' },
  { name: 'inOutQuart', description: 'Snappy quartic S-curve.' },
  { name: 'inQuint', description: 'Very sharp quintic acceleration.' },
  { name: 'outQuint', description: 'Very sharp quintic deceleration.' },
  { name: 'inOutQuint', description: 'Dramatic quintic S-curve.' },
  { name: 'inExpo', description: 'Exponential ramp-up.' },
  { name: 'outExpo', description: 'Crisp exponential settle.' },
  { name: 'inOutExpo', description: 'High-contrast exponential S-curve.' },
  { name: 'inBack', description: 'Pulls back slightly before accelerating.' },
  { name: 'outBack', description: 'Overshoots slightly before settling.' },
  { name: 'inOutBack', description: 'Pulls back and overshoots at both ends.' },
  { name: 'outElastic', description: 'Springy elastic overshoot.' },
  { name: 'outBounce', description: 'Bouncing settle at 1.' },
];

export const CTX_MEMBERS: CtxMemberDoc[] = [
  { name: 'fillStyle', kind: 'property', detail: 'string | CanvasGradient | CanvasPattern', description: 'Fill color, gradient, or pattern.' },
  { name: 'strokeStyle', kind: 'property', detail: 'string | CanvasGradient | CanvasPattern', description: 'Stroke color, gradient, or pattern.' },
  { name: 'lineWidth', kind: 'property', detail: 'number', description: 'Stroke thickness in pixels.' },
  { name: 'lineCap', kind: 'property', detail: "'butt' | 'round' | 'square'", description: 'Shape of line endpoints.' },
  { name: 'lineJoin', kind: 'property', detail: "'round' | 'bevel' | 'miter'", description: 'Shape of line corners.' },
  { name: 'globalAlpha', kind: 'property', detail: 'number', description: 'Opacity multiplier (0–1).' },
  { name: 'globalCompositeOperation', kind: 'property', detail: 'GlobalCompositeOperation', description: 'Blend mode (e.g. "screen", "lighter").' },
  { name: 'font', kind: 'property', detail: 'string', description: 'CSS font string (e.g. "600 64px Inter Variable").' },
  { name: 'textAlign', kind: 'property', detail: 'CanvasTextAlign', description: 'Horizontal text alignment.' },
  { name: 'textBaseline', kind: 'property', detail: 'CanvasTextBaseline', description: 'Vertical text alignment.' },
  { name: 'shadowColor', kind: 'property', detail: 'string', description: 'Drop shadow color.' },
  { name: 'shadowBlur', kind: 'property', detail: 'number', description: 'Shadow blur radius in pixels.' },
  { name: 'filter', kind: 'property', detail: 'string', description: 'Canvas filter (e.g. "blur(12px)").' },
  { name: 'save', kind: 'method', detail: 'save()', description: 'Push current transform and style state.', snippet: 'save()' },
  { name: 'restore', kind: 'method', detail: 'restore()', description: 'Pop saved transform and style state.', snippet: 'restore()' },
  { name: 'translate', kind: 'method', detail: 'translate(x, y)', description: 'Move the canvas origin.', snippet: 'translate(${1:x}, ${2:y})' },
  { name: 'rotate', kind: 'method', detail: 'rotate(angle)', description: 'Rotate the canvas in radians.', snippet: 'rotate(${1:angle})' },
  { name: 'scale', kind: 'method', detail: 'scale(x, y)', description: 'Scale the canvas axes.', snippet: 'scale(${1:x}, ${2:y})' },
  { name: 'beginPath', kind: 'method', detail: 'beginPath()', description: 'Start a new drawing path.', snippet: 'beginPath()' },
  { name: 'closePath', kind: 'method', detail: 'closePath()', description: 'Close the current subpath.', snippet: 'closePath()' },
  { name: 'moveTo', kind: 'method', detail: 'moveTo(x, y)', description: 'Move pen without drawing.', snippet: 'moveTo(${1:x}, ${2:y})' },
  { name: 'lineTo', kind: 'method', detail: 'lineTo(x, y)', description: 'Draw a straight line segment.', snippet: 'lineTo(${1:x}, ${2:y})' },
  { name: 'arc', kind: 'method', detail: 'arc(x, y, r, startAngle, endAngle)', description: 'Draw a circular arc.', snippet: 'arc(${1:x}, ${2:y}, ${3:r}, 0, TAU)' },
  { name: 'roundRect', kind: 'method', detail: 'roundRect(x, y, w, h, radii)', description: 'Add a rounded rectangle path.', snippet: 'roundRect(${1:x}, ${2:y}, ${3:w}, ${4:h}, ${5:16})' },
  { name: 'fillRect', kind: 'method', detail: 'fillRect(x, y, w, h)', description: 'Draw a filled rectangle.', snippet: 'fillRect(${1:0}, ${2:0}, ${3:w}, ${4:h})' },
  { name: 'strokeRect', kind: 'method', detail: 'strokeRect(x, y, w, h)', description: 'Draw a stroked rectangle.', snippet: 'strokeRect(${1:0}, ${2:0}, ${3:w}, ${4:h})' },
  { name: 'clearRect', kind: 'method', detail: 'clearRect(x, y, w, h)', description: 'Clear pixels to transparent.', snippet: 'clearRect(${1:0}, ${2:0}, ${3:w}, ${4:h})' },
  { name: 'fill', kind: 'method', detail: 'fill()', description: 'Fill the current path.', snippet: 'fill()' },
  { name: 'stroke', kind: 'method', detail: 'stroke()', description: 'Stroke the current path.', snippet: 'stroke()' },
  { name: 'fillText', kind: 'method', detail: 'fillText(text, x, y)', description: 'Render filled text.', snippet: 'fillText(${1:text}, ${2:x}, ${3:y})' },
  { name: 'strokeText', kind: 'method', detail: 'strokeText(text, x, y)', description: 'Render outlined text.', snippet: 'strokeText(${1:text}, ${2:x}, ${3:y})' },
  { name: 'measureText', kind: 'method', detail: 'measureText(text)', description: 'Measure text width and metrics.', snippet: 'measureText(${1:text})' },
  { name: 'createLinearGradient', kind: 'method', detail: 'createLinearGradient(x0, y0, x1, y1)', description: 'Create a linear gradient.', snippet: 'createLinearGradient(${1:0}, ${2:0}, ${3:w}, ${4:h})' },
  { name: 'createRadialGradient', kind: 'method', detail: 'createRadialGradient(x0, y0, r0, x1, y1, r1)', description: 'Create a radial gradient.', snippet: 'createRadialGradient(${1:w / 2}, ${2:h / 2}, ${3:0}, ${4:w / 2}, ${5:h / 2}, ${6:w * 0.5})' },
  { name: 'clip', kind: 'method', detail: 'clip()', description: 'Clip subsequent drawing to the current path.', snippet: 'clip()' },
];

export const SCENE_SNIPPETS: SnippetDoc[] = [
  {
    label: 'render',
    detail: 'snippet · scene entry point',
    description: 'Define the required render(ctx, w, h, t, env) function.',
    template: `function render(ctx, w, h, t, env) {\n  ctx.fillStyle = '#0D0E12';\n  ctx.fillRect(0, 0, w, h);\n\n  const p = ease.outCubic(env.progress);\n  \${1}\n}`,
  },
  {
    label: 'gradient',
    detail: 'snippet · linear gradient fill',
    description: 'Create a two-stop linear gradient background.',
    template: `const grad = ctx.createLinearGradient(0, 0, w, h);\ngrad.addColorStop(0, '\${1:#11131A}');\ngrad.addColorStop(1, '\${2:#1E2433}');\nctx.fillStyle = grad;\nctx.fillRect(0, 0, w, h);`,
  },
  {
    label: 'type-on',
    detail: 'snippet · animated text reveal',
    description: 'Typewriter text reveal synchronized to time t.',
    template: `const text = '\${1:Framecode}';\nconst chars = Math.floor(ease.outCubic(clamp(t / \${2:1.6})) * text.length);\nctx.fillStyle = '#F3EFE7';\nctx.font = '600 72px "Space Grotesk Variable"';\nctx.textAlign = 'center';\nctx.textBaseline = 'middle';\nctx.fillText(text.slice(0, chars), w / 2, h / 2);`,
  },
  {
    label: 'orbit',
    detail: 'snippet · orbital motion',
    description: 'Circular orbit around the canvas center using TAU.',
    template: `const angle = env.progress * TAU;\nconst radius = Math.min(w, h) * \${1:0.24};\nconst x = w / 2 + Math.cos(angle) * radius;\nconst y = h / 2 + Math.sin(angle) * radius;\nctx.fillStyle = '\${2:#FF6736}';\nctx.beginPath();\nctx.arc(x, y, \${3:24}, 0, TAU);\nctx.fill();`,
  },
  {
    label: 'soundtrack',
    detail: 'snippet · deterministic Web Audio track',
    description: 'Define an optional soundtrack(audio, env) function synced to export & preview.',
    template: `function soundtrack(audio, env) {\n  audio.tone(\${1:220}, 0, 0.4, { type: 'triangle', gain: 0.25 });\n  audio.noise(\${2:0.5}, 0.15, { gain: 0.12, filter: 1400 });\n}`,
  },
];
