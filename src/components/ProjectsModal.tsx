import { useRef, useState } from 'react';
import { Copy, Download, FolderOpen, Plus, Trash2, Upload } from 'lucide-react';
import Modal from './Modal';
import type { ProjectRecord } from '../engine/storage';

interface ProjectsModalProps {
  projects: ProjectRecord[];
  activeId: string;
  onSelect: (project: ProjectRecord) => void;
  onCreate: () => void;
  onDuplicate: (project: ProjectRecord) => void;
  onDelete: (id: string) => void;
  onExportJson: (project: ProjectRecord) => void;
  onImportJson: (file: File) => void;
  onClose: () => void;
}

function formatUpdated(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(ts).toLocaleDateString();
}

export default function ProjectsModal({
  projects,
  activeId,
  onSelect,
  onCreate,
  onDuplicate,
  onDelete,
  onExportJson,
  onImportJson,
  onClose,
}: ProjectsModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  return (
    <Modal onClose={onClose} labelledBy="projects-title" className="projects-modal">
      <header className="modal-head">
        <div className="modal-eyebrow">
          <FolderOpen size={13} strokeWidth={1.75} />
          Project library
        </div>
        <h2 id="projects-title">Your scenes</h2>
        <p>Stored locally in IndexedDB. Import or export `.framecode.json` files to back up or move between devices.</p>
      </header>

      <div className="projects-toolbar">
        <button type="button" className="btn btn-primary" onClick={onCreate}>
          <Plus size={15} strokeWidth={1.75} />
          New project
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => fileInputRef.current?.click()}>
          <Upload size={15} strokeWidth={1.75} />
          Import .framecode.json
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.framecode.json,application/json"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onImportJson(file);
            e.target.value = '';
          }}
        />
      </div>

      <div className="projects-list">
        {projects.map((proj) => {
          const isActive = proj.id === activeId;
          const confirming = confirmDeleteId === proj.id;
          return (
            <div key={proj.id} className={`project-row ${isActive ? 'is-active' : ''}`}>
              <button type="button" className="project-row-main" onClick={() => onSelect(proj)}>
                <div className="project-thumb">
                  {proj.thumbnail ? <img src={proj.thumbnail} alt="" /> : <span>{proj.aspect}</span>}
                </div>
                <div className="project-row-info">
                  <div className="project-row-title">
                    <span>{proj.title}</span>
                    {isActive && <span className="project-active-tag">Open</span>}
                  </div>
                  <div className="project-row-meta">
                    {proj.aspect} · {proj.duration}s · {proj.fps} fps · {formatUpdated(proj.updatedAt)}
                  </div>
                </div>
              </button>

              <div className="project-row-actions">
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onDuplicate(proj)}
                  title="Duplicate project"
                  aria-label={`Duplicate ${proj.title}`}
                >
                  <Copy size={15} strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onExportJson(proj)}
                  title="Export .framecode.json"
                  aria-label={`Export ${proj.title} as JSON`}
                >
                  <Download size={15} strokeWidth={1.75} />
                </button>
                {projects.length > 1 && (
                  <button
                    type="button"
                    className={`icon-btn ${confirming ? 'is-danger' : ''}`}
                    onClick={() => {
                      if (confirming) {
                        onDelete(proj.id);
                        setConfirmDeleteId(null);
                      } else {
                        setConfirmDeleteId(proj.id);
                      }
                    }}
                    onBlur={() => setConfirmDeleteId(null)}
                    title={confirming ? 'Click again to delete' : 'Delete project'}
                    aria-label={`Delete ${proj.title}`}
                  >
                    <Trash2 size={15} strokeWidth={1.75} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
