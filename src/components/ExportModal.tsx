import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, Clapperboard, Download, FileArchive, Film, Globe2, Image as ImageIcon, Lock, RotateCcw, Sparkles, X } from 'lucide-react';
import Modal from './Modal';
import { compileScene, formatBytes, formatFileStem, normalizeExportRange, type AspectId } from '../engine/runtime';
import {
  defaultBitrate,
  exportDimensions,
  exportVideo,
  getExportCapabilities,
  PLATFORM_PRESETS,
  QUALITY_PRESETS,
  type ExportCapabilities,
  type ExportFormat,
  type ExportProgress,
  type ExportResult,
  type HardwareAccelerationPreference,
  type PlatformPreset,
  type QualityPreset,
} from '../engine/export';

interface ExportModalProps {
  code: string;
  title: string;
  aspect: AspectId;
  onAspectChange: (aspect: AspectId) => void;
  duration: number;
  inPoint: number;
  outPoint: number;
  projectFps: number;
  onClose: () => void;
}

type ExportStatus = 'idle' | 'rendering' | 'done' | 'error';

function formatEta(seconds: number): string {
  if (!Number.isFinite(seconds)) return '—';
  if (seconds < 1) return '<1s';
  if (seconds < 60) return `~${Math.ceil(seconds)}s`;
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return `~${mins}m ${String(secs).padStart(2, '0')}s`;
}

function formatElapsed(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

const FORMAT_META: Record<ExportFormat, { label: string; codec: string; blurb: string; badge?: string }> = {
  mp4: {
    label: 'MP4',
    codec: 'H.264',
    blurb: 'Plays everywhere — editors, browsers and social platforms.',
    badge: 'Recommended',
  },
  webm: {
    label: 'WebM',
    codec: 'VP9',
    blurb: 'Open format, efficient compression, perfect for the web.',
  },
  gif: {
    label: 'GIF',
    codec: 'GIF89a',
    blurb: 'Looping animated GIF (up to 24 fps) for docs and chats.',
  },
  'png-zip': {
    label: 'PNG Sequence',
    codec: 'ZIP',
    blurb: 'Lossless frame-by-frame PNGs packaged in a ZIP archive.',
  },
};

export default function ExportModal({ code, title, aspect, onAspectChange, duration, inPoint, outPoint, projectFps, onClose }: ExportModalProps) {
  const [format, setFormat] = useState<ExportFormat>('mp4');
  const [fps, setFps] = useState(projectFps);
  const [scale, setScale] = useState(1);
  const [quality, setQuality] = useState<QualityPreset>('standard');
  const [hwAccel, setHwAccel] = useState<HardwareAccelerationPreference>('no-preference');
  const [caps, setCaps] = useState<ExportCapabilities | null>(null);
  const [status, setStatus] = useState<ExportStatus>('idle');
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [result, setResult] = useState<ExportResult | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(0);
  const startedAtRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const dims = useMemo(() => exportDimensions(aspect, scale), [aspect, scale]);
  const range = useMemo(() => normalizeExportRange(inPoint, outPoint, duration), [inPoint, outPoint, duration]);
  const canStreamToDisk = typeof window !== 'undefined' && 'showSaveFilePicker' in window;
  const [streamToDisk, setStreamToDisk] = useState(() => range.rangeDuration > 60 && canStreamToDisk);
  const isTrimmed = range.startTime > 0.01 || range.endTime < duration - 0.01;
  const totalFrames = Math.max(1, Math.round(range.rangeDuration * fps));
  const targetBitrate = useMemo(() => defaultBitrate(dims.width, dims.height, fps, quality), [dims.width, dims.height, fps, quality]);

  const applyPlatformPreset = (preset: PlatformPreset) => {
    onAspectChange(preset.aspect);
    setScale(preset.scale);
    setFps(preset.fps);
    setQuality(preset.quality);
  };

  // Probe encoder support whenever output dimensions, frame rate, quality, or hw preference change.
  useEffect(() => {
    let cancelled = false;
    setCaps(null);
    getExportCapabilities(dims.width, dims.height, fps, quality, hwAccel)
      .then((next) => {
        if (cancelled) return;
        setCaps(next);
        setFormat((previous) => {
          if (next[previous].supported) return previous;
          if (next.mp4.supported) return 'mp4';
          if (next.webm.supported) return 'webm';
          return previous;
        });
      })
      .catch(() => {
        if (!cancelled) {
          setCaps({
            mp4: { supported: false, engine: 'none' },
            webm: { supported: false, engine: 'none' },
            gif: { supported: true, engine: 'canvas' },
            'png-zip': { supported: true, engine: 'canvas' },
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [dims.width, dims.height, fps, quality, hwAccel]);

  // Revoke the object URL when it changes or the dialog closes.
  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const rendering = status === 'rendering';
  const activeCap = caps?.[format] ?? null;
  const anySupported = caps ? caps.mp4.supported || caps.webm.supported : false;
  const engine = activeCap?.engine ?? (caps ? 'none' : 'webcodecs');

  const handleRequestClose = () => {
    if (rendering) return;
    onClose();
  };

  const handleRender = async () => {
    if (rendering || !caps || !caps[format].supported) return;

    let writableStream: FileSystemWritableFileStream | undefined;
    if (streamToDisk && canStreamToDisk && (format === 'mp4' || format === 'webm')) {
      try {
        const stem = formatFileStem(title);
        const picker = window as unknown as {
          showSaveFilePicker: (opts: unknown) => Promise<FileSystemFileHandle>;
        };
        const handle = await picker.showSaveFilePicker({
          suggestedName: `${stem}-${dims.width}x${dims.height}.${format}`,
          types: [
            {
              description: format === 'mp4' ? 'MP4 Video' : 'WebM Video',
              accept: { [format === 'mp4' ? 'video/mp4' : 'video/webm']: [`.${format}`] },
            },
          ],
        });
        writableStream = await handle.createWritable();
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }

    setStatus('rendering');
    setErrorMessage('');
    setResult(null);
    setVideoUrl(null);
    setProgress({ frame: 0, totalFrames, phase: 'encoding' });
    const controller = new AbortController();
    abortRef.current = controller;
    startedAtRef.current = performance.now();
    setNowTick(startedAtRef.current);

    try {
      const runner = compileScene(code);
      const output = await exportVideo({
        runner,
        code,
        title,
        aspect,
        width: dims.width,
        height: dims.height,
        fps,
        duration,
        inPoint: range.startTime,
        outPoint: range.endTime,
        format,
        quality,
        hardwareAcceleration: hwAccel,
        writableStream,
        signal: controller.signal,
        onProgress: (next) => {
          setProgress(next);
          setNowTick(performance.now());
        },
      });
      setResult(output);
      if (!output.streamedToDisk) {
        setVideoUrl(URL.createObjectURL(output.blob));
      }
      setStatus('done');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setStatus('idle');
        setProgress(null);
      } else {
        setErrorMessage(error instanceof Error ? error.message : 'Something went wrong while rendering.');
        setStatus('error');
      }
    } finally {
      abortRef.current = null;
    }
  };

  const cancelRender = () => {
    abortRef.current?.abort();
  };

  const elapsedMs = startedAtRef.current > 0 ? Math.max(0, nowTick - startedAtRef.current) : 0;
  const progressFrame = progress?.frame ?? 0;
  const progressTotal = progress?.totalFrames ?? totalFrames;
  const ratio = progressTotal > 0 ? Math.min(1, progressFrame / progressTotal) : 0;
  const percent = status === 'done' ? 100 : Math.round(ratio * 100);
  const finalizing = progress?.phase === 'finalizing';
  const eta =
    progressFrame > 1 && !finalizing && elapsedMs > 0
      ? (elapsedMs / progressFrame) * (progressTotal - progressFrame) / 1000
      : Number.NaN;

  return (
    <Modal
      onClose={handleRequestClose}
      labelledBy="export-title"
      className="export-modal"
      showClose={!rendering}
      closeOnBackdrop={!rendering}
    >
      {status === 'idle' && (
        <>
          <header className="modal-head export-head">
            <div className="modal-eyebrow">
              <Clapperboard size={13} strokeWidth={2.2} />
              Render
            </div>
            <h2 id="export-title">Export video</h2>
            <p>Frames are drawn from your code at full resolution and encoded right here in your browser.</p>
          </header>

          <div className="export-body">
            <section className="export-section">
              <div className="export-label-row">
                <span className="export-label">
                  <Sparkles size={12} strokeWidth={2.2} style={{ marginRight: 5, verticalAlign: '-1px' }} />
                  Platform presets
                </span>
                <span className="export-hint">One click sets aspect, scale, FPS & quality.</span>
              </div>
              <div className="preset-chips" role="group" aria-label="Platform presets">
                {PLATFORM_PRESETS.map((preset) => {
                  const active =
                    aspect === preset.aspect &&
                    Math.abs(scale - preset.scale) < 0.001 &&
                    fps === preset.fps &&
                    quality === preset.quality;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`preset-chip ${active ? 'is-active' : ''}`}
                      onClick={() => applyPlatformPreset(preset)}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="export-section">
              <div className="export-label-row">
                <span className="export-label">Format</span>
                <span className="export-hint">Pick what fits where the video is going.</span>
              </div>
              <div className="format-grid format-grid-2" role="radiogroup" aria-label="Video format">
                {(['mp4', 'webm', 'gif', 'png-zip'] as ExportFormat[]).map((item) => {
                  const meta = FORMAT_META[item];
                  const supported = caps ? caps[item].supported : true;
                  const selected = format === item;
                  const icon =
                    item === 'mp4' ? (
                      <Film size={18} strokeWidth={1.75} />
                    ) : item === 'webm' ? (
                      <Globe2 size={18} strokeWidth={1.75} />
                    ) : item === 'gif' ? (
                      <ImageIcon size={18} strokeWidth={1.75} />
                    ) : (
                      <FileArchive size={18} strokeWidth={1.75} />
                    );
                  return (
                    <button
                      key={item}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={!supported}
                      className={`option-card format-card ${selected ? 'is-selected' : ''} ${!supported ? 'is-disabled' : ''}`}
                      onClick={() => setFormat(item)}
                    >
                      <span className="option-radio" aria-hidden="true" />
                      <span className="option-icon">{icon}</span>
                      <span className="option-copy">
                        <span className="option-title-row">
                          <span className="option-title">{meta.label}</span>
                          <span className="option-codec">{meta.codec}</span>
                          {meta.badge && supported && <span className="option-badge">{meta.badge}</span>}
                        </span>
                        <span className="option-blurb">{supported ? meta.blurb : 'Not available in this browser.'}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="export-section">
              <div className="export-label-row">
                <span className="export-label">Resolution</span>
                <span className="export-hint">Same aspect ratio as your canvas ({aspect}).</span>
              </div>
              <div className="res-grid res-grid-3" role="radiogroup" aria-label="Resolution">
                {[
                  { scale: 2, label: '2× (4K / Ultra)', blurb: 'Crispest master export' },
                  { scale: 1, label: '1× (Full)', blurb: 'Standard publishing size' },
                  { scale: 2 / 3, label: '0.67× (Compact)', blurb: 'Faster render, lighter file' },
                ].map((opt) => {
                  const optionDims = exportDimensions(aspect, opt.scale);
                  const selected = Math.abs(scale - opt.scale) < 0.001;
                  return (
                    <button
                      key={opt.scale}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`option-card res-card ${selected ? 'is-selected' : ''}`}
                      onClick={() => setScale(opt.scale)}
                    >
                      <span className="option-radio" aria-hidden="true" />
                      <span className="option-copy">
                        <span className="option-title">{optionDims.width} × {optionDims.height}</span>
                        <span className="option-blurb">{opt.label}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="export-section export-split-row">
              <div>
                <div className="export-label-row">
                  <span className="export-label">Quality</span>
                  <span className="export-hint">{(targetBitrate / 1_000_000).toFixed(1)} Mbps</span>
                </div>
                <div className="segmented export-segmented" role="radiogroup" aria-label="Export quality">
                  {(['draft', 'standard', 'high'] as QualityPreset[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      role="radio"
                      aria-checked={quality === q}
                      className={quality === q ? 'is-active' : ''}
                      onClick={() => setQuality(q)}
                      title={QUALITY_PRESETS[q].blurb}
                    >
                      {QUALITY_PRESETS[q].label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="export-label-row">
                  <span className="export-label">Frame rate</span>
                  <span className="export-hint">{fps === 60 ? 'Smooth 60 fps' : 'Standard 30 fps'}</span>
                </div>
                <div className="segmented export-segmented" role="radiogroup" aria-label="Export frame rate">
                  {[30, 60].map((value) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={fps === value}
                      className={fps === value ? 'is-active' : ''}
                      onClick={() => setFps(value)}
                    >
                      {value} fps
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <section className="export-section">
              <div className="export-label-row">
                <span className="export-label">Encoder acceleration</span>
                <span className="export-hint">WebCodecs hardware preference.</span>
              </div>
              <div className="segmented export-segmented" role="radiogroup" aria-label="Hardware acceleration">
                {(
                  [
                    { id: 'no-preference', label: 'Auto' },
                    { id: 'prefer-hardware', label: 'Hardware' },
                    { id: 'prefer-software', label: 'Software' },
                  ] as { id: HardwareAccelerationPreference; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={hwAccel === opt.id}
                    className={hwAccel === opt.id ? 'is-active' : ''}
                    onClick={() => setHwAccel(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </section>

            {canStreamToDisk && (format === 'mp4' || format === 'webm') && (
              <section className="export-section">
                <div className="export-label-row">
                  <span className="export-label">Disk streaming</span>
                  <span className="export-hint">Recommended for long 1080p60 movies (&gt;1 min) to avoid RAM limits.</span>
                </div>
                <div className="segmented export-segmented" role="radiogroup" aria-label="Stream to disk">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={!streamToDisk}
                    className={!streamToDisk ? 'is-active' : ''}
                    onClick={() => setStreamToDisk(false)}
                  >
                    In-memory (preview &amp; download)
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={streamToDisk}
                    className={streamToDisk ? 'is-active' : ''}
                    onClick={() => setStreamToDisk(true)}
                  >
                    Stream to disk
                  </button>
                </div>
              </section>
            )}

            {caps && !anySupported && (
              <div className="export-alert is-error">
                <AlertTriangle size={16} strokeWidth={2} />
                <div>
                  <strong>Video encoding isn&apos;t available in this browser.</strong>
                  <span>Open Framecode in the latest Chrome or Edge on desktop to render MP4 or WebM files.</span>
                </div>
              </div>
            )}

            {caps && anySupported && engine === 'mediarecorder' && (
              <div className="export-alert is-warn">
                <AlertTriangle size={16} strokeWidth={2} />
                <div>
                  <strong>Real-time recording will be used for this setup.</strong>
                  <span>Frame-by-frame WebCodecs isn&apos;t available at these settings, so MediaRecorder captures the scene in real time.</span>
                </div>
              </div>
            )}
          </div>

          <footer className="export-footer">
            <div className="export-summary">
              <div className="summary-cell">
                <span className="summary-label">{isTrimmed ? 'Export range' : 'Duration'}</span>
                <span className="summary-value">
                  {isTrimmed
                    ? `${range.startTime.toFixed(1)}s – ${range.endTime.toFixed(1)}s (${range.rangeDuration.toFixed(1)}s)`
                    : `${duration.toFixed(1)}s`}
                </span>
              </div>
              <div className="summary-cell">
                <span className="summary-label">Frames</span>
                <span className="summary-value">{totalFrames}</span>
              </div>
              <div className="summary-cell">
                <span className="summary-label">Output</span>
                <span className="summary-value">{dims.width} × {dims.height}</span>
              </div>
              <div className="summary-cell">
                <span className="summary-label">Encoder</span>
                <span className="summary-value summary-engine">
                  {caps === null ? 'Checking…' : engine === 'webcodecs' ? 'WebCodecs' : engine === 'mediarecorder' ? 'MediaRecorder' : 'Unavailable'}
                </span>
              </div>
            </div>
            <div className="export-actions">
              <span className="export-local">
                <Lock size={12} strokeWidth={2.2} /> Local render · nothing uploaded
              </span>
              <button
                type="button"
                className="btn btn-primary btn-render"
                onClick={handleRender}
                disabled={!caps || !activeCap?.supported}
              >
                <Clapperboard size={16} strokeWidth={2.1} />
                Render {totalFrames} frames
              </button>
            </div>
          </footer>
        </>
      )}

      {status === 'rendering' && (
        <div className="export-progress-view">
          <div className="render-anim" aria-hidden="true">
            <span className="render-ring" />
            <Clapperboard size={22} strokeWidth={1.9} />
          </div>
          <div className="modal-eyebrow center">{finalizing ? 'Finishing up' : 'Rendering locally'}</div>
          <h2 id="export-title" className="render-title">
            {finalizing ? 'Packaging your video…' : 'Drawing every frame…'}
          </h2>
          <p className="render-sub">
            {title.trim() || 'Untitled scene'} · {dims.width} × {dims.height} · {fps} fps · {format.toUpperCase()}
          </p>

          <div className="render-percent" aria-live="polite">
            {percent}
            <span>%</span>
          </div>
          <div className="render-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
            <div className="render-bar-fill" style={{ width: `${finalizing ? 100 : Math.max(2, ratio * 100)}%` }} />
          </div>
          <div className="render-stats">
            <div>
              <span>Frames</span>
              <strong>{Math.min(progressFrame, progressTotal)} / {progressTotal}</strong>
            </div>
            <div>
              <span>Elapsed</span>
              <strong>{formatElapsed(elapsedMs)}</strong>
            </div>
            <div>
              <span>Remaining</span>
              <strong>{finalizing ? 'almost…' : formatEta(eta)}</strong>
            </div>
          </div>
          <p className="render-note">Keep this tab in front — drawing and encoding both happen on this device.</p>
          <button type="button" className="btn btn-secondary" onClick={cancelRender}>
            <X size={15} strokeWidth={2.2} />
            Cancel render
          </button>
        </div>
      )}

      {status === 'error' && (
        <div className="export-message-view">
          <div className="message-icon is-error">
            <AlertTriangle size={24} strokeWidth={2} />
          </div>
          <h2 id="export-title">Render didn&apos;t finish</h2>
          <p className="message-text">{errorMessage || 'The encoder stopped unexpectedly.'}</p>
          <p className="message-hint">
            Try a different format or a lower resolution. If you&apos;re on a remote desktop or virtual machine, hardware
            video encoding may be unavailable.
          </p>
          <div className="message-actions">
            <button type="button" className="btn btn-primary" onClick={() => setStatus('idle')}>
              Back to settings
            </button>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      )}

      {status === 'done' && result && (videoUrl || result.streamedToDisk) && (
        <div className="export-done-view">
          <div className="done-header">
            <div className="message-icon is-success">
              <Check size={22} strokeWidth={2.6} />
            </div>
            <div>
              <div className="modal-eyebrow">Export complete</div>
              <h2 id="export-title">{result.streamedToDisk ? 'Saved directly to disk' : 'Your video is ready'}</h2>
              <p>
                {result.frames} frames rendered in {formatElapsed(result.elapsedMs)} —{' '}
                {result.engine === 'webcodecs' ? 'frame-by-frame with WebCodecs' : 'captured in real time'}.
              </p>
            </div>
          </div>

          {result.streamedToDisk || !videoUrl ? null : result.format === 'gif' ? (
            <div className="result-preview">
              <img src={videoUrl} alt="Exported GIF preview" style={{ maxWidth: '100%', maxHeight: 300, borderRadius: 8 }} />
            </div>
          ) : result.format === 'png-zip' ? null : (
            <div className="result-preview">
              <video src={videoUrl} controls autoPlay loop muted playsInline />
            </div>
          )}

          <div className="result-meta">
            <div className="summary-cell">
              <span className="summary-label">File</span>
              <span className="summary-value result-filename" title={result.filename}>{result.filename}</span>
            </div>
            <div className="summary-cell">
              <span className="summary-label">Size</span>
              <span className="summary-value">{formatBytes(result.size)}</span>
            </div>
            <div className="summary-cell">
              <span className="summary-label">Format</span>
              <span className="summary-value">{FORMAT_META[result.format].label} · {FORMAT_META[result.format].codec}</span>
            </div>
            <div className="summary-cell">
              <span className="summary-label">Frame rate</span>
              <span className="summary-value">{result.fps} fps</span>
            </div>
          </div>

          <div className="done-actions">
            {!result.streamedToDisk && videoUrl && (
              <a className="btn btn-primary btn-download" href={videoUrl} download={result.filename}>
                <Download size={16} strokeWidth={2.3} />
                Download video
              </a>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setStatus('idle');
                setResult(null);
                setVideoUrl(null);
                setProgress(null);
              }}
            >
              <RotateCcw size={15} strokeWidth={2.1} />
              Render again
            </button>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Close
            </button>
          </div>
          <p className="done-footnote">The file is saved to your browser&apos;s downloads when you click download.</p>
        </div>
      )}
    </Modal>
  );
}
