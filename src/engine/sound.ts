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
  wrong(enabled: boolean, funny = false) {
    if (!enabled) return;
    if (funny) {
      // Comical "womp-womp-waaaah" sad trombone!
      playTone(311.13, 0.16, 'sawtooth', 0.08, 0);
      playTone(293.66, 0.16, 'sawtooth', 0.08, 0.16);
      playTone(277.18, 0.16, 'sawtooth', 0.08, 0.32);
      playTone(261.63, 0.36, 'sawtooth', 0.09, 0.48);
      return;
    }
    playTone(210, 0.16, 'sawtooth', 0.1, 0);
    playTone(155, 0.24, 'sawtooth', 0.1, 0.12);
  },
  boing(enabled: boolean) {
    if (!enabled) return;
    const ctx = getCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(620, ctx.currentTime + 0.12);
    osc.frequency.exponentialRampToValueAtTime(340, ctx.currentTime + 0.22);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.11, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.25);
  },
  captureAttack(enabled: boolean, piece: 'p' | 'n' | 'b' | 'r' | 'q' | 'k') {
    if (!enabled) return;
    const ctx = getCtx();
    if (!ctx) return;

    switch (piece) {
      case 'p': {
        // Cartoon punch "POW!" — sharp snap + low thud
        playTone(190, 0.09, 'sawtooth', 0.14, 0);
        playTone(95, 0.14, 'triangle', 0.16, 0.02);
        playTone(520, 0.07, 'square', 0.06, 0.05);
        break;
      }
      case 'n': {
        // Horse kick "COICE!" — heavy hoof thud + flying slide whistle!
        playTone(115, 0.12, 'sawtooth', 0.16, 0);
        playTone(75, 0.14, 'triangle', 0.18, 0.02);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(340, ctx.currentTime + 0.07);
        osc.frequency.exponentialRampToValueAtTime(980, ctx.currentTime + 0.32);
        gain.gain.setValueAtTime(0.0001, ctx.currentTime + 0.07);
        gain.gain.exponentialRampToValueAtTime(0.1, ctx.currentTime + 0.1);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.34);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + 0.07);
        osc.stop(ctx.currentTime + 0.36);
        break;
      }
      case 'b': {
        // Electric "ZAP!" — rapid pitch crackle
        playTone(880, 0.05, 'sawtooth', 0.09, 0);
        playTone(1240, 0.05, 'square', 0.08, 0.045);
        playTone(620, 0.06, 'sawtooth', 0.09, 0.09);
        playTone(1480, 0.08, 'sawtooth', 0.07, 0.14);
        break;
      }
      case 'r': {
        // Castle wall "SMASH!" — deep heavy bass slam
        playTone(130, 0.12, 'sawtooth', 0.15, 0);
        playTone(68, 0.26, 'triangle', 0.22, 0.03);
        playTone(48, 0.28, 'sine', 0.18, 0.06);
        break;
      }
      case 'q': {
        // Royal "BOOM!" — sparkling chord + dramatic boom
        playTone(105, 0.22, 'triangle', 0.18, 0);
        playTone(587.33, 0.11, 'sine', 0.1, 0.04);
        playTone(783.99, 0.12, 'sine', 0.1, 0.1);
        playTone(1046.5, 0.18, 'sine', 0.11, 0.16);
        break;
      }
      case 'k': {
        // Classic cartoon "BONK!"
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(210, ctx.currentTime + 0.14);
        gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.2);
        break;
      }
    }
  },
  combo(enabled: boolean, count: number) {
    if (!enabled) return;
    // Fighting-game arcade power-chord announcer fanfare!
    const pitchBoost = Math.min(4, Math.max(0, count - 3)) * 45;
    playTone(110, 0.24, 'sawtooth', 0.13, 0);
    playTone(440 + pitchBoost, 0.12, 'sawtooth', 0.11, 0.02);
    playTone(554.37 + pitchBoost, 0.12, 'sawtooth', 0.11, 0.1);
    playTone(659.25 + pitchBoost, 0.14, 'sawtooth', 0.12, 0.18);
    playTone(880 + pitchBoost, 0.34, 'triangle', 0.16, 0.26);
    playTone(1108.73 + pitchBoost, 0.32, 'sine', 0.1, 0.28);
  },
  matchStart(enabled: boolean) {
    if (!enabled) return;
    // Arcade "READY... FIGHT!" countdown beeps + energetic launch chord!
    playTone(440, 0.12, 'triangle', 0.11, 0.05);
    playTone(554.37, 0.12, 'triangle', 0.11, 0.42);
    // Launch slam right at "VALENDO!" (~780ms)
    playTone(130.81, 0.28, 'sawtooth', 0.12, 0.78);
    playTone(523.25, 0.26, 'triangle', 0.14, 0.78);
    playTone(659.25, 0.28, 'triangle', 0.13, 0.82);
    playTone(783.99, 0.38, 'sine', 0.14, 0.86);
  },
  drown(enabled: boolean) {
    if (!enabled) return;
    // Cartoon underwater bubbling glub-glub sound
    playTone(260, 0.11, 'sine', 0.12, 0);
    playTone(390, 0.09, 'sine', 0.11, 0.11);
    playTone(220, 0.12, 'sine', 0.12, 0.22);
    playTone(340, 0.09, 'sine', 0.11, 0.35);
    playTone(180, 0.18, 'sine', 0.12, 0.46);
    playTone(280, 0.12, 'sine', 0.1, 0.62);
  },
  checkmateKO(enabled: boolean) {
    if (!enabled) return;
    // Cartoon laser/blaster pew-pew + K.O. boom + victory sting!
    playTone(920, 0.08, 'sawtooth', 0.1, 0);
    playTone(420, 0.1, 'sawtooth', 0.1, 0.07);
    playTone(880, 0.08, 'sawtooth', 0.1, 0.18);
    playTone(360, 0.1, 'sawtooth', 0.1, 0.25);
    playTone(95, 0.32, 'triangle', 0.2, 0.35);
    playTone(523.25, 0.14, 'triangle', 0.12, 0.48);
    playTone(659.25, 0.14, 'triangle', 0.12, 0.6);
    playTone(783.99, 0.32, 'triangle', 0.14, 0.72);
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
