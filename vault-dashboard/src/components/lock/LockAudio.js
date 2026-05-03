import { Howl, Howler } from 'howler';

/**
 * Singleton audio manager. All sounds are gated behind the first user gesture
 * so the browser autoplay policy never blocks them.
 *
 * The MP3 files referenced below should live in src/assets/sounds/. If they
 * are missing, calls become no-ops — we don't want a missing asset to break
 * the unlock sequence.
 */

let unlocked = false;
let initialized = false;
let sounds = {};

// Use a try/catch around the imports so the app still mounts on a fresh clone
// where the audio files may not yet exist.
async function loadSounds() {
  if (initialized) return;
  initialized = true;

  const make = (src) =>
    new Howl({
      src: [src],
      format: ['wav'],
      volume: 0.6,
      preload: true,
      onloaderror: () => {
        // missing file — leave the entry as null so play() becomes a no-op
        sounds[src] = null;
      },
    });

  try {
    const tickUrl = (await import('../../assets/sounds/lock_tick.wav')).default;
    const unlockUrl = (await import('../../assets/sounds/lock_unlock.wav')).default;
    const deniedUrl = (await import('../../assets/sounds/lock_denied.wav')).default;
    sounds = {
      tick: make(tickUrl),
      unlock: make(unlockUrl),
      denied: make(deniedUrl),
    };
  } catch {
    sounds = {};
  }
}

const ensureUnlocked = () => {
  if (unlocked) return;
  const handler = () => {
    unlocked = true;
    if (Howler && Howler.ctx && typeof Howler.ctx.resume === 'function') {
      Howler.ctx.resume().catch(() => {});
    }
    loadSounds();
    window.removeEventListener('mousedown', handler);
    window.removeEventListener('keydown', handler);
    window.removeEventListener('touchstart', handler);
  };
  window.addEventListener('mousedown', handler);
  window.addEventListener('keydown', handler);
  window.addEventListener('touchstart', handler);
};

if (typeof window !== 'undefined') {
  ensureUnlocked();
}

const safePlay = (key) => {
  if (!unlocked) return;
  const s = sounds[key];
  if (s && typeof s.play === 'function') {
    try { s.play(); } catch { /* swallow */ }
  }
};

export const playTick = () => safePlay('tick');
export const playUnlock = () => safePlay('unlock');
export const playDenied = () => safePlay('denied');

export default { playTick, playUnlock, playDenied };
