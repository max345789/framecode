import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, ArrowUpRight, CheckCircle2, FileCode2, Play } from 'lucide-react';
import TopBar from './components/TopBar';
import CodeEditor, { type CodeEditorHandle } from './components/CodeEditor';
import Stage, { type PerfStats, type PreviewScale } from './components/Stage';
import type { CommandItem } from './components/CommandPalette';
import { DEFAULT_TEMPLATE, type SceneTemplate } from './data/templates';
import { compileSoundtrack, renderSoundtrackBuffer } from './engine/audio';
import { ensureSceneFontsLoaded } from './engine/fonts';
import { remixSceneCode } from './engine/remix';

const TemplatesModal = lazy(() => import('./components/TemplatesModal'));
const ApiModal = lazy(() => import('./components/ApiModal'));
const ExportModal = lazy(() => import('./components/ExportModal'));
const ProjectsModal = lazy(() => import('./components/ProjectsModal'));
const CommandPalette = lazy(() => import('./components/CommandPalette'));
import {
  buildShareUrl,
  createNewProject,
  decodeSharePayload,
  deleteProject,
  initProjectLibrary,
  parseProjectFile,
  saveProject,
  serializeProjectFile,
  setActiveProjectId,
  type ProjectRecord,
} from './engine/storage';
import {
  ASPECTS,
  clamp,
  compileSceneWithWarnings,
  drawScene,
  formatFileStem,
  MAX_DURATION,
  SceneError,
  snapTimeToFrame,
  type AspectId,
  type SceneRunner,
  type SceneWarning,
} from './engine/runtime';

interface ProjectState {
  title: string;
  code: string;
  duration: number;
  fps: number;
  aspect: AspectId;
}

interface UiError {
  phase: 'compile' | 'runtime';
  message: string;
  line?: number;
  column?: number;
}

type ModalKind = 'projects' | 'templates' | 'api' | 'export' | 'command' | null;

const STORAGE_KEY = 'framecode.project.v1';
const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);
const MOD_KEY = IS_MAC ? '⌘↵' : 'Ctrl↵';

function isEmbedMode(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('embed') === '1';
}

function defaultProject(): ProjectState {
  return {
    title: DEFAULT_TEMPLATE.name,
    code: DEFAULT_TEMPLATE.code,
    duration: DEFAULT_TEMPLATE.duration,
    fps: DEFAULT_TEMPLATE.fps,
    aspect: '16:9',
  };
}

function loadProject(): ProjectState {
  const fallback = defaultProject();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const saved = JSON.parse(raw) as Partial<ProjectState>;
    const aspect: AspectId =
      saved.aspect === '1:1' || saved.aspect === '9:16' || saved.aspect === '4:5' || saved.aspect === '16:9'
        ? saved.aspect
        : fallback.aspect;
    const duration = typeof saved.duration === 'number' && Number.isFinite(saved.duration) ? clamp(saved.duration, 1, MAX_DURATION) : fallback.duration;
    const fps = saved.fps === 60 ? 60 : 30;
    const code = typeof saved.code === 'string' && saved.code.trim().length > 0 ? saved.code : fallback.code;
    const title = typeof saved.title === 'string' && saved.title.trim().length > 0 ? saved.title.slice(0, 48) : fallback.title;
    return { title, code, duration, fps, aspect };
  } catch {
    return fallback;
  }
}

function toUiError(error: unknown, phase: UiError['phase']): UiError {
  if (error instanceof SceneError) {
    return { phase, message: error.message, line: error.line, column: error.column };
  }
  return { phase, message: error instanceof Error ? error.message : String(error) };
}

export default function App() {
  const [embed] = useState<boolean>(() => isEmbedMode());
  const [initial] = useState<ProjectState>(() => loadProject());
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [activeProjectId, setActiveId] = useState<string>('initial');
  const [title, setTitle] = useState(initial.title);
  const [code, setCode] = useState(initial.code);
  const [duration, setDuration] = useState(initial.duration);
  const [inPoint, setInPoint] = useState(0);
  const [outPoint, setOutPoint] = useState(initial.duration);
  const [fps, setFps] = useState(initial.fps);
  const [aspect, setAspect] = useState<AspectId>(initial.aspect);
  const [autoRun, setAutoRun] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<UiError | null>(null);
  const [warnings, setWarnings] = useState<SceneWarning[]>([]);
  const [compiledRev, setCompiledRev] = useState(0);
  const [fontsRev, setFontsRev] = useState(0);

  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [loop, setLoop] = useState(true);
  const [previewScale, setPreviewScale] = useState<PreviewScale>('auto');
  const [perfStats, setPerfStats] = useState<PerfStats>({ drawMs: 0, measuredFps: 0 });

  const [cursor, setCursor] = useState({ line: 1, col: 1 });
  const [saved, setSaved] = useState(true);
  const [modal, setModal] = useState<ModalKind>(null);
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const remixStepRef = useRef(0);
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const [audioRev, setAudioRev] = useState(0);

  const editorRef = useRef<CodeEditorHandle>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const runnerRef = useRef<SceneRunner | null>(null);
  const timeRef = useRef(0);
  const durationRef = useRef(initial.duration);
  const loopRef = useRef(true);
  const playingRef = useRef(true);
  const wasPlayingRef = useRef(false);
  const drawMsAvgRef = useRef(0);
  const fpsAvgRef = useRef(0);
  const lastFrameAtRef = useRef(0);
  const lastHudUpdateRef = useRef(0);
  const codeRef = useRef(code);
  codeRef.current = code;
  const autoTimerRef = useRef<number | null>(null);
  const skipAutoRef = useRef(false);
  const firstAutoRef = useRef(true);
  const firstSaveRef = useRef(true);
  const didInitRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  const seekTo = useCallback((value: number) => {
    const next = clamp(value, 0, durationRef.current);
    timeRef.current = next;
    setTime(next);
  }, []);

  const notify = useCallback((message: string) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Keep refs in sync with committed state for rAF loops and callbacks.
  useEffect(() => {
    durationRef.current = duration;
  }, [duration]);
  useEffect(() => {
    loopRef.current = loop;
  }, [loop]);
  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  // Compile a scene and make it the active preview runner.
  const runNow = useCallback((source: string) => {
    try {
      const compiled = compileSceneWithWarnings(source);
      runnerRef.current = compiled.runner;
      setWarnings(compiled.warnings);
      setError(null);
      setCompiledRev((value) => value + 1);
    } catch (caught) {
      setError(toUiError(caught, 'compile'));
    }
  }, []);

  // Initial compile + IndexedDB / share-hash hydration on mount.
  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;
    runNow(codeRef.current);

    let alive = true;
    (async () => {
      const hash = window.location.hash;
      const match = hash.match(/#s=([A-Za-z0-9_-]+)/);
      const { projects: lib, active } = await initProjectLibrary();
      if (!alive) return;

      let chosen = active;
      let nextProjects = lib;
      if (match) {
        const shared = await decodeSharePayload(match[1]);
        if (shared && alive) {
          const imported = createNewProject(shared);
          await saveProject(imported);
          await setActiveProjectId(imported.id);
          chosen = imported;
          nextProjects = [imported, ...lib];
          if (!embed) notify(`Loaded shared scene “${imported.title}”`);
        }
      }

      setProjects(nextProjects);
      setActiveId(chosen.id);
      if (chosen.code !== codeRef.current || match) {
        skipAutoRef.current = true;
        setTitle(chosen.title);
        setCode(chosen.code);
        setDuration(chosen.duration);
        durationRef.current = chosen.duration;
        setInPoint(chosen.inPoint);
        setOutPoint(chosen.outPoint);
        setFps(chosen.fps);
        setAspect(chosen.aspect);
        runNow(chosen.code);
      } else {
        setInPoint(chosen.inPoint);
        setOutPoint(chosen.outPoint);
      }
    })();

    return () => {
      alive = false;
    };
  }, [embed, notify, runNow]);

  useEffect(() => {
    let alive = true;
    ensureSceneFontsLoaded().then(() => {
      if (alive) setFontsRev((value) => value + 1);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Render optional soundtrack(audio, env) buffer whenever compiled scene/duration/fps/aspect change.
  useEffect(() => {
    let cancelled = false;
    const soundRunner = compileSoundtrack(codeRef.current);
    if (!soundRunner) {
      audioBufferRef.current = null;
      setAudioRev((v) => v + 1);
      return;
    }
    renderSoundtrackBuffer(soundRunner, duration, fps, aspect)
      .then((buf) => {
        if (cancelled) return;
        audioBufferRef.current = buf;
        setAudioRev((v) => v + 1);
      })
      .catch(() => {
        if (!cancelled) audioBufferRef.current = null;
      });
    return () => {
      cancelled = true;
    };
  }, [compiledRev, duration, fps, aspect]);

  // Sync Web Audio preview playback with timeline play/pause state.
  useEffect(() => {
    const stopCurrent = () => {
      if (audioSourceRef.current) {
        try {
          audioSourceRef.current.stop();
        } catch {
          // Ignore if already stopped.
        }
        audioSourceRef.current.disconnect();
        audioSourceRef.current = null;
      }
    };

    stopCurrent();
    const buf = audioBufferRef.current;
    if (!playing || !buf || typeof AudioContext === 'undefined') return;

    const ctx = audioCtxRef.current ?? new AudioContext();
    audioCtxRef.current = ctx;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = loop;
    src.connect(ctx.destination);
    const offset = clamp(timeRef.current, 0, Math.max(0, buf.duration - 0.01));
    src.start(0, offset);
    audioSourceRef.current = src;

    return stopCurrent;
  }, [playing, loop, audioRev]);

  // Debounced auto-run when the scene code changes.
  useEffect(() => {
    if (!autoRun) {
      setPending(false);
      skipAutoRef.current = false;
      return;
    }
    if (skipAutoRef.current) {
      skipAutoRef.current = false;
      return;
    }
    if (firstAutoRef.current) {
      firstAutoRef.current = false;
      return;
    }
    setPending(true);
    const timer = window.setTimeout(() => {
      autoTimerRef.current = null;
      setPending(false);
      runNow(codeRef.current);
    }, 420);
    autoTimerRef.current = timer;
    return () => {
      window.clearTimeout(timer);
      if (autoTimerRef.current === timer) autoTimerRef.current = null;
    };
  }, [code, autoRun, runNow]);

  const handleRun = useCallback(() => {
    if (autoTimerRef.current !== null) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    setPending(false);
    runNow(codeRef.current);
  }, [runNow]);

  // Draw the current frame whenever time or scene configuration changes.
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const info = ASPECTS[aspect];
    const pixelScale =
      previewScale === 'half' ? 0.5 : previewScale === 'full' ? 1 : drawMsAvgRef.current > 18 ? 0.5 : 1;
    const targetWidth = Math.max(2, Math.round((info.width * pixelScale) / 2) * 2);
    const targetHeight = Math.max(2, Math.round((info.height * pixelScale) / 2) * 2);
    if (canvas.width !== targetWidth) canvas.width = targetWidth;
    if (canvas.height !== targetHeight) canvas.height = targetHeight;
    const ctx = canvas.getContext('2d', { alpha: false });
    const runner = runnerRef.current;
    if (!ctx || !runner) return;
    const safeTime = Math.min(time, duration);
    const t0 = performance.now();
    try {
      drawScene(ctx, info.width, info.height, safeTime, duration, fps, aspect, runner, targetWidth / info.width);
      const dtDraw = performance.now() - t0;
      drawMsAvgRef.current = drawMsAvgRef.current === 0 ? dtDraw : drawMsAvgRef.current * 0.8 + dtDraw * 0.2;
      const now = performance.now();
      if (playingRef.current && lastFrameAtRef.current > 0) {
        const frameDelta = now - lastFrameAtRef.current;
        if (frameDelta > 0 && frameDelta < 500) {
          const instFps = 1000 / frameDelta;
          fpsAvgRef.current = fpsAvgRef.current === 0 ? instFps : fpsAvgRef.current * 0.85 + instFps * 0.15;
        }
      }
      lastFrameAtRef.current = now;
      if (now - lastHudUpdateRef.current > 180 || !playingRef.current) {
        lastHudUpdateRef.current = now;
        setPerfStats({ drawMs: drawMsAvgRef.current, measuredFps: fpsAvgRef.current });
      }
      setError((previous) => (previous?.phase === 'runtime' ? null : previous));
    } catch (caught) {
      setError(toUiError(caught, 'runtime'));
      setPlaying(false);
    }
  }, [time, duration, fps, aspect, compiledRev, fontsRev, previewScale]);

  // Playback clock.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      let next = timeRef.current + dt;
      let keepPlaying = true;
      const total = durationRef.current;
      if (next >= total) {
        if (loopRef.current) {
          next = next % total;
        } else {
          next = total;
          keepPlaying = false;
        }
      }
      timeRef.current = next;
      setTime(next);
      if (keepPlaying) {
        raf = requestAnimationFrame(tick);
      } else {
        setPlaying(false);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  // Debounced persistence to IndexedDB + legacy localStorage.
  useEffect(() => {
    if (firstSaveRef.current) {
      firstSaveRef.current = false;
      return;
    }
    setSaved(false);
    const timer = window.setTimeout(() => {
      let thumbnail: string | undefined;
      try {
        const canvas = previewCanvasRef.current;
        if (canvas && canvas.width > 0 && canvas.height > 0) {
          const thumb = document.createElement('canvas');
          thumb.width = 240;
          thumb.height = Math.round((240 * canvas.height) / canvas.width);
          const tctx = thumb.getContext('2d');
          if (tctx) {
            tctx.drawImage(canvas, 0, 0, thumb.width, thumb.height);
            thumbnail = thumb.toDataURL('image/jpeg', 0.72);
          }
        }
      } catch {
        // Ignore thumbnail capture errors.
      }

      const record: ProjectRecord = {
        id: activeProjectId,
        title,
        code,
        duration,
        fps,
        aspect,
        inPoint,
        outPoint,
        thumbnail,
        updatedAt: Date.now(),
      };

      saveProject(record).then(() => {
        setProjects((prev) => {
          const exists = prev.some((p) => p.id === record.id);
          const next = exists ? prev.map((p) => (p.id === record.id ? record : p)) : [record, ...prev];
          return [...next].sort((a, b) => b.updatedAt - a.updatedAt);
        });
        setSaved(true);
      });

      try {
        const payload: ProjectState = { title, code, duration, fps, aspect };
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch {
        // Storage can be unavailable in private modes; keep the session working.
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [activeProjectId, title, code, duration, fps, aspect, inPoint, outPoint]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (autoTimerRef.current) window.clearTimeout(autoTimerRef.current);
    };
  }, []);

  const handleTogglePlay = useCallback(() => {
    setPlaying((wasPlaying) => {
      if (wasPlaying) {
        const snapped = snapTimeToFrame(timeRef.current, fps, durationRef.current);
        timeRef.current = snapped;
        setTime(snapped);
        return false;
      }
      lastFrameAtRef.current = 0;
      if (timeRef.current >= durationRef.current - 0.001) {
        timeRef.current = 0;
        setTime(0);
      }
      return true;
    });
  }, [fps]);

  const handleScrubStart = useCallback(() => {
    setPlaying(false);
  }, []);

  const handleStepFrame = useCallback(
    (delta: number) => {
      setPlaying(false);
      seekTo(snapTimeToFrame(timeRef.current + delta / fps, fps, durationRef.current));
    },
    [fps, seekTo],
  );

  const handleJumpStart = useCallback(() => {
    seekTo(0);
  }, [seekTo]);

  const handleDurationChange = useCallback(
    (next: number) => {
      const safe = clamp(next, 1, MAX_DURATION);
      setDuration(safe);
      durationRef.current = safe;
      setInPoint((prev) => Math.min(prev, Math.max(0, safe - 0.1)));
      setOutPoint((prev) => (prev >= duration - 0.05 || prev > safe ? safe : prev));
      if (timeRef.current > safe) seekTo(safe);
    },
    [duration, seekTo],
  );

  const handleAspectChange = useCallback((next: AspectId) => {
    setAspect(next);
  }, []);

  const handleDownloadPng = useCallback(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const stem = formatFileStem(title);
    const totalFrames = Math.max(1, Math.round(durationRef.current * fps));
    const frameNo = String(Math.min(totalFrames, Math.round(timeRef.current * fps))).padStart(3, '0');
    canvas.toBlob((blob) => {
      if (!blob) {
        notify('Could not export this frame');
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${stem}-frame-${frameNo}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      notify(`Frame ${frameNo} saved as PNG`);
    }, 'image/png');
  }, [fps, notify, title]);

  const openModal = useCallback((kind: Exclude<ModalKind, null>) => {
    wasPlayingRef.current = playingRef.current;
    setPlaying(false);
    setModal(kind);
  }, []);

  // Dialogs pause the scene; closing one resumes playback if it was running before.
  const closeModal = useCallback(() => {
    setModal(null);
    if (wasPlayingRef.current) {
      wasPlayingRef.current = false;
      setPlaying(true);
    }
  }, []);

  const applyTemplate = useCallback(
    (template: SceneTemplate) => {
      skipAutoRef.current = true;
      if (autoTimerRef.current !== null) {
        window.clearTimeout(autoTimerRef.current);
        autoTimerRef.current = null;
      }
      setPending(false);
      setTitle(template.name);
      setCode(template.code);
      setDuration(template.duration);
      durationRef.current = template.duration;
      setInPoint(0);
      setOutPoint(template.duration);
      setFps(template.fps);
      setLoop(true);
      loopRef.current = true;
      timeRef.current = 0;
      setTime(0);
      runNow(template.code);
      wasPlayingRef.current = false;
      setModal(null);
      setPlaying(true);
      notify(`${template.name} loaded — edit the code or render it as is.`);
    },
    [notify, runNow],
  );

  const loadProjectRecord = useCallback(
    async (proj: ProjectRecord) => {
      skipAutoRef.current = true;
      if (autoTimerRef.current !== null) {
        window.clearTimeout(autoTimerRef.current);
        autoTimerRef.current = null;
      }
      setPending(false);
      setActiveId(proj.id);
      await setActiveProjectId(proj.id);
      setTitle(proj.title);
      setCode(proj.code);
      setDuration(proj.duration);
      durationRef.current = proj.duration;
      setInPoint(proj.inPoint);
      setOutPoint(proj.outPoint);
      setFps(proj.fps);
      setAspect(proj.aspect);
      timeRef.current = 0;
      setTime(0);
      runNow(proj.code);
      setModal(null);
      setPlaying(true);
    },
    [runNow],
  );

  const handleCreateProject = useCallback(async () => {
    const created = createNewProject({ title: 'Untitled scene' });
    await saveProject(created);
    setProjects((prev) => [created, ...prev]);
    await loadProjectRecord(created);
    notify('New project created');
  }, [loadProjectRecord, notify]);

  const handleDuplicateProject = useCallback(
    async (proj: ProjectRecord) => {
      const copy = createNewProject({
        ...proj,
        id: undefined,
        title: `${proj.title} copy`.slice(0, 48),
      });
      await saveProject(copy);
      setProjects((prev) => [copy, ...prev]);
      await loadProjectRecord(copy);
      notify(`Duplicated “${proj.title}”`);
    },
    [loadProjectRecord, notify],
  );

  const handleDeleteProject = useCallback(
    async (id: string) => {
      await deleteProject(id);
      const remaining = projects.filter((p) => p.id !== id);
      setProjects(remaining);
      if (id === activeProjectId && remaining.length > 0) {
        await loadProjectRecord(remaining[0]);
      }
      notify('Project deleted');
    },
    [activeProjectId, loadProjectRecord, notify, projects],
  );

  const handleExportJson = useCallback(
    (proj: ProjectRecord) => {
      const json = serializeProjectFile(proj);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${formatFileStem(proj.title)}.framecode.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      notify('Exported .framecode.json');
    },
    [notify],
  );

  const handleImportJson = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const parsed = parseProjectFile(text);
        const imported = createNewProject(parsed);
        await saveProject(imported);
        setProjects((prev) => [imported, ...prev]);
        await loadProjectRecord(imported);
        notify(`Imported “${imported.title}”`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Could not import file');
      }
    },
    [loadProjectRecord, notify],
  );

  const handleShare = useCallback(async () => {
    try {
      const url = await buildShareUrl({ title, code, duration, fps, aspect, inPoint, outPoint });
      window.history.replaceState(null, '', url);
      await navigator.clipboard?.writeText(url);
      notify('Share link copied to clipboard');
    } catch {
      notify('Share link updated in URL bar');
    }
  }, [aspect, code, duration, fps, inPoint, notify, outPoint, title]);

  const handleRemix = useCallback(() => {
    remixStepRef.current += 1;
    const remixed = remixSceneCode(codeRef.current, remixStepRef.current);
    skipAutoRef.current = true;
    setCode(remixed);
    runNow(remixed);
    notify('Remixed palette & seed');
  }, [notify, runNow]);

  const commands = useMemo<CommandItem[]>(
    () => [
      { id: 'run', label: 'Run scene', shortcut: MOD_KEY, run: handleRun },
      { id: 'play', label: playing ? 'Pause playback' : 'Play playback', shortcut: 'Space', run: handleTogglePlay },
      { id: 'export', label: 'Export video / GIF / PNG ZIP', run: () => openModal('export') },
      { id: 'templates', label: 'Open template library', run: () => openModal('templates') },
      { id: 'projects', label: 'Open project library', run: () => openModal('projects') },
      { id: 'remix', label: 'Remix palette & seed', run: handleRemix },
      { id: 'share', label: 'Copy shareable link', run: handleShare },
      { id: 'png', label: 'Download PNG snapshot', run: handleDownloadPng },
      { id: 'api', label: 'Open Scene API reference', run: () => openModal('api') },
      { id: 'aspect-16-9', label: 'Aspect ratio: 16:9', hint: '1920 × 1080', run: () => handleAspectChange('16:9') },
      { id: 'aspect-4-5', label: 'Aspect ratio: 4:5', hint: '1080 × 1350', run: () => handleAspectChange('4:5') },
      { id: 'aspect-1-1', label: 'Aspect ratio: 1:1', hint: '1080 × 1080', run: () => handleAspectChange('1:1') },
      { id: 'aspect-9-16', label: 'Aspect ratio: 9:16', hint: '1080 × 1920', run: () => handleAspectChange('9:16') },
      { id: 'autorun', label: autoRun ? 'Disable Auto-run' : 'Enable Auto-run', run: () => setAutoRun((v) => !v) },
    ],
    [autoRun, handleAspectChange, handleDownloadPng, handleRemix, handleRun, handleShare, handleTogglePlay, openModal, playing],
  );

  // Global shortcuts: Space plays/pauses, Mod+Enter runs the scene, Mod+K opens command palette.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (modal === 'command') closeModal();
        else if (modal === null) openModal('command');
        return;
      }
      const target = event.target instanceof HTMLElement ? event.target : null;
      const inEditor = !!target?.closest('.cm-editor');
      const inField = !!target?.closest('input, textarea, select, [contenteditable="true"], .cm-editor');
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
        if (modal !== null || inEditor) return;
        event.preventDefault();
        handleRun();
        return;
      }
      if (event.code === 'Space') {
        if (modal !== null || inField) return;
        if (target?.closest('button, a, [role="switch"]')) return;
        event.preventDefault();
        handleTogglePlay();
        return;
      }
      if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && !event.altKey && !event.metaKey && !event.ctrlKey) {
        if (modal !== null || inField || target?.closest('[role="slider"]')) return;
        event.preventDefault();
        handleStepFrame(event.key === 'ArrowRight' ? 1 : -1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal, closeModal, openModal, handleRun, handleTogglePlay, handleStepFrame]);

  const warningLines = useMemo(() => warnings.map((w) => w.line), [warnings]);
  const statusKind: 'error' | 'pending' | 'live' = error ? 'error' : pending ? 'pending' : 'live';
  const statusLabel = error ? 'Error' : pending ? 'Updating' : 'Live';

  return (
    <div className={`app ${embed ? 'is-embed' : ''}`}>
      {!embed && (
        <TopBar
          title={title}
          onTitleChange={setTitle}
          aspect={aspect}
          onAspectChange={handleAspectChange}
          onOpenProjects={() => openModal('projects')}
          onOpenTemplates={() => openModal('templates')}
          onOpenApi={() => openModal('api')}
          onRemix={handleRemix}
          onShare={handleShare}
          onOpenExport={() => openModal('export')}
          saved={saved}
          exportBlocked={error !== null}
        />
      )}

      <main className={`workspace ${embed ? 'is-embed' : ''}`}>
        {!embed && (
          <section className="editor-card" aria-label="Scene code editor">
          <header className="editor-top">
            <div className="editor-tab">
              <FileCode2 size={14} strokeWidth={2} />
              <span>scene.js</span>
              <span className="tab-dot" aria-hidden="true" />
            </div>
            <div className="editor-actions">
              <span className={`status-pill is-${statusKind}`}>
                <span className="status-dot" />
                {statusLabel}
              </span>
              <div className="auto-run">
                <span className="auto-run-label">Auto-run</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={autoRun}
                  aria-label="Toggle auto-run"
                  className={`switch ${autoRun ? 'is-on' : ''}`}
                  onClick={() => setAutoRun((value) => !value)}
                >
                  <span className="switch-knob" />
                </button>
              </div>
              <button type="button" className="run-btn" onClick={handleRun} title="Compile and render this scene">
                <Play size={11} fill="currentColor" strokeWidth={0} />
                <span>Run</span>
                <kbd>{MOD_KEY}</kbd>
              </button>
            </div>
          </header>

          <div className="editor-body">
            <CodeEditor
              ref={editorRef}
              value={code}
              onChange={setCode}
              onCursor={(line, col) => setCursor({ line, col })}
              onRun={handleRun}
              errorLine={error?.line}
              warningLines={warningLines}
            />
            {error && (
              <button
                type="button"
                className="editor-error is-clickable"
                role="alert"
                onClick={() => editorRef.current?.jumpTo(error.line ?? 1, error.column ?? 1)}
                title="Jump to error line in editor"
              >
                <AlertCircle size={16} strokeWidth={2.1} />
                <div className="editor-error-copy">
                  <span className="editor-error-title">
                    {error.phase === 'compile' ? 'Scene error' : 'Runtime error'}
                    {error.line ? ` · line ${error.line}${error.column ? `, col ${error.column}` : ''}` : ''}
                  </span>
                  <span className="editor-error-msg">{error.message}</span>
                </div>
                <span className="editor-jump">
                  Go to error <ArrowUpRight size={13} strokeWidth={2.2} />
                </span>
              </button>
            )}
            {!error && warnings.length > 0 && (
              <button
                type="button"
                className="editor-warning"
                onClick={() => editorRef.current?.jumpTo(warnings[0].line, warnings[0].column)}
                title="Jump to non-deterministic call"
              >
                <AlertTriangle size={15} strokeWidth={2.1} />
                <div className="editor-error-copy">
                  <span className="editor-error-title">
                    Determinism warning · line {warnings[0].line}, col {warnings[0].column}
                    {warnings.length > 1 ? ` (+${warnings.length - 1} more)` : ''}
                  </span>
                  <span className="editor-error-msg">{warnings[0].message}</span>
                </div>
                <span className="editor-jump">
                  Jump <ArrowUpRight size={13} strokeWidth={2.2} />
                </span>
              </button>
            )}
          </div>

          <footer className="editor-foot">
            <div className="editor-foot-left">
              <span className={`foot-dot is-${statusKind}`} />
              <span className="foot-text">
                {error
                  ? 'Preview is holding the last working scene — fix the error and run again.'
                  : pending
                    ? 'Compiling changes…'
                    : 'Canvas 2D runtime · helpers in scope · deterministic frames'}
              </span>
            </div>
            <div className="editor-foot-right">
              <span>
                Ln {cursor.line}, Col {cursor.col}
              </span>
              <span className="foot-sep">·</span>
              <span>JavaScript</span>
            </div>
          </footer>
          </section>
        )}

        <Stage
          canvasRef={previewCanvasRef}
          aspect={aspect}
          time={time}
          duration={duration}
          inPoint={inPoint}
          outPoint={outPoint}
          fps={fps}
          playing={playing}
          loop={loop}
          errorActive={error !== null}
          embed={embed}
          previewScale={previewScale}
          perfStats={perfStats}
          onPreviewScaleChange={setPreviewScale}
          onInOutChange={(nextIn, nextOut) => {
            setInPoint(clamp(nextIn, 0, Math.max(0, duration - 0.1)));
            setOutPoint(clamp(nextOut, 0.1, duration));
          }}
          onTogglePlay={handleTogglePlay}
          onSeek={seekTo}
          onScrubStart={handleScrubStart}
          onStepFrame={handleStepFrame}
          onJumpStart={handleJumpStart}
          onToggleLoop={() => setLoop((value) => !value)}
          onFpsChange={setFps}
          onDurationChange={handleDurationChange}
          onDownloadPng={handleDownloadPng}
        />
      </main>

      <Suspense fallback={null}>
        {modal === 'projects' && (
          <ProjectsModal
            projects={projects}
            activeId={activeProjectId}
            onSelect={loadProjectRecord}
            onCreate={handleCreateProject}
            onDuplicate={handleDuplicateProject}
            onDelete={handleDeleteProject}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onClose={closeModal}
          />
        )}
        {modal === 'templates' && <TemplatesModal onClose={closeModal} onSelect={applyTemplate} />}
        {modal === 'api' && <ApiModal onClose={closeModal} />}
        {modal === 'export' && (
          <ExportModal
            code={code}
            title={title}
            aspect={aspect}
            onAspectChange={handleAspectChange}
            duration={duration}
            inPoint={inPoint}
            outPoint={outPoint}
            projectFps={fps}
            onClose={closeModal}
          />
        )}
        {modal === 'command' && <CommandPalette commands={commands} onClose={closeModal} />}
      </Suspense>

      {toast && (
        <div className="toast" key={toast.id} role="status">
          <CheckCircle2 size={15} strokeWidth={2.2} />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
