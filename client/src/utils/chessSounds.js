let audioCtx = null;

function getCtx() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, durationMs, type = 'sine', gainVal = 0.08) {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(gainVal, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + durationMs / 1000);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationMs / 1000);
}

export function playChessSound(kind, enabled = true) {
  if (!enabled) return;
  switch (kind) {
    case 'capture':
      playTone(220, 90, 'triangle', 0.12);
      break;
    case 'check':
      playTone(540, 140, 'sawtooth', 0.08);
      break;
    case 'end':
      playTone(440, 120, 'sine', 0.1);
      setTimeout(() => playTone(330, 180, 'sine', 0.1), 110);
      break;
    case 'move':
    default:
      playTone(320, 65, 'sine', 0.08);
      break;
  }
}
