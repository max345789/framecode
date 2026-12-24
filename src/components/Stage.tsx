import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { Activity, Camera, Minus, Pause, Play, Plus, Repeat2, RotateCcw } from 'lucide-react';
import { ASPECTS, clamp, formatTime, MAX_DURATION, snapTimeToFrame, type AspectId } from '../engine/runtime';

export type PreviewScale = 'auto' | 'half' | 'full';

export interface PerfStats {
  drawMs: number;
  measuredFps: number;
}

interface StageProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  aspect: AspectId;
  time: number;
  duration: number;
  inPoint: number;
  outPoint: number;
  fps: number;
  playing: boolean;
  loop: boolean;
  errorActive: boolean;
  embed?: boolean;
  previewScale: PreviewScale;
  perfStats: PerfStats;
  onPreviewScaleChange: (scale: PreviewScale) => void;
  onInOutChange: (inPoint: number, outPoint: number) => void;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onScrubStart: () => void;
  onStepFrame: (delta: number) => void;
  onJumpStart: () => void;
  onToggleLoop: () => void;
  onFpsChange: (fps: number) => void;
  onDurationChange: (duration: number) => void;
  onDownloadPng: () => void;
}

function DurationField({ duration, onChange }: { duration: number; onChange: (value: number) => void }) {
  const [draft, setDraft] = useState(String(duration));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(String(duration));
  }, [duration, focused]);

  const commit = (raw: string) => {
    const parsed = Number.parseFloat(raw.replace(',', '.'));
    if (Number.isFinite(parsed)) {
      const next = Math.round(clamp(parsed, 1, MAX_DURATION) * 10) / 10;
      onChange(next);
      setDraft(String(next));
    } else {
      setDraft(String(duration));
    }
  };

  const nudge = (delta: number) => {
    const base = Number.isFinite(Number.parseFloat(draft)) ? Number.parseFloat(draft) : duration;
    const next = Math.round(clamp(base + delta, 1, MAX_DURATION) * 10) / 10;
    onChange(next);
    setDraft(String(next));
  };

  return (
    <div className="field-group">
      <span className="field-label">Duration</span>
      <div className="stepper">
        <button type="button" className="stepper-btn" onClick={() => nudge(-0.5)} aria-label="Decrease duration">
          <Minus size={12} strokeWidth={2.4} />
        </button>
        <input
          className="stepper-input"
          value={draft}
          inputMode="decimal"
          aria-label="Scene duration in seconds"
          onFocus={(event) => {
            setFocused(true);
            event.currentTarget.select();
          }}
          onChange={(event) => setDraft(event.target.value.replace(/[^\d.,]/g, ''))}
          onBlur={(event) => {
            setFocused(false);
            commit(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              commit((event.target as HTMLInputElement).value);
              (event.target as HTMLInputElement).blur();
            }
            if (event.key === 'ArrowUp') {
              event.preventDefault();
              nudge(0.5);
            }
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              nudge(-0.5);
            }
          }}
        />
        <span className="stepper-unit">s</span>
        <button type="button" className="stepper-btn" onClick={() => nudge(0.5)} aria-label="Increase duration">
          <Plus size={12} strokeWidth={2.4} />
        </button>
      </div>
    </div>
  );
}

export default function Stage({
  canvasRef,
  aspect,
  time,
  duration,
  inPoint,
  outPoint,
  fps,
  playing,
  loop,
  errorActive,
  embed = false,
  previewScale,
  perfStats,
  onPreviewScaleChange,
  onInOutChange,
  onTogglePlay,
  onSeek,
  onScrubStart,
  onStepFrame,
  onJumpStart,
  onToggleLoop,
  onFpsChange,
  onDurationChange,
  onDownloadPng,
}: StageProps) {
  const info = ASPECTS[aspect];
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ width: 720, height: 405 });
  const [dragging, setDragging] = useState(false);
  const draggingRef = useRef(false);

  // Fit the 16:9 (or square / portrait) canvas inside the viewport.
  useEffect(() => {
    const host = viewportRef.current;
    if (!host) return;
    const measure = () => {
      const rect = host.getBoundingClientRect();
      const availW = Math.max(80, rect.width - 56);
      const availH = Math.max(80, rect.height - 48);
      const ratio = info.width / info.height;
      let width = availW;
      let height = width / ratio;
      if (height > availH) {
        height = availH;
        width = height * ratio;
      }
      const nextWidth = Math.round(width);
      const nextHeight = Math.round(height);
      setFit((previous) =>
        previous.width === nextWidth && previous.height === nextHeight ? previous : { width: nextWidth, height: nextHeight },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    return () => observer.disconnect();
  }, [aspect, info.width, info.height]);

  const progress = duration > 0 ? clamp(time / duration, 0, 1) : 0;
  const totalFrames = Math.max(1, Math.round(duration * fps));
  const currentFrame = Math.min(totalFrames, Math.round(time * fps));
  const tickStep = duration <= 10 ? 1 : duration <= 60 ? 5 : duration <= 180 ? 15 : 60;
  const ticks: number[] = [];
  for (let s = 0; s <= duration + 0.0001; s += tickStep) ticks.push(Math.round(s * 100) / 100);
  if (ticks[ticks.length - 1] < duration - 0.01) ticks.push(duration);

  const seekFromX = (clientX: number) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
    onSeek(snapTimeToFrame(ratio * duration, fps, duration));
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    draggingRef.current = true;
    setDragging(true);
    onScrubStart();
    seekFromX(event.clientX);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    seekFromX(event.clientX);
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragging(false);
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // pointer capture may already be released
    }
  };

  const handleTrackKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      event.stopPropagation();
      onScrubStart();
      onSeek(snapTimeToFrame(time + (event.key === 'ArrowRight' ? 1 : -1) / fps, fps, duration));
    } else if (event.key === 'Home') {
      event.preventDefault();
      onScrubStart();
      onSeek(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      onScrubStart();
      onSeek(snapTimeToFrame(duration, fps, duration));
    }
  };

  const scaleBadge = previewScale === 'half' ? '0.5×' : previewScale === 'full' ? '1×' : 'Auto';
  const isTrimmed = inPoint > 0.01 || outPoint < duration - 0.01;
  const inPct = duration > 0 ? clamp(inPoint / duration, 0, 1) * 100 : 0;
  const outPct = duration > 0 ? clamp(outPoint / duration, 0, 1) * 100 : 100;

  return (
    <section className="stage-card" aria-label="Preview and timeline">
      {!embed && (
        <header className="stage-top">
          <div className="stage-top-left">
            <span className={`preview-dot ${playing ? 'is-playing' : ''} ${errorActive ? 'is-error' : ''}`} />
            <span className="stage-title">{errorActive ? 'Last good scene' : 'Preview'}</span>
            <span className="stage-file">scene.js</span>
          </div>
          <div className="stage-top-right">
            <span className="meta-chip perf-chip" title="Frame draw time & live playback FPS">
              <Activity size={13} strokeWidth={1.75} />
              <span>
                {perfStats.drawMs.toFixed(1)} ms{playing && perfStats.measuredFps > 0 ? ` · ${Math.min(120, Math.round(perfStats.measuredFps))} fps` : ''}
              </span>
            </span>
            <div className="segmented scale-segmented" role="group" aria-label="Preview render scale" title={`Preview render scale (${scaleBadge})`}>
              {(['auto', 'half', 'full'] as PreviewScale[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={previewScale === mode ? 'is-active' : ''}
                  onClick={() => onPreviewScaleChange(mode)}
                  aria-pressed={previewScale === mode}
                >
                  {mode === 'auto' ? 'Auto' : mode === 'half' ? '½×' : 'Full'}
                </button>
              ))}
            </div>
            <span className="meta-chip hide-narrow">
              {info.width} × {info.height}
            </span>
            <button type="button" className="icon-pill" onClick={onDownloadPng} title="Download current frame as PNG">
              <Camera size={14} strokeWidth={1.75} />
              <span>PNG</span>
            </button>
          </div>
        </header>
      )}

      <div className="stage-viewport" ref={viewportRef}>
        <div className="viewport-glow" aria-hidden="true" />
        <div
          className={`canvas-frame ${playing ? 'is-playing' : ''} ${dragging ? 'is-dragging' : ''}`}
          style={{ width: fit.width, height: fit.height }}
        >
          <canvas
            ref={canvasRef}
            className="preview-canvas"
            onClick={onTogglePlay}
            aria-label="Scene preview. Click to play or pause."
          />
          <div className="canvas-hint" aria-hidden="true">
            <span className="canvas-hint-icon">
              <Play size={13} fill="currentColor" strokeWidth={0} />
            </span>
            Click canvas to play
          </div>
        </div>
      </div>

      <div className="transport">
        <div
          className={`scrub ${dragging ? 'is-dragging' : ''}`}
          ref={trackRef}
          role="slider"
          tabIndex={0}
          aria-label="Timeline scrubber"
          aria-valuemin={0}
          aria-valuemax={duration}
          aria-valuenow={Number(time.toFixed(2))}
          aria-valuetext={`${formatTime(time)} of ${formatTime(duration)}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={handleTrackKeyDown}
        >
          <div className="scrub-rail" />
          {isTrimmed && (
            <div className="scrub-range" style={{ left: `${inPct}%`, width: `${Math.max(0, outPct - inPct)}%` }} />
          )}
          <div className="scrub-fill" style={{ width: `${progress * 100}%` }} />
          {ticks.map((sec) => (
            <span key={sec} className="scrub-tick" style={{ left: `${(sec / duration) * 100}%` }} />
          ))}
          <span className="scrub-handle" style={{ left: `${progress * 100}%` }}>
            <i />
          </span>
        </div>

        <div className="transport-row">
          <div className="transport-left">
            <button type="button" className="icon-btn" onClick={onJumpStart} title="Back to start" aria-label="Back to start">
              <RotateCcw size={15} strokeWidth={2.1} />
            </button>
            <button type="button" className="play-btn" onClick={onTogglePlay} aria-label={playing ? 'Pause' : 'Play'} title={playing ? 'Pause (Space)' : 'Play (Space)'}>
              {playing ? <Pause size={16} fill="currentColor" strokeWidth={0} /> : <Play size={16} fill="currentColor" strokeWidth={0} style={{ marginLeft: 2 }} />}
            </button>
            <button
              type="button"
              className={`icon-btn loop-btn ${loop ? 'is-active' : ''}`}
              onClick={onToggleLoop}
              title={loop ? 'Looping on' : 'Looping off'}
              aria-label="Toggle loop"
              aria-pressed={loop}
            >
              <Repeat2 size={15} strokeWidth={2.1} />
            </button>
            <div className="timecode" aria-live="off">
              <span className="tc-now">{formatTime(time)}</span>
              <span className="tc-sep">/</span>
              <span className="tc-total">{formatTime(duration)}</span>
            </div>
            <div className="frame-readout">
              <span className="frame-dot" />
              F {String(currentFrame).padStart(3, '0')} / {String(totalFrames).padStart(3, '0')}
            </div>
          </div>

          {!embed && (
            <div className="transport-right">
              <div className="field-group range-group">
                <span className="field-label">Range</span>
                <div className="segmented" role="group" aria-label="Export range in and out points">
                  <button
                    type="button"
                    onClick={() => onInOutChange(time, Math.max(time + 0.1, outPoint))}
                    title="Set export In point to current time"
                  >
                    In {inPoint.toFixed(1)}s
                  </button>
                  <button
                    type="button"
                    onClick={() => onInOutChange(Math.min(inPoint, time - 0.1), time)}
                    title="Set export Out point to current time"
                  >
                    Out {outPoint.toFixed(1)}s
                  </button>
                  {isTrimmed && (
                    <button type="button" onClick={() => onInOutChange(0, duration)} title="Reset export range">
                      Reset
                    </button>
                  )}
                </div>
              </div>
              <span className="transport-divider" aria-hidden="true" />
              <div className="field-group">
                <span className="field-label">FPS</span>
                <div className="segmented" role="group" aria-label="Frame rate">
                  {[30, 60].map((value) => (
                    <button
                      key={value}
                      type="button"
                      className={fps === value ? 'is-active' : ''}
                      onClick={() => onFpsChange(value)}
                      aria-pressed={fps === value}
                    >
                      {value}
                    </button>
                  ))}
                </div>
              </div>
              <span className="transport-divider" aria-hidden="true" />
              <DurationField duration={duration} onChange={onDurationChange} />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
