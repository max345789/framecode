import { Braces, Keyboard } from 'lucide-react';
import Modal from './Modal';
import { EASE_DOCS, ENV_FIELDS, SCENE_HELPERS } from '../engine/registry';

interface ApiModalProps {
  onClose: () => void;
}

export default function ApiModal({ onClose }: ApiModalProps) {
  return (
    <Modal onClose={onClose} labelledBy="api-title" className="api-modal">
      <header className="modal-head">
        <div className="modal-eyebrow">
          <Braces size={13} strokeWidth={2.2} />
          Scene API
        </div>
        <h2 id="api-title">Everything is canvas, timed by seconds</h2>
        <p>
          A scene is a single JavaScript file. On every frame, Framecode runs your code from top to bottom and calls{' '}
          <code className="inline-code">render</code> with a fresh 2D canvas context.
        </p>
      </header>

      <div className="api-body">
        <section className="api-section">
          <h3 className="api-heading">Entry point</h3>
          <pre className="api-code">
            <code>{`function render(ctx, w, h, t, env) {
  // ctx  CanvasRenderingContext2D (canvas is w × h pixels)
  // w,h  pixel dimensions, e.g. 1920 × 1080
  // t    current time in seconds
  ctx.fillStyle = '#101114';
  ctx.fillRect(0, 0, w, h);
}`}</code>
          </pre>
          <div className="env-grid">
            {ENV_FIELDS.map((field) => (
              <div className="env-item" key={field.key}>
                <code>{field.key}</code>
                <span>{field.description}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="api-section">
          <h3 className="api-heading">Helpers in scope</h3>
          <div className="helper-grid">
            {SCENE_HELPERS.map((helper) => (
              <div className="helper-card" key={helper.signature}>
                <code>{helper.signature}</code>
                <span>{helper.description}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="api-section">
          <h3 className="api-heading">Easing — <code className="api-heading-code">ease.&lt;name&gt;(t)</code></h3>
          <div className="ease-chips">
            {EASE_DOCS.map((item) => (
              <code key={item.name} title={item.description}>
                {item.name}
              </code>
            ))}
          </div>
          <p className="api-note">
            Example: <code>const p = ease.outExpo(clamp(t / 1.2));</code> — all easing functions clamp their input and
            return 0→1. <code>outBack</code> and <code>outElastic</code> overshoot for playful entrances.
          </p>
        </section>

        <section className="api-section">
          <h3 className="api-heading">Make it repeatable</h3>
          <pre className="api-code">
            <code>{`const rand = rng(42);            // build once per frame
const x = rand() * w;            // same value at the same t

// animated circle
const p = ease.outCubic(clamp(t / 1.5));
ctx.fillStyle = '#FF6736';
ctx.beginPath();
ctx.arc(lerp(-80, w / 2, p), h / 2, 90, 0, TAU);
ctx.fill();`}</code>
          </pre>
          <p className="api-note">
            Avoid <code>Math.random()</code>, <code>Date.now()</code> and browser state in your scene. Previews and
            exports draw each frame independently, so time-based code is what makes MP4 rendering frame-accurate.
          </p>
        </section>

        <section className="api-section">
          <h3 className="api-heading">Optional soundtrack — <code className="api-heading-code">soundtrack(audio, env)</code></h3>
          <pre className="api-code">
            <code>{`function soundtrack(audio, env) {
  audio.tone(220, 0, 0.4, { type: 'triangle', gain: 0.25, glideTo: 440 });
  audio.noise(0.5, 0.15, { gain: 0.12, filter: 1400 });
}`}</code>
          </pre>
          <p className="api-note">
            Deterministic Web Audio events are synthesized offline, synced to timeline playback, and muxed as AAC (MP4)
            or Opus (WebM).
          </p>
        </section>
      </div>

      <footer className="api-footer">
        <div className="shortcut-list">
          <span className="shortcut-title"><Keyboard size={14} strokeWidth={1.75} /> Shortcuts</span>
          <span className="shortcut"><kbd>Space</kbd> play / pause</span>
          <span className="shortcut"><kbd>Ctrl/⌘</kbd><kbd>↵</kbd> run code</span>
          <span className="shortcut"><kbd>Ctrl/⌘</kbd><kbd>K</kbd> command palette</span>
          <span className="shortcut"><kbd>←</kbd><kbd>→</kbd> step frame on timeline</span>
        </div>
        <button type="button" className="btn btn-primary" onClick={onClose}>
          Got it
        </button>
      </footer>
    </Modal>
  );
}
