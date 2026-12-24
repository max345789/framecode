import { ArrayBufferTarget as Mp4Target, Muxer as Mp4Muxer, StreamTarget as Mp4StreamTarget } from 'mp4-muxer';
import { ArrayBufferTarget as WebmTarget, Muxer as WebmMuxer, StreamTarget as WebmStreamTarget } from 'webm-muxer';
import { compileScene, drawScene, normalizeExportRange, type AspectId } from './runtime';
import type { ExportFormat, HardwareAccelerationPreference } from './export';

export interface WorkerFontDescriptor {
  family: string;
  src: string;
  weight?: string;
  style?: string;
}

export interface WorkerStartPayload {
  code: string;
  aspect: AspectId;
  width: number;
  height: number;
  fps: number;
  duration: number;
  inPoint?: number;
  outPoint?: number;
  format: 'mp4' | 'webm';
  codec: string;
  bitrate: number;
  hardwareAcceleration: HardwareAccelerationPreference;
  fonts: WorkerFontDescriptor[];
  audioChannels?: Float32Array[];
  audioSampleRate?: number;
  audioCodec?: string;
  streamToDisk?: boolean;
}

export type WorkerInboundMessage =
  | { type: 'start'; payload: WorkerStartPayload }
  | { type: 'cancel' };

let cancelled = false;

self.onmessage = async (event: MessageEvent<WorkerInboundMessage>) => {
  const msg = event.data;
  if (msg.type === 'cancel') {
    cancelled = true;
    return;
  }
  if (msg.type !== 'start') return;

  cancelled = false;
    const {
    code,
    aspect,
    width,
    height,
    fps,
    duration,
    inPoint,
    outPoint,
    format,
    codec,
    bitrate,
    hardwareAcceleration,
    fonts,
    audioChannels,
    audioSampleRate,
    audioCodec,
    streamToDisk,
  } = msg.payload;

  const started = performance.now();

  try {
    // Load document @font-face rules inside the worker's FontFaceSet if available.
    const workerFonts = (self as unknown as { fonts?: FontFaceSet }).fonts;
    if (workerFonts && fonts.length > 0) {
      const loads = fonts.map(async (f) => {
        try {
          const face = new FontFace(f.family, f.src, {
            weight: f.weight || '400',
            style: f.style || 'normal',
          });
          await face.load();
          workerFonts.add(face);
        } catch {
          // Ignore individual font load failures (e.g. unused unicode subsets).
        }
      });
      await Promise.race([
        Promise.allSettled(loads).then(() => workerFonts.ready),
        new Promise<void>((resolve) => setTimeout(resolve, 1500)),
      ]);
    }

    const runner = compileScene(code);
    const { startTime, rangeDuration } = normalizeExportRange(inPoint, outPoint, duration);
    const totalFrames = Math.max(1, Math.round(rangeDuration * fps));

    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Could not create an OffscreenCanvas 2D context for export.');

    const hasAudio = Boolean(audioChannels && audioChannels.length > 0 && audioSampleRate && audioCodec && typeof AudioEncoder !== 'undefined' && typeof AudioData !== 'undefined');
    const audioSampleRateVal = audioSampleRate ?? 48_000;
    const audioChannelCount = audioChannels?.length ?? 2;

    let muxer: Mp4Muxer<Mp4Target | Mp4StreamTarget> | WebmMuxer<WebmTarget | WebmStreamTarget>;
    let streamedBytes = 0;

    if (format === 'mp4') {
      const target = streamToDisk
        ? new Mp4StreamTarget({
            chunked: true,
            onData: (data, position) => {
              streamedBytes = Math.max(streamedBytes, position + data.byteLength);
              const copy = new Uint8Array(data);
              self.postMessage({ type: 'chunk', data: copy, position }, [copy.buffer] as unknown as StructuredSerializeOptions);
            },
          })
        : new Mp4Target();
      muxer = new Mp4Muxer({
        target,
        video: { codec: 'avc', width, height, frameRate: fps },
        ...(hasAudio ? { audio: { codec: 'aac', numberOfChannels: audioChannelCount, sampleRate: audioSampleRateVal } } : {}),
        fastStart: streamToDisk ? false : 'in-memory',
      });
    } else {
      const target = streamToDisk
        ? new WebmStreamTarget({
            chunked: true,
            onData: (data, position) => {
              streamedBytes = Math.max(streamedBytes, position + data.byteLength);
              const copy = new Uint8Array(data);
              self.postMessage({ type: 'chunk', data: copy, position }, [copy.buffer] as unknown as StructuredSerializeOptions);
            },
          })
        : new WebmTarget();
      muxer = new WebmMuxer({
        target,
        video: { codec: 'V_VP9', width, height, frameRate: fps },
        ...(hasAudio ? { audio: { codec: 'A_OPUS', numberOfChannels: audioChannelCount, sampleRate: audioSampleRateVal } } : {}),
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
        if (cancelled) {
          self.postMessage({ type: 'error', message: 'Export cancelled', aborted: true });
          if (encoder.state !== 'closed') encoder.close();
          return;
        }
        if (encoderError) throw encoderError;
        if (encoder.state !== 'configured') throw new Error('The video encoder closed unexpectedly.');

        const time = startTime + i / fps;
        drawScene(ctx, width, height, time, duration, fps, aspect, runner);

        const frame = new VideoFrame(canvas, {
          timestamp: Math.round(i * microsPerFrame),
          duration: Math.round(microsPerFrame),
        });
        encoder.encode(frame, { keyFrame: i % keyFrameInterval === 0 });
        frame.close();

        self.postMessage({
          type: 'progress',
          progress: { frame: i + 1, totalFrames, phase: 'encoding' },
        });

        if (encoder.encodeQueueSize > 6 || i % 4 === 3) {
          await new Promise<void>((resolve) => setTimeout(resolve, 0));
        }
      }

      self.postMessage({
        type: 'progress',
        progress: { frame: totalFrames, totalFrames, phase: 'finalizing' },
      });
      await encoder.flush();

      if (hasAudio && audioChannels && audioCodec) {
        let audioError: Error | null = null;
        const audioEncoder = new AudioEncoder({
          output: (chunk, meta) => {
            try {
              muxer.addAudioChunk(chunk, meta);
            } catch (err) {
              audioError = err as Error;
            }
          },
          error: (err) => {
            audioError = err instanceof Error ? err : new Error(String(err));
          },
        });
        audioEncoder.configure({
          codec: audioCodec,
          numberOfChannels: audioChannelCount,
          sampleRate: audioSampleRateVal,
          bitrate: 192_000,
        });
        const totalSamples = audioChannels[0].length;
        const chunkFrames = 1024;
        for (let offset = 0; offset < totalSamples; offset += chunkFrames) {
          if (audioError) throw audioError;
          const frames = Math.min(chunkFrames, totalSamples - offset);
          const planar = new Float32Array(frames * audioChannelCount);
          for (let ch = 0; ch < audioChannelCount; ch++) {
            planar.set(audioChannels[ch].subarray(offset, offset + frames), ch * frames);
          }
          const audioData = new AudioData({
            format: 'f32-planar',
            sampleRate: audioSampleRateVal,
            numberOfFrames: frames,
            numberOfChannels: audioChannelCount,
            timestamp: Math.round((offset / audioSampleRateVal) * 1_000_000),
            data: planar,
          });
          audioEncoder.encode(audioData);
          audioData.close();
        }
        await audioEncoder.flush();
        if (audioError) throw audioError;
        if (audioEncoder.state !== 'closed') audioEncoder.close();
      }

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

    const mimeType = format === 'mp4' ? 'video/mp4' : 'video/webm';

    if (streamToDisk) {
      self.postMessage({
        type: 'done',
        buffer: new ArrayBuffer(0),
        streamedBytes,
        mimeType,
        frames: totalFrames,
        duration: totalFrames / fps,
        elapsedMs: performance.now() - started,
      });
    } else {
      const buffer = (muxer.target as Mp4Target | WebmTarget).buffer;
      self.postMessage(
        {
          type: 'done',
          buffer,
          mimeType,
          frames: totalFrames,
          duration: totalFrames / fps,
          elapsedMs: performance.now() - started,
        },
        [buffer] as unknown as StructuredSerializeOptions,
      );
    }
  } catch (error) {
    self.postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
      aborted: false,
    });
  }
};
