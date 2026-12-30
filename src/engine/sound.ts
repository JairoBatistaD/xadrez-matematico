let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.12,
  delay = 0
) {
  const ctx = getCtx();
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);

  gain.gain.setValueAtTime(0.0001, ctx.currentTime + delay);
  gain.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + delay + 0.015);
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    ctx.currentTime + delay + duration
  );

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + delay);
  osc.stop(ctx.currentTime + delay + duration + 0.02);
}

export const soundFx = {
  move(enabled: boolean) {
    if (!enabled) return;
    playTone(220, 0.07, 'triangle', 0.14);
    playTone(165, 0.05, 'sine', 0.08, 0.02);
  },
  capture(enabled: boolean) {
    if (!enabled) return;
    playTone(145, 0.1, 'sawtooth', 0.11);
    playTone(95, 0.12, 'triangle', 0.14, 0.02);
  },
  correct(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 0.11, 'sine', 0.11, 0);
    playTone(659.25, 0.16, 'sine', 0.12, 0.08);
  },
  wrong(enabled: boolean) {
    if (!enabled) return;
    playTone(210, 0.16, 'sawtooth', 0.1, 0);
    playTone(155, 0.24, 'sawtooth', 0.1, 0.12);
  },
  check(enabled: boolean) {
    if (!enabled) return;
    playTone(440, 0.1, 'triangle', 0.12, 0);
    playTone(587.33, 0.16, 'triangle', 0.12, 0.09);
  },
  gameOver(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 0.14, 'triangle', 0.12, 0);
    playTone(659.25, 0.14, 'triangle', 0.12, 0.12);
    playTone(783.99, 0.28, 'triangle', 0.14, 0.24);
  },
  tick(enabled: boolean) {
    if (!enabled) return;
    playTone(880, 0.035, 'sine', 0.05, 0);
  },
};
