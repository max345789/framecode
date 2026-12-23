import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Search, Sparkles } from 'lucide-react';
import Modal from './Modal';
import { TEMPLATE_CATEGORIES, TEMPLATES, type SceneTemplate, type TemplateCategory } from '../data/templates';
import { compileScene, drawScene, type SceneRunner } from '../engine/runtime';

const OFFSETS: Record<string, number> = {
  'kinetic-type': 2.25,
  orbital: 2.7,
  bloom: 2.5,
  tidal: 2.8,
  'pulse-spectrum': 1.4,
  'metric-reveal': 2.2,
  'code-type-on': 2.6,
  'iso-grid': 1.2,
  'silk-ribbon': 1.6,
  'film-leader': 0.4,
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
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<TemplateCategory | 'All'>('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TEMPLATES.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.tagline.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [query, category]);

  return (
    <Modal onClose={onClose} labelledBy="templates-title" className="templates-modal">
      <header className="modal-head">
        <div className="modal-eyebrow">
          <Sparkles size={13} strokeWidth={1.75} />
          Template library
        </div>
        <h2 id="templates-title">Start from a moving idea</h2>
        <p>
          {TEMPLATES.length} ready-to-render scenes written in plain canvas JavaScript. Pick one, make it yours, then
          export it as a video.
        </p>
      </header>

      <div className="template-toolbar">
        <div className="template-search">
          <Search size={14} strokeWidth={1.75} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search templates"
            aria-label="Search templates"
          />
        </div>
        <div className="template-cats" role="group" aria-label="Filter by category">
          {(['All', ...TEMPLATE_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              className={`preset-chip ${category === cat ? 'is-active' : ''}`}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="template-grid">
        {filtered.map((template) => (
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
                Use template <ArrowUpRight size={14} strokeWidth={1.75} />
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
        {filtered.length === 0 && <p className="template-empty">No templates match “{query}”.</p>}
      </div>

      <p className="modal-footnote">Every template is plain canvas JavaScript — no dependencies, no build step.</p>
    </Modal>
  );
}
