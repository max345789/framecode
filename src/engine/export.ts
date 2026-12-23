import { ArrayBufferTarget as Mp4Target, Muxer as Mp4Muxer } from 'mp4-muxer';
import { ArrayBufferTarget as WebmTarget, Muxer as WebmMuxer } from 'webm-muxer';
import { ensureSceneFontsLoaded } from './fonts';
import { ASPECTS, drawScene, type AspectId, type SceneRunner } from './runtime';

export type ExportFormat = 'mp4' | 'webm';
export type QualityPreset = 'draft' | 'standard' | 'high';
export type HardwareAccelerationPreference = 'no-preference' | 'prefer-hardware' | 'prefer-software';

export interface QualityPresetMeta {
  id: QualityPreset;
  label: string;
  blurb: string;
  bpppf: number;
  minBitrate: number;
  maxBitrate: number;
}

export const QUALITY_PRESETS: Record<QualityPreset, QualityPresetMeta> = {
  draft: {
    id: 'draft',
    label: 'Draft',
    blurb: 'Fast render, lighter file',
    bpppf: 0.065,
    minBitrate: 1_500_000,
    maxBitrate: 18_000_000,
  },
  standard: {
    id: 'standard',
    label: 'Standard',
    blurb: 'Balanced quality & size',
    bpppf: 0.13,
    minBitrate: 3_000_000,
    maxBitrate: 36_000_000,
  },
  high: {
    id: 'high',
    label: 'High',
    blurb: 'Crisp gradients & 4K detail',
    bpppf: 0.22,
    minBitrate: 5_000_000,
    maxBitrate: 60_000_000,
  },
};

export interface PlatformPreset {
  id: string;
  label: string;
  aspect: AspectId;
  scale: number;
  fps: number;
  quality: QualityPreset;
}

export const PLATFORM_PRESETS: PlatformPreset[] = [
  { id: 'youtube-4k', label: 'YouTube 16:9 · 4K', aspect: '16:9', scale: 2, fps: 60, quality: 'high' },
  { id: 'shorts-9-16', label: 'Shorts / Reels 9:16', aspect: '9:16', scale: 1, fps: 60, quality: 'standard' },
  { id: 'feed-4-5', label: 'Feed 4:5', aspect: '4:5', scale: 1, fps: 30, quality: 'standard' },
  { id: 'feed-square', label: 'Feed square 1:1', aspect: '1:1', scale: 1, fps: 30, quality: 'standard' },
  { id: 'slide-16-9', label: 'Slide 16:9', aspect: '16:9', scale: 1, fps: 30, quality: 'high' },
];

export interface ExportProgress {
  frame: number;
  totalFrames: number;
  phase: 'encoding' | 'finalizing';
}

export interface ExportOptions {
  runner: SceneRunner;
  title: string;
  aspect: AspectId;
  width: number;
  height: number;
  fps: number;
  duration: number;
  format: ExportFormat;
  quality?: QualityPreset;
  hardwareAcceleration?: HardwareAccelerationPreference;
  bitrate?: number;
  signal?: AbortSignal;
  onProgress?: (progress: ExportProgress) => void;
}

export interface ExportResult {
  blob: Blob;
  filename: string;
  format: ExportFormat;
  mimeType: string;
  width: number;
  height: number;
  fps: number;
  frames: number;
  duration: number;
  size: number;
  elapsedMs: number;
  engine: 'webcodecs' | 'mediarecorder';
}

const H264_CODECS = ['avc1.640034', 'avc1.640033', 'avc1.4d0033', 'avc1.64002a', 'avc1.4d002a', 'avc1.42001f', 'avc1.4d0028'];
const VP9_CODECS = ['vp09.00.10.08', 'vp09.00.41.08', 'vp09.00.50.08', 'vp8'];

export function hasWebCodecs(): boolean {
  return typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
}

export function hasMediaRecorder(): boolean {
  return typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype;
}

export function defaultBitrate(width: number, height: number, fps: number, quality: QualityPreset = 'standard'): number {
  const preset = QUALITY_PRESETS[quality];
  return Math.round(Math.min(preset.maxBitrate, Math.max(preset.minBitrate, width * height * fps * preset.bpppf)));
}

async function pickCodec(
  format: ExportFormat,
  width: number,
  height: number,
  fps: number,
  quality: QualityPreset = 'standard',
  hardwareAcceleration: HardwareAccelerationPreference = 'no-preference',
): Promise<string | null> {
  if (!hasWebCodecs()) return null;
  const candidates = format === 'mp4' ? H264_CODECS : VP9_CODECS;
  const bitrate = defaultBitrate(width, height, fps, quality);
  for (const codec of candidates) {
    const config: VideoEncoderConfig = {
      codec,
      width,
      height,
      bitrate,
      framerate: fps,
      hardwareAcceleration,
      ...(format === 'mp4' ? { avc: { format: 'avc' as const } } : {}),
    };
    try {
      const support = await VideoEncoder.isConfigSupported(config);
      if (support.supported) return codec;
    } catch {
      // Try the next candidate.
    }
  }
  return null;
}

export interface ExportCapabilities {
  mp4: { supported: boolean; engine: 'webcodecs' | 'mediarecorder' | 'none' };
  webm: { supported: boolean; engine: 'webcodecs' | 'mediarecorder' | 'none' };
}

/** Probe which output formats can be encoded at the requested size/fps. */
export async function getExportCapabilities(
  width: number,
  height: number,
  fps: number,
  quality: QualityPreset = 'standard',
  hardwareAcceleration: HardwareAccelerationPreference = 'no-preference',
): Promise<ExportCapabilities> {
  const probe = async (format: ExportFormat): Promise<{ supported: boolean; engine: 'webcodecs' | 'mediarecorder' | 'none' }> => {
    const codec = await pickCodec(format, width, height, fps, quality, hardwareAcceleration);
    if (codec) return { supported: true, engine: 'webcodecs' };
    if (hasMediaRecorder()) {
      const mime = format === 'mp4' ? 'video/mp4;codecs=avc1.42E01E' : 'video/webm;codecs=vp9';
      if (MediaRecorder.isTypeSupported(mime)) return { supported: true, engine: 'mediarecorder' };
      if (format === 'webm' && MediaRecorder.isTypeSupported('video/webm')) return { supported: true, engine: 'mediarecorder' };
    }
    return { supported: false, engine: 'none' };
  };
  const [mp4, webm] = await Promise.all([probe('mp4'), probe('webm')]);
  return { mp4, webm };
}

function abortError(): DOMException {
  return new DOMException('Export cancelled', 'AbortError');
}

async function exportWithWebCodecs(options: ExportOptions, codec: string): Promise<ExportResult> {
  const { runner, aspect, width, height, fps, duration, format, quality = 'standard', hardwareAcceleration = 'no-preference', signal, onProgress } = options;
  const totalFrames = Math.max(1, Math.round(duration * fps));
  const bitrate = options.bitrate ?? defaultBitrate(width, height, fps, quality);
  const started = performance.now();

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Could not create a 2D canvas context for export.');

  let muxer: Mp4Muxer<Mp4Target> | WebmMuxer<WebmTarget>;
  if (format === 'mp4') {
    muxer = new Mp4Muxer({
      target: new Mp4Target(),
      video: { codec: 'avc', width, height, frameRate: fps },
      fastStart: 'in-memory',
    });
  } else {
    muxer = new WebmMuxer({
      target: new WebmTarget(),
      video: { codec: 'V_VP9', width, height, frameRate: fps },
    });
  }

  let encoderError: Error | null = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      try {
        muxer.addVideoChunk(chunk, meta);
      } catch (error) {
        encoderError = error as Error;
      }
    },
    error: (error) => {
      encoderError = error instanceof Error ? error : new Error(String(error));
    },
  });

  const config: VideoEncoderConfig = {
    codec,
    width,
    height,
    bitrate,
    framerate: fps,
    latencyMode: 'quality',
    hardwareAcceleration,
    ...(format === 'mp4' ? { avc: { format: 'avc' as const } } : {}),
  };
  encoder.configure(config);

  const microsPerFrame = 1_000_000 / fps;
  const keyFrameInterval = Math.max(1, Math.round(fps * 2));

  try {
    for (let i = 0; i < totalFrames; i++) {
      if (signal?.aborted) throw abortError();
      if (encoderError) throw encoderError;
      if (encoder.state !== 'configured') throw new Error('The video encoder closed unexpectedly.');

      const time = i / fps;
      drawScene(ctx, width, height, time, duration, fps, aspect, runner);

      const frame = new VideoFrame(canvas, {
        timestamp: Math.round(i * microsPerFrame),
        duration: Math.round(microsPerFrame),
      });
      encoder.encode(frame, { keyFrame: i % keyFrameInterval === 0 });
      frame.close();

      onProgress?.({ frame: i + 1, totalFrames, phase: 'encoding' });

      // Let the UI breathe and keep the encoder queue bounded.
      if (encoder.encodeQueueSize > 6 || i % 4 === 3) {
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
    }

    onProgress?.({ frame: totalFrames, totalFrames, phase: 'finalizing' });
    await encoder.flush();
    if (encoderError) throw encoderError;
    muxer.finalize();
  } catch (error) {
    try {
      if (encoder.state !== 'closed') encoder.close();
    } catch {
      // Ignore close errors.
    }
    throw error;
  }

  if (encoder.state !== 'closed') encoder.close();

  const buffer = (muxer.target as Mp4Target | WebmTarget).buffer;
  const mimeType = format === 'mp4' ? 'video/mp4' : 'video/webm';
  const blob = new Blob([buffer], { type: mimeType });
  if (blob.size === 0) throw new Error('The encoder produced an empty video file.');

  return {
    blob,
    filename: '',
    format,
    mimeType,
    width,
    height,
    fps,
    frames: totalFrames,
    duration: totalFrames / fps,
    size: blob.size,
    elapsedMs: performance.now() - started,
    engine: 'webcodecs',
  };
}

/** Real-time MediaRecorder fallback for browsers without WebCodecs support. */
async function exportWithMediaRecorder(options: ExportOptions): Promise<ExportResult> {
  const { runner, aspect, width, height, fps, duration, format, signal, onProgress } = options;
  const totalFrames = Math.max(1, Math.round(duration * fps));
  const started = performance.now();

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Could not create a 2D canvas context for export.');

  const candidates =
    format === 'mp4'
      ? ['video/mp4;codecs=avc1.42E01E', 'video/mp4']
      : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const mimeType = candidates.find((type) => MediaRecorder.isTypeSupported(type));
  if (!mimeType) throw new Error('This browser cannot record video in the selected format.');

  const stream = canvas.captureStream(fps);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: options.bitrate ?? defaultBitrate(width, height, fps, options.quality ?? 'standard'),
  });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };

  const stopped = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });

  recorder.start(250);
  const startTime = performance.now();

  await new Promise<void>((resolve, reject) => {
    const tick = () => {
      if (signal?.aborted) {
        reject(abortError());
        return;
      }
      const elapsed = (performance.now() - startTime) / 1000;
      const time = Math.min(duration, elapsed);
      drawScene(ctx, width, height, time, duration, fps, aspect, runner);
      onProgress?.({ frame: Math.min(totalFrames, Math.round(time * fps) + 1), totalFrames, phase: 'encoding' });
      if (elapsed >= duration) {
        resolve();
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }).catch(async (error) => {
    if (recorder.state !== 'inactive') recorder.stop();
    await stopped;
    throw error;
  });

  onProgress?.({ frame: totalFrames, totalFrames, phase: 'finalizing' });
  await new Promise((resolve) => setTimeout(resolve, 120));
  if (recorder.state !== 'inactive') recorder.stop();
  await stopped;
  stream.getTracks().forEach((track) => track.stop());

  const actualType = (recorder.mimeType || mimeType).split(';')[0];
  const blob = new Blob(chunks, { type: actualType });
  if (blob.size === 0) throw new Error('The recorder produced an empty video file.');
  const outFormat: ExportFormat = actualType.includes('mp4') ? 'mp4' : 'webm';

  return {
    blob,
    filename: '',
    format: outFormat,
    mimeType: actualType,
    width,
    height,
    fps,
    frames: totalFrames,
    duration,
    size: blob.size,
    elapsedMs: performance.now() - started,
    engine: 'mediarecorder',
  };
}

export async function exportVideo(options: ExportOptions): Promise<ExportResult> {
  await ensureSceneFontsLoaded();
  const quality = options.quality ?? 'standard';
  const hardwareAcceleration = options.hardwareAcceleration ?? 'no-preference';
  const codec = await pickCodec(options.format, options.width, options.height, options.fps, quality, hardwareAcceleration);
  let result: ExportResult;
  if (codec) {
    result = await exportWithWebCodecs(options, codec);
  } else if (hasMediaRecorder()) {
    result = await exportWithMediaRecorder(options);
  } else {
    throw new Error('Video export is not supported in this browser. Try a recent version of Chrome, Edge, or Firefox.');
  }

  const sanitized = options.title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'framecode-scene';
  result.filename = `${sanitized}-${result.width}x${result.height}.${result.format}`;
  return result;
}

/** The maximum export size for an aspect at a given quality scale. */
export function exportDimensions(aspect: AspectId, scale: number): { width: number; height: number } {
  const base = ASPECTS[aspect];
  const even = (value: number) => Math.round(value / 2) * 2;
  return { width: even(base.width * scale), height: even(base.height * scale) };
}
