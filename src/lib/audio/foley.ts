import type { FoleyEventName } from '@/lib/contracts/components';
import { useExperienceStore } from '@/stores/experience-store';

type AudioContextConstructor = typeof AudioContext;

let sharedAudioContext: AudioContext | null = null;
let sharedMasterGain: GainNode | null = null;
let lastHoverTimestamp = 0;

const HOVER_COOLDOWN_MS = 45;

function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & {
    AudioContext?: AudioContextConstructor;
    webkitAudioContext?: AudioContextConstructor;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? globalThis.AudioContext ?? null;
}

function getAudioNodes(): { ctx: AudioContext; master: GainNode } | null {
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;

  try {
    if (!sharedAudioContext) {
      sharedAudioContext = new Ctor();
      const compressor = sharedAudioContext.createDynamicsCompressor();
      compressor.threshold.value = -18;
      compressor.knee.value = 12;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.15;

      sharedMasterGain = sharedAudioContext.createGain();
      sharedMasterGain.gain.value = 0.72;
      sharedMasterGain.connect(compressor);
      compressor.connect(sharedAudioContext.destination);
    }

    if (sharedAudioContext.state === 'suspended') {
      void sharedAudioContext.resume().catch(() => {});
    }

    if (!sharedMasterGain) return null;
    return { ctx: sharedAudioContext, master: sharedMasterGain };
  } catch {
    return null;
  }
}

interface ToneOptions {
  type: OscillatorType;
  freqStart: number;
  freqEnd?: number;
  startOffset?: number;
  attack?: number;
  decay: number;
  gain: number;
  filterFreq?: number;
  filterQ?: number;
}

function scheduleTone(ctx: AudioContext, destination: AudioNode, opts: ToneOptions): void {
  const startTime = ctx.currentTime + (opts.startOffset ?? 0);
  const attack = opts.attack ?? 0.004;
  const stopTime = startTime + attack + opts.decay + 0.02;

  const osc = ctx.createOscillator();
  const env = ctx.createGain();

  osc.type = opts.type;
  osc.frequency.setValueAtTime(Math.max(20, opts.freqStart), startTime);
  if (opts.freqEnd !== undefined && opts.freqEnd !== opts.freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), startTime + attack + opts.decay);
  }

  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.exponentialRampToValueAtTime(Math.max(0.0002, opts.gain), startTime + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + attack + opts.decay);

  if (opts.filterFreq !== undefined) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(opts.filterFreq, startTime);
    filter.Q.value = opts.filterQ ?? 1.2;
    osc.connect(filter);
    filter.connect(env);
  } else {
    osc.connect(env);
  }

  env.connect(destination);
  osc.onended = () => {
    osc.disconnect();
    env.disconnect();
  };

  osc.start(startTime);
  osc.stop(stopTime);
}

/**
 * Resume or initialize the shared Web Audio context on user gesture.
 */
export function unlockAudio(): void {
  if (!useExperienceStore.getState().soundEnabled) return;
  getAudioNodes();
}

/**
 * Opt-in Web Audio API procedural synthesizer producing subtle editorial-tech micro-sounds.
 * Off by default (`useExperienceStore.getState().soundEnabled === false`).
 */
export function playFoley(event: FoleyEventName): void {
  if (typeof window === 'undefined') return;
  if (!useExperienceStore.getState().soundEnabled) return;

  if (event === 'hover') {
    const now = performance.now();
    if (now - lastHoverTimestamp < HOVER_COOLDOWN_MS) return;
    lastHoverTimestamp = now;
  }

  const nodes = getAudioNodes();
  if (!nodes) return;

  const { ctx, master } = nodes;

  switch (event) {
    case 'hover': {
      scheduleTone(ctx, master, {
        type: 'sine',
        freqStart: 1760,
        freqEnd: 2320,
        attack: 0.002,
        decay: 0.018,
        gain: 0.016,
        filterFreq: 3200,
      });
      break;
    }

    case 'click': {
      scheduleTone(ctx, master, {
        type: 'triangle',
        freqStart: 920,
        freqEnd: 340,
        attack: 0.0015,
        decay: 0.028,
        gain: 0.038,
        filterFreq: 2400,
        filterQ: 1.8,
      });
      break;
    }

    case 'persona-shift': {
      // Warm editorial suspended ninth chord (D4 - A4 - E5)
      const chord: Array<{ freq: number; offset: number; gain: number }> = [
        { freq: 293.66, offset: 0, gain: 0.026 },
        { freq: 440.0, offset: 0.024, gain: 0.022 },
        { freq: 659.25, offset: 0.052, gain: 0.018 },
      ];
      for (const note of chord) {
        scheduleTone(ctx, master, {
          type: 'sine',
          freqStart: note.freq,
          freqEnd: note.freq * 1.005,
          startOffset: note.offset,
          attack: 0.018,
          decay: 0.28,
          gain: note.gain,
          filterFreq: 1650,
          filterQ: 0.9,
        });
      }
      break;
    }

    case 'shockwave': {
      // Sub-bass kinetic pulse + damped harmonic transient
      scheduleTone(ctx, master, {
        type: 'sine',
        freqStart: 118,
        freqEnd: 38,
        attack: 0.005,
        decay: 0.28,
        gain: 0.075,
        filterFreq: 280,
      });
      scheduleTone(ctx, master, {
        type: 'triangle',
        freqStart: 240,
        freqEnd: 82,
        attack: 0.003,
        decay: 0.14,
        gain: 0.03,
        filterFreq: 520,
      });
      break;
    }

    case 'palette-open': {
      scheduleTone(ctx, master, {
        type: 'sine',
        freqStart: 523.25,
        freqEnd: 783.99,
        attack: 0.004,
        decay: 0.075,
        gain: 0.028,
        filterFreq: 2200,
      });
      break;
    }

    case 'palette-select': {
      scheduleTone(ctx, master, {
        type: 'triangle',
        freqStart: 659.25,
        freqEnd: 987.77,
        attack: 0.002,
        decay: 0.06,
        gain: 0.032,
        filterFreq: 2600,
      });
      break;
    }

    case 'voxel-snap': {
      // Crisp quantized digital detent
      scheduleTone(ctx, master, {
        type: 'square',
        freqStart: 640,
        freqEnd: 960,
        attack: 0.001,
        decay: 0.022,
        gain: 0.026,
        filterFreq: 2100,
        filterQ: 2.2,
      });
      break;
    }

    case 'chat-open': {
      scheduleTone(ctx, master, {
        type: 'triangle',
        freqStart: 392.0,
        freqEnd: 587.33,
        attack: 0.01,
        decay: 0.12,
        gain: 0.024,
        filterFreq: 1400,
      });
      break;
    }

    case 'chat-message': {
      scheduleTone(ctx, master, {
        type: 'sine',
        freqStart: 587.33,
        freqEnd: 880.0,
        attack: 0.006,
        decay: 0.095,
        gain: 0.024,
        filterFreq: 2000,
      });
      break;
    }
  }
}
