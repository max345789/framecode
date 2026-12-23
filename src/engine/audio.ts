import { ASPECTS, clamp, rng, type AspectId } from './runtime';

export interface ToneOptions {
  type?: OscillatorType;
  gain?: number;
  attack?: number;
  release?: number;
  glideTo?: number;
  pan?: number;
}

export interface NoiseOptions {
  gain?: number;
  attack?: number;
  release?: number;
  filter?: number;
  q?: number;
  pan?: number;
}

export interface AudioBuilder {
  tone: (freq: number, start: number, duration: number, opts?: ToneOptions) => void;
  noise: (start: number, duration: number, opts?: NoiseOptions) => void;
}

export interface SoundtrackEnv {
  duration: number;
  fps: number;
  aspect: AspectId;
  width: number;
  height: number;
}

export type SoundtrackRunner = (audio: AudioBuilder, env: SoundtrackEnv) => void;

export function compileSoundtrack(code: string): SoundtrackRunner | null {
  try {
    const fn = new Function(
      'audio',
      'env',
      'clamp',
      'rng',
      'TAU',
      `"use strict";\n${code}\n;if (typeof soundtrack === "function") { soundtrack(audio, env); return true; }\nreturn false;`,
    ) as (
      audio: AudioBuilder,
      env: SoundtrackEnv,
      c: typeof clamp,
      r: typeof rng,
      tau: number,
    ) => boolean;

    // Quick probe with a no-op builder to see if soundtrack is defined.
    const noop: AudioBuilder = { tone: () => {}, noise: () => {} };
    const hasSoundtrack = fn(noop, { duration: 1, fps: 30, aspect: '16:9', width: 1920, height: 1080 }, clamp, rng, Math.PI * 2);
    if (!hasSoundtrack) return null;

    return (audio, env) => {
      fn(audio, env, clamp, rng, Math.PI * 2);
    };
  } catch {
    return null;
  }
}

export async function renderSoundtrackBuffer(
  runner: SoundtrackRunner,
  duration: number,
  fps: number,
  aspect: AspectId,
  sampleRate = 48_000,
): Promise<AudioBuffer | null> {
  if (typeof OfflineAudioContext === 'undefined') return null;
  const totalSamples = Math.max(1, Math.ceil(duration * sampleRate));
  const ctx = new OfflineAudioContext(2, totalSamples, sampleRate);
  const master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.destination);

  const noiseRandom = rng(9001);
  const noiseBuf = ctx.createBuffer(1, sampleRate * 2, sampleRate);
  const noiseData = noiseBuf.getChannelData(0);
  for (let i = 0; i < noiseData.length; i++) {
    noiseData[i] = noiseRandom() * 2 - 1;
  }

  const builder: AudioBuilder = {
    tone(freq, start, dur, opts = {}) {
      if (!Number.isFinite(freq) || freq <= 0 || dur <= 0) return;
      const t0 = Math.max(0, start);
      const t1 = Math.min(duration, t0 + dur);
      if (t1 <= t0) return;

      const osc = ctx.createOscillator();
      osc.type = opts.type ?? 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (opts.glideTo && opts.glideTo > 0) {
        osc.frequency.exponentialRampToValueAtTime(opts.glideTo, t1);
      }

      const env = ctx.createGain();
      const peak = clamp(opts.gain ?? 0.25, 0, 1);
      const attack = Math.min((t1 - t0) * 0.45, Math.max(0.004, opts.attack ?? 0.015));
      const release = Math.min((t1 - t0) * 0.5, Math.max(0.01, opts.release ?? 0.08));
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(peak, t0 + attack);
      env.gain.setValueAtTime(peak, Math.max(t0 + attack, t1 - release));
      env.gain.exponentialRampToValueAtTime(0.0001, t1);

      const panner = ctx.createStereoPanner();
      panner.pan.value = clamp(opts.pan ?? 0, -1, 1);

      osc.connect(env);
      env.connect(panner);
      panner.connect(master);

      osc.start(t0);
      osc.stop(t1 + 0.01);
    },

    noise(start, dur, opts = {}) {
      if (dur <= 0) return;
      const t0 = Math.max(0, start);
      const t1 = Math.min(duration, t0 + dur);
      if (t1 <= t0) return;

      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = clamp(opts.filter ?? 1200, 40, 18000);
      filter.Q.value = clamp(opts.q ?? 1.2, 0.1, 20);

      const env = ctx.createGain();
      const peak = clamp(opts.gain ?? 0.15, 0, 1);
      const attack = Math.min((t1 - t0) * 0.45, Math.max(0.004, opts.attack ?? 0.01));
      const release = Math.min((t1 - t0) * 0.5, Math.max(0.01, opts.release ?? 0.06));
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(peak, t0 + attack);
      env.gain.setValueAtTime(peak, Math.max(t0 + attack, t1 - release));
      env.gain.exponentialRampToValueAtTime(0.0001, t1);

      const panner = ctx.createStereoPanner();
      panner.pan.value = clamp(opts.pan ?? 0, -1, 1);

      src.connect(filter);
      filter.connect(env);
      env.connect(panner);
      panner.connect(master);

      src.start(t0);
      src.stop(t1 + 0.01);
    },
  };

  const info = ASPECTS[aspect];
  runner(builder, {
    duration,
    fps,
    aspect,
    width: info.width,
    height: info.height,
  });

  return ctx.startRendering();
}

export function sliceAudioBuffer(buffer: AudioBuffer, startTime: number, endTime: number): AudioBuffer {
  const sr = buffer.sampleRate;
  const startSample = Math.max(0, Math.floor(startTime * sr));
  const endSample = Math.min(buffer.length, Math.max(startSample + 1, Math.floor(endTime * sr)));
  const length = endSample - startSample;
  const sliced = new AudioBuffer({
    numberOfChannels: buffer.numberOfChannels,
    length,
    sampleRate: sr,
  });
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const src = buffer.getChannelData(ch);
    sliced.copyToChannel(src.subarray(startSample, endSample), ch);
  }
  return sliced;
}
