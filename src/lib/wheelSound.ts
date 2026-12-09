/**
 * Browser-native Web Audio synthesizer for the Green Room Fortune Wheel.
 * Generates zero-asset, zero-latency mechanical peg ticks synchronized with the
 * wheel's CSS cubic-bezier deceleration curve, a launch shimmer, and a reveal chime.
 */

let sharedAudioContext: AudioContext | null = null;

function getAudioContextConstructor(): (typeof AudioContext) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext || win.webkitAudioContext || null;
}

/**
 * Creates or resumes the shared AudioContext. Should be called synchronously inside
 * a user gesture handler (e.g. clicking "Check In") so browser autoplay policies allow sound.
 */
export function primeWheelAudio(): AudioContext | null {
  const AudioCtx = getAudioContextConstructor();
  if (!AudioCtx) return null;

  try {
    if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
      sharedAudioContext = new AudioCtx();
    }
    if (sharedAudioContext.state === 'suspended') {
      void sharedAudioContext.resume().catch(() => {});
    }
    return sharedAudioContext;
  } catch {
    return null;
  }
}

/**
 * Evaluates a cubic-bezier(x1, y1, x2, y2) easing curve at normalized time `t` in [0, 1].
 * Matches CSS `transition-timing-function` so peg ticks align with visual divider crossings.
 */
export function evaluateCubicBezierProgress(
  t: number,
  x1 = 0.08,
  y1 = 0.72,
  x2 = 0.12,
  y2 = 1
): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;

  const sampleCurve = (p1: number, p2: number, u: number) => {
    const inv = 1 - u;
    return 3 * inv * inv * u * p1 + 3 * inv * u * u * p2 + u * u * u;
  };

  const sampleDerivativeX = (u: number) => {
    const inv = 1 - u;
    return 3 * inv * inv * x1 + 6 * inv * u * (x2 - x1) + 3 * u * u * (1 - x2);
  };

  // Newton-Raphson refinement followed by binary search fallback
  let u = t;
  for (let i = 0; i < 6; i += 1) {
    const err = sampleCurve(x1, x2, u) - t;
    if (Math.abs(err) < 1e-5) break;
    const dx = sampleDerivativeX(u);
    if (Math.abs(dx) < 1e-5) break;
    u -= err / dx;
  }

  if (u < 0 || u > 1 || Number.isNaN(u)) {
    let lo = 0;
    let hi = 1;
    u = t;
    for (let i = 0; i < 12; i += 1) {
      const x = sampleCurve(x1, x2, u);
      if (Math.abs(x - t) < 1e-5) break;
      if (t > x) lo = u;
      else hi = u;
      u = (lo + hi) * 0.5;
    }
  }

  return Math.min(1, Math.max(0, sampleCurve(y1, y2, u)));
}

/** Crisp mechanical wooden/acrylic peg click as a divider passes the top pointer. */
export function playWheelPegTick(ctx: AudioContext, progress: number): void {
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    // Slightly lower, weightier pitch as the wheel slows down near the target
    const startFreq = 1180 - progress * 340;
    const endFreq = 320 - progress * 90;
    const volume = 0.13 + progress * 0.06;

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(120, endFreq), now + 0.028);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400 - progress * 450, now);
    filter.Q.setValueAtTime(1.8, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.0025);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.036);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.04);
  } catch {
    // Ignore audio node errors when output device is unavailable
  }
}

/** Subtle rising launch chime right as the wheel begins spinning. */
export function playWheelSpinStart(ctx: AudioContext): void {
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.19);
  } catch {
    // Ignore audio errors
  }
}

/** Celebratory ascending major triad chime when the wheel lands on the Code Letter. */
export function playWheelRevealChime(ctx: AudioContext): void {
  try {
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 - E5 - G5 - C6

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.065;
      const duration = idx === notes.length - 1 ? 0.45 : 0.22;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = idx === notes.length - 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(idx === notes.length - 1 ? 0.16 : 0.11, start + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + duration + 0.02);
    });
  } catch {
    // Ignore audio errors
  }
}
