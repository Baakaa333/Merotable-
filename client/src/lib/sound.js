/** Plays short notification sounds via WebAudio (no audio asset needed). */
let ctx = null;
let unlocked = false;
const listeners = new Set();

export const isSoundUnlocked = () => unlocked;
export const onSoundUnlock = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

function getCtx() {
  if (!ctx) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  return ctx;
}

/** Browsers require a user gesture before audio can play. */
export function unlockAudio() {
  const c = getCtx();
  if (!c) return;
  const done = () => {
    if (!unlocked) {
      unlocked = true;
      listeners.forEach((fn) => fn(true));
    }
  };
  if (c.state === 'suspended') c.resume().then(done).catch(() => {});
  else done();
}

if (typeof window !== 'undefined') {
  const handler = () => {
    unlockAudio();
    window.removeEventListener('pointerdown', handler);
    window.removeEventListener('keydown', handler);
  };
  window.addEventListener('pointerdown', handler);
  window.addEventListener('keydown', handler);
}

function tone(freq, start, duration, volume = 0.25, type = 'sine') {
  const c = getCtx();
  if (!c) return;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, c.currentTime + start);
  gain.gain.exponentialRampToValueAtTime(volume, c.currentTime + start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + duration);
  osc.connect(gain).connect(c.destination);
  osc.start(c.currentTime + start);
  osc.stop(c.currentTime + start + duration + 0.05);
}

/** Pleasant two-note chime for new kitchen orders. */
export function playChime() {
  const c = getCtx();
  if (!c || c.state !== 'running') return;
  tone(880, 0, 0.5);
  tone(1318.5, 0.18, 0.7);
}

/** More urgent triple beep for staff calls. */
export function playAlert() {
  const c = getCtx();
  if (!c || c.state !== 'running') return;
  tone(988, 0, 0.18, 0.3, 'triangle');
  tone(988, 0.25, 0.18, 0.3, 'triangle');
  tone(1175, 0.5, 0.35, 0.3, 'triangle');
}
