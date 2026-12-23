# Framecode

**Write code. Watch it move. Render it to video.**

Framecode is a browser-based motion studio: a code editor on the left, a live canvas
viewport and timeline on the right. Every frame is drawn by a single JavaScript
function you write, and the same function renders a frame-accurate MP4 or WebM
directly in your browser — no server, no upload, no ffmpeg.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build into dist/
npm run preview  # serve the production build
```

Use a current Chromium-based browser (Chrome or Edge) for the best export support.

## How a scene works

A scene is one JavaScript file that defines `render`:

```js
function render(ctx, w, h, t, env) {
  ctx.fillStyle = '#101114';
  ctx.fillRect(0, 0, w, h);
  // ctx  CanvasRenderingContext2D
  // w,h  pixel size of the canvas (depends on aspect ratio)
  // t    current time in seconds
  // env  { duration, fps, frame, progress, aspect, width, height }
}
```

The whole file is re-executed for every frame, followed by a call to `render`.
Keep scenes deterministic: derive everything from `t` and the helpers instead of
`Math.random()` or `Date.now()`, and the preview matches the export exactly.

### Helpers in scope

| Helper | Purpose |
| --- | --- |
| `clamp(v, min = 0, max = 1)` | Constrain a value to a range |
| `lerp(a, b, t)` | Linear interpolation |
| `smoothstep(edge0, edge1, x)` | Smooth easing between two edges |
| `remap(v, inMin, inMax, outMin, outMax, clamp?)` | Map one range onto another |
| `ease.<name>(t)` | 20 easings: `linear`, `inQuad`…`outBounce`, `inBack`/`outBack`/`inOutBack`, `outElastic` |
| `rng(seed)` | Seeded PRNG (mulberry32) — deterministic random numbers |
| `grain(ctx, w, h, opacity?, seed?)` | Film-grain overlay |
| `TAU` | `2π` |

Fonts available to canvas: `"Space Grotesk Variable"`, `"JetBrains Mono Variable"`
and `"Instrument Serif"` — all bundled locally, so exports never fall back to a
system font.

## Studio features

- **Live preview** — edits auto-run after a short pause (toggle Auto-run off for
  manual runs with the Run button or `Ctrl/⌘ + Enter`).
- **Error reporting** — syntax and runtime errors are surfaced with scene line/column
  numbers while the preview holds the last working scene.
- **Timeline** — drag to scrub, restart, play/pause, loop toggle, FPS (30/60) and
  duration (1–30 s).
- **Aspect ratios** — 16:9 (1920×1080), 1:1 (1080×1080), 9:16 (1080×1920). All four
  starter templates re-layout for each format.
- **Templates** — Kinetic Type, Orbital, Bloom and Tidal, each with a live animated
  preview in the template library.
- **PNG snapshot** — save the current canvas frame at full resolution.
- **Video export** — MP4 (H.264) or WebM (VP9), full resolution or 720p-class
  (2/3), 30 or 60 fps, with progress, ETA, cancel, inline playback preview and
  download. Encoding happens locally via WebCodecs and `mp4-muxer`/`webm-muxer`;
  browsers without WebCodecs fall back to real-time `MediaRecorder` capture.
- **Autosave** — project title, code, aspect, FPS and duration persist in
  `localStorage`.
- **Shortcuts** — `Space` play/pause, `Ctrl/⌘ + Enter` run, `←`/`→` step one frame,
  `Esc` close dialogs.

## Project layout

```
src/
  App.tsx                    workspace state, playback clock, shortcuts, persistence
  components/
    TopBar.tsx               brand, title, aspect switch, API / Templates / Export
    CodeEditor.tsx           CodeMirror 6 editor with custom dark theme
    Stage.tsx                canvas viewport, fit-to-stage, timeline + transport
    TemplatesModal.tsx       template library with live animated previews
    ApiModal.tsx             in-app API reference
    ExportModal.tsx          render settings, progress, result preview + download
    Modal.tsx                portal modal with focus + Escape handling
  engine/
    runtime.ts               scene compiler, helpers, drawScene, formatting
    export.ts                WebCodecs / MediaRecorder export pipeline, capabilities
  scenes/                    Kinetic Type, Orbital, Bloom, Tidal (plain JS scene files)
  data/templates.ts          template metadata + raw scene source
  styles.css                 studio theme, layout, modals, responsive rules
```

## Notes on export

- MP4 export uses H.264 (`avc1`) through `mp4-muxer`; WebM uses VP9 (`vp09`) through
  `webm-muxer`. Codec support is probed per resolution/frame rate before rendering.
- Encoder queues are bounded (backpressure + event-loop yields) so long scenes do not
  exhaust memory, and cancelling aborts cleanly.
- If WebCodecs can't encode the selected setup, the export dialog says so and uses
  real-time MediaRecorder capture instead.
- Everything is local: scene code, frames and files never leave the machine.
