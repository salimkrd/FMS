import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  evaluateCubicBezierProgress,
  playWheelPegTick,
  playWheelRevealChime,
  playWheelSpinStart,
  primeWheelAudio,
} from '@/lib/wheelSound';

describe('Green Room Fortune Wheel Sound Synthesizer', () => {
  it('evaluates cubic-bezier(0.08, 0.72, 0.12, 1) smoothly from 0 to 1 with fast initial spin and slow tail', () => {
    expect(evaluateCubicBezierProgress(0)).toBe(0);
    expect(evaluateCubicBezierProgress(1)).toBe(1);

    const early = evaluateCubicBezierProgress(0.2);
    const mid = evaluateCubicBezierProgress(0.5);
    const late = evaluateCubicBezierProgress(0.85);

    expect(early).toBeGreaterThan(0.5); // rapid spin start
    expect(mid).toBeGreaterThan(early);
    expect(late).toBeGreaterThan(mid);
    expect(late).toBeLessThan(1);
  });

  it('safely handles SSR/Node environments where AudioContext is unavailable', () => {
    expect(() => primeWheelAudio()).not.toThrow();
    expect(primeWheelAudio()).toBeNull();
  });

  it('invokes Web Audio oscillator/filter nodes cleanly when an AudioContext stub is provided', () => {
    let startedCount = 0;
    const fakeParam = {
      setValueAtTime: () => {},
      linearRampToValueAtTime: () => {},
      exponentialRampToValueAtTime: () => {},
    };
    const fakeCtx = {
      currentTime: 1,
      destination: {},
      createOscillator: () => ({
        type: 'sine',
        frequency: fakeParam,
        connect: () => {},
        start: () => {
          startedCount += 1;
        },
        stop: () => {},
      }),
      createGain: () => ({
        gain: fakeParam,
        connect: () => {},
      }),
      createBiquadFilter: () => ({
        type: 'bandpass',
        frequency: fakeParam,
        Q: fakeParam,
        connect: () => {},
      }),
    } as unknown as AudioContext;

    playWheelSpinStart(fakeCtx);
    playWheelPegTick(fakeCtx, 0.4);
    playWheelRevealChime(fakeCtx);

    expect(startedCount).toBe(6); // 1 launch + 1 peg tick + 4 chime notes
  });

  it('wires wheel sound priming and mute toggle into Green Room check-in and reveal modal', () => {
    const root = process.cwd();
    const revealSrc = fs.readFileSync(path.join(root, 'src/components/domain/GreenRoomCodeReveal.tsx'), 'utf8');
    expect(revealSrc).toContain('playWheelPegTick');
    expect(revealSrc).toContain('playWheelRevealChime');
    expect(revealSrc).toContain('Mute spin sound');

    const greenRoomSrc = fs.readFileSync(path.join(root, 'src/app/admin/green-room/page.tsx'), 'utf8');
    expect(greenRoomSrc).toContain('primeWheelAudio');
  });
});
