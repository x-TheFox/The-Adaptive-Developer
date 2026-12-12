// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { playFoley } from './foley';
import { useExperienceStore } from '@/stores/experience-store';
import type { FoleyEventName } from '@/lib/contracts/components';

const ALL_FOLEY_EVENTS: FoleyEventName[] = [
  'hover',
  'click',
  'persona-shift',
  'shockwave',
  'palette-open',
  'palette-select',
  'voxel-snap',
  'chat-open',
  'chat-message',
];

describe('playFoley', () => {
  beforeEach(() => {
    useExperienceStore.setState({ soundEnabled: false });
  });

  it('does not instantiate AudioContext when soundEnabled is false', () => {
    const audioSpy = vi.fn();
    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      writable: true,
      value: audioSpy,
    });

    for (const evt of ALL_FOLEY_EVENTS) {
      playFoley(evt);
    }

    expect(audioSpy).not.toHaveBeenCalled();
  });

  it('plays all 9 FoleyEventName micro-sounds safely when soundEnabled is true', () => {
    const startSpy = vi.fn();
    const stopSpy = vi.fn();
    const connectSpy = vi.fn();

    class MockAudioContext {
      state = 'running';
      currentTime = 0;
      destination = {};
      resume = vi.fn().mockResolvedValue(undefined);
      createDynamicsCompressor = () => ({
        threshold: { value: 0 },
        knee: { value: 0 },
        ratio: { value: 0 },
        attack: { value: 0 },
        release: { value: 0 },
        connect: connectSpy,
      });
      createGain = () => ({
        gain: {
          value: 1,
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: connectSpy,
        disconnect: vi.fn(),
      });
      createOscillator = () => ({
        type: 'sine',
        frequency: {
          value: 440,
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: connectSpy,
        disconnect: vi.fn(),
        start: startSpy,
        stop: stopSpy,
        onended: null,
      });
      createBiquadFilter = () => ({
        type: 'lowpass',
        frequency: { setValueAtTime: vi.fn() },
        Q: { value: 1 },
        connect: connectSpy,
      });
    }

    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      writable: true,
      value: MockAudioContext,
    });

    useExperienceStore.getState().setSoundEnabled(true);

    for (const evt of ALL_FOLEY_EVENTS) {
      expect(() => playFoley(evt)).not.toThrow();
    }

    // 9 events, where 'persona-shift' schedules 3 chord voices & 'shockwave' schedules 2
    expect(startSpy).toHaveBeenCalledTimes(12);
    expect(stopSpy).toHaveBeenCalledTimes(12);
  });
});
