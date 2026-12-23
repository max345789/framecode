import { useEffect, useMemo, useRef, useState } from 'react';
import { Command } from 'lucide-react';
import Modal from './Modal';

export interface CommandItem {
  id: string;
  label: string;
  hint?: string;
  shortcut?: string;
  run: () => void;
}

interface CommandPaletteProps {
  commands: CommandItem[];
  onClose: () => void;
}

export default function CommandPalette({ commands, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (cmd) => cmd.label.toLowerCase().includes(q) || (cmd.hint && cmd.hint.toLowerCase().includes(q)),
    );
  }, [commands, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const execute = (item: CommandItem | undefined) => {
    if (!item) return;
    onClose();
    item.run();
  };

  return (
    <Modal onClose={onClose} labelledBy="cmd-title" className="command-modal" showClose={false}>
      <h2 id="cmd-title" className="sr-only">
        Command palette
      </h2>
      <div className="cmd-input-row">
        <Command size={15} strokeWidth={1.75} />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Type a command…"
          aria-label="Command palette search"
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActiveIdx((i) => Math.max(0, i - 1));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              execute(filtered[activeIdx]);
            }
          }}
        />
        <kbd>Esc</kbd>
      </div>
      <div className="cmd-list" role="listbox">
        {filtered.map((cmd, idx) => (
          <button
            key={cmd.id}
            type="button"
            role="option"
            aria-selected={idx === activeIdx}
            className={`cmd-item ${idx === activeIdx ? 'is-active' : ''}`}
            onMouseEnter={() => setActiveIdx(idx)}
            onClick={() => execute(cmd)}
          >
            <span className="cmd-item-label">{cmd.label}</span>
            <span className="cmd-item-right">
              {cmd.hint && <span className="cmd-item-hint">{cmd.hint}</span>}
              {cmd.shortcut && <kbd>{cmd.shortcut}</kbd>}
            </span>
          </button>
        ))}
        {filtered.length === 0 && <div className="cmd-empty">No matching commands</div>}
      </div>
    </Modal>
  );
}
