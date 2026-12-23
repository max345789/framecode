import { Braces, Check, Download, FolderOpen, LayoutGrid, Share2, Shuffle } from 'lucide-react';
import { ASPECTS, type AspectId } from '../engine/runtime';

interface TopBarProps {
  title: string;
  onTitleChange: (title: string) => void;
  aspect: AspectId;
  onAspectChange: (aspect: AspectId) => void;
  onOpenProjects: () => void;
  onOpenTemplates: () => void;
  onOpenApi: () => void;
  onRemix: () => void;
  onShare: () => void;
  onOpenExport: () => void;
  saved: boolean;
  exportBlocked: boolean;
}

const ASPECT_ORDER: AspectId[] = ['16:9', '4:5', '1:1', '9:16'];

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 36 36" width="30" height="30" fill="none">
        <rect x="1" y="1" width="34" height="34" rx="10" fill="#FF6736" />
        <rect x="1" y="1" width="34" height="34" rx="10" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
        <path d="M14.2 10.6c0-1.1 1.2-1.8 2.2-1.2l10.2 6.1c1 .6 1 2 0 2.6l-10.2 6.1c-1 .6-2.2-.1-2.2-1.2V10.6Z" fill="#160D08" />
        <rect x="7.5" y="8" width="3.2" height="3.2" rx="1" fill="#160D08" />
      </svg>
    </span>
  );
}

function RatioGlyph({ aspect }: { aspect: AspectId }) {
  const dims: Record<AspectId, { w: number; h: number }> = {
    '16:9': { w: 15, h: 9 },
    '4:5': { w: 9, h: 11 },
    '1:1': { w: 11, h: 11 },
    '9:16': { w: 8, h: 13 },
  };
  const { w, h } = dims[aspect];
  return <span className="ratio-glyph" style={{ width: w, height: h }} aria-hidden="true" />;
}

export default function TopBar({
  title,
  onTitleChange,
  aspect,
  onAspectChange,
  onOpenProjects,
  onOpenTemplates,
  onOpenApi,
  onRemix,
  onShare,
  onOpenExport,
  saved,
  exportBlocked,
}: TopBarProps) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="brand" aria-label="Framecode">
          <BrandMark />
          <span className="brand-name">framecode</span>
        </div>
        <span className="topbar-divider" aria-hidden="true" />
        <div className="project-meta">
          <input
            className="project-title"
            value={title}
            onChange={(event) => onTitleChange(event.target.value)}
            aria-label="Project title"
            spellCheck={false}
            maxLength={48}
            style={{ width: `${Math.min(26, Math.max(8, title.length + 1))}ch` }}
          />
          <span className={`save-state ${saved ? 'is-saved' : ''}`}>
            {saved ? <Check size={11} strokeWidth={2.4} /> : <span className="saving-dot" />}
            {saved ? 'Saved' : 'Saving'}
          </span>
        </div>
      </div>

      <div className="topbar-center">
        <div className="aspect-switch" role="group" aria-label="Canvas aspect ratio">
          {ASPECT_ORDER.map((item) => (
            <button
              key={item}
              type="button"
              className={`aspect-btn ${aspect === item ? 'is-active' : ''}`}
              onClick={() => onAspectChange(item)}
              aria-pressed={aspect === item}
              title={`${ASPECTS[item].width} × ${ASPECTS[item].height}`}
            >
              <RatioGlyph aspect={item} />
              <span>{item}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="topbar-right">
        <button type="button" className="btn btn-ghost topbar-action" onClick={onOpenProjects} aria-label="Projects" title="Project library">
          <FolderOpen size={16} strokeWidth={1.75} />
          <span className="action-label">Projects</span>
        </button>
        <button type="button" className="btn btn-ghost topbar-action" onClick={onOpenApi} aria-label="API reference" title="Scene API reference">
          <Braces size={16} strokeWidth={1.75} />
          <span className="action-label">API</span>
        </button>
        <button type="button" className="btn btn-ghost topbar-action" onClick={onOpenTemplates} aria-label="Templates" title="Template library">
          <LayoutGrid size={16} strokeWidth={1.75} />
          <span className="action-label">Templates</span>
        </button>
        <button type="button" className="btn btn-ghost topbar-action" onClick={onRemix} aria-label="Remix palette" title="Remix scene colors & seed">
          <Shuffle size={16} strokeWidth={1.75} />
          <span className="action-label">Remix</span>
        </button>
        <button type="button" className="btn btn-ghost topbar-action" onClick={onShare} aria-label="Share link" title="Copy shareable URL">
          <Share2 size={16} strokeWidth={1.75} />
          <span className="action-label">Share</span>
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={onOpenExport}
          disabled={exportBlocked}
          title={exportBlocked ? 'Fix the scene error before exporting' : 'Render this scene to a video file'}
        >
          <Download size={16} strokeWidth={1.75} />
          <span>Export video</span>
        </button>
      </div>
    </header>
  );
}
