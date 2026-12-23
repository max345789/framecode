import { useEffect, useRef } from 'react';
import { ArrowUpRight, Sparkles } from 'lucide-react';
import Modal from './Modal';
import { TEMPLATES, type SceneTemplate } from '../data/templates';
import { compileScene, drawScene, type SceneRunner } from '../engine/runtime';

const OFFSETS: Record<string, number> = {
  'kinetic-type': 2.25,
  orbital: 2.7,
  bloom: 2.5,
  tidal: 2.8,
};

const PREVIEW_W = 640;
const PREVIEW_H = 360;

function TemplatePreview({ template }: { template: SceneTemplate }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;
    canvas.width = PREVIEW_W;
    canvas.height = PREVIEW_H;

    let runner: SceneRunner;
    try {
      runner = compileScene(template.code);
    } catch {
      ctx.fillStyle = '#121418';
      ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H);
      return;
    }

    const offset = OFFSETS[template.id] ?? 1.8;
    const started = performance.now();
    let raf = 0;
    let lastDraw = 0;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - lastDraw < 1000 / 30) return;
      lastDraw = now;
      const t = (((now - started) / 1000 + offset) % template.duration + template.duration) % template.duration;
      try {
        drawScene(ctx, PREVIEW_W, PREVIEW_H, t, template.duration, template.fps, '16:9', runner);
      } catch {
        // A broken preview should not take down the gallery.
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [template]);

  return <canvas ref={canvasRef} className="template-canvas" aria-label={`${template.name} animated preview`} />;
}

interface TemplatesModalProps {
  onClose: () => void;
  onSelect: (template: SceneTemplate) => void;
}

export default function TemplatesModal({ onClose, onSelect }: TemplatesModalProps) {
  return (
    <Modal onClose={onClose} labelledBy="templates-title" className="templates-modal">
      <header className="modal-head">
        <div className="modal-eyebrow">
          <Sparkles size={13} strokeWidth={2.2} />
          Template library
        </div>
        <h2 id="templates-title">Start from a moving idea</h2>
        <p>
          Four ready-to-render scenes written in plain canvas JavaScript. Pick one, make it yours, then export it as a
          video.
        </p>
      </header>

      <div className="template-grid">
        {TEMPLATES.map((template) => (
          <button
            key={template.id}
            type="button"
            className="template-card"
            onClick={() => onSelect(template)}
            aria-label={`Use the ${template.name} template`}
          >
            <span className="template-thumb">
              <TemplatePreview template={template} />
              <span className="template-badge">
                {template.duration}s · {template.fps} fps
              </span>
              <span className="template-play" aria-hidden="true">
                Use template <ArrowUpRight size={14} strokeWidth={2.4} />
              </span>
            </span>
            <span className="template-info">
              <span className="template-title-row">
                <span className="template-name">{template.name}</span>
                <span className="template-tagline">{template.tagline}</span>
              </span>
              <span className="template-desc">{template.description}</span>
              <span className="template-tags">
                {template.tags.map((tag) => (
                  <span key={tag} className="tag">
                    {tag}
                  </span>
                ))}
              </span>
            </span>
          </button>
        ))}
      </div>

      <p className="modal-footnote">Every template is plain canvas JavaScript — no dependencies, no build step.</p>
    </Modal>
  );
}
