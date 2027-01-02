export const SOUND_THEMES = [
  { key: 'default', label: 'Default' },
  { key: 'glass', label: 'Glass' },
  { key: 'soft', label: 'Soft' },
];

export const SOUND_EVENTS = [
  { key: 'capture', label: 'Capture' },
  { key: 'castle', label: 'Castle' },
  { key: 'start', label: 'Game Start' },
  { key: 'end', label: 'Game End' },
  { key: 'check', label: 'Move Check' },
  { key: 'opponent', label: 'Move Opponent' },
  { key: 'self', label: 'Move Self' },
  { key: 'premove', label: 'Premove' },
  { key: 'promote', label: 'Promote' },
  { key: 'illegal', label: 'Illegal Move' },
];

// Each note contains its frequency, ending frequency, duration and start offset.
const NOTES = {
  capture: [[260, 135, 0.10, 0], [185, 110, 0.07, 0.035]],
  castle: [[300, 280, 0.07, 0], [390, 350, 0.09, 0.07]],
  start: [[330, 330, 0.09, 0], [440, 440, 0.10, 0.08], [660, 660, 0.15, 0.16]],
  end: [[440, 420, 0.13, 0], [330, 310, 0.18, 0.12], [220, 210, 0.20, 0.25]],
  check: [[650, 540, 0.12, 0], [780, 680, 0.13, 0.09]],
  opponent: [[275, 245, 0.085, 0]],
  self: [[385, 340, 0.075, 0]],
  premove: [[480, 420, 0.055, 0], [480, 420, 0.055, 0.07]],
  promote: [[390, 390, 0.08, 0], [520, 520, 0.09, 0.075], [780, 780, 0.16, 0.15]],
  illegal: [[180, 135, 0.08, 0], [140, 105, 0.11, 0.075]],
};

const VOICES = {
  default: { wave: 'triangle', pitch: 1, length: 1, attack: 0.006, overtone: 0.12 },
  glass: { wave: 'sine', pitch: 1.45, length: 1.35, attack: 0.003, overtone: 0.35 },
  soft: { wave: 'sine', pitch: 0.78, length: 0.85, attack: 0.018, overtone: 0.03 },
};

let audioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx || audioCtx.state === 'closed') audioCtx = new AudioContextClass();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

export function getMoveSound(move, { opponent = false, gameOver = false } = {}) {
  if (gameOver) return 'end';
  const san = typeof move === 'string' ? move : move?.san || '';
  if (move?.promotion || san.includes('=')) return 'promote';
  if (san.includes('+') || san.includes('#')) return 'check';
  if (/^(O|0)-(O|0)/.test(san)) return 'castle';
  if (move?.captured || san.includes('x')) return 'capture';
  return opponent ? 'opponent' : 'self';
}

export function playChessSound(kind, enabled = true, volume = 80, theme = 'default') {
  if (!enabled) return;
  const level = Number(volume);
  const volumeScale = Number.isFinite(level) ? Math.max(0, Math.min(100, level)) / 100 : 0.8;
  const notes = NOTES[kind === 'move' ? 'self' : kind];
  if (!volumeScale || !notes) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const voice = Object.hasOwn(VOICES, theme) ? VOICES[theme] : VOICES.default;
  const start = ctx.currentTime + 0.005;
  for (const [frequency, endFrequency, duration, offset] of notes) {
    const at = start + offset * voice.length;
    const end = at + duration * voice.length;
    for (const [harmonic, strength] of [[1, 1], [2, voice.overtone]]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = voice.wave;
      osc.frequency.setValueAtTime(frequency * voice.pitch * harmonic, at);
      osc.frequency.exponentialRampToValueAtTime(endFrequency * voice.pitch * harmonic, end);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.12 * volumeScale * strength, at + Math.min(voice.attack, (end - at) / 2));
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
      osc.start(at);
      osc.stop(end);
    }
  }
}
