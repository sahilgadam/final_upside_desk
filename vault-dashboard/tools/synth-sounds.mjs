// Generates the three lock sound effects as 16-bit mono WAV files.
// Run with: node tools/synth-sounds.mjs
//
// These are synthesized — functional approximations of mechanical foley.
// Swap with real recordings from freesound.org any time and update the
// imports in src/components/lock/LockAudio.js to match.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SR = 44100;

function writeWav(filename, samples) {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + samples.length * 2, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);          // PCM
  buf.writeUInt16LE(1, 22);          // mono
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);     // byte rate
  buf.writeUInt16LE(2, 32);          // block align
  buf.writeUInt16LE(16, 34);         // bits per sample
  buf.write('data', 36);
  buf.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(s * 32760), 44 + i * 2);
  }
  fs.writeFileSync(filename, buf);
}

const noise = () => Math.random() * 2 - 1;
const square = (t, f) => (Math.sin(2 * Math.PI * f * t) >= 0 ? 1 : -1);

// Soft anti-click fade so playback never starts on a hard transient.
function applyEnvelopeEdges(out, fadeIn = 0.001, fadeOut = 0.005) {
  const fi = Math.floor(fadeIn * SR);
  const fo = Math.floor(fadeOut * SR);
  for (let i = 0; i < fi; i++) out[i] *= i / fi;
  for (let i = 0; i < fo; i++) out[out.length - 1 - i] *= i / fo;
  return out;
}

// === lock_tick — short metallic click (~150ms) =======================
function makeTick() {
  const dur = 0.15;
  const N = Math.floor(SR * dur);
  const out = new Float32Array(N);
  let prev = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const raw = noise();
    const hp = raw - prev * 0.85; // crude high-pass
    prev = raw;
    const env = Math.exp(-t / 0.012);
    const res = Math.sin(2 * Math.PI * 3500 * t) * Math.exp(-t / 0.008);
    out[i] = (hp * 0.7 + res * 0.5) * env * 0.85;
  }
  return applyEnvelopeEdges(out);
}

// === lock_unlock — click + pressurized hiss (~700ms) ==================
function makeUnlock() {
  const dur = 0.7;
  const N = Math.floor(SR * dur);
  const out = new Float32Array(N);
  let prev = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const raw = noise();
    const hp = raw - prev * 0.7;
    prev = raw;

    let s = 0;
    if (t < 0.085) {
      const env1 = Math.exp(-t / 0.02);
      const click = Math.sin(2 * Math.PI * 2200 * t) * env1 * 0.55;
      const clickNoise = hp * env1 * 0.45;
      s += click + clickNoise;
    }
    if (t > 0.04) {
      const tt = t - 0.04;
      const env2 = Math.exp(-tt / 0.28) * (1 - Math.exp(-tt / 0.025));
      const hiss = hp * env2 * 0.32;
      const ring = Math.sin(2 * Math.PI * 620 * t) * env2 * 0.06;
      s += hiss + ring;
    }
    out[i] = s * 0.95;
  }
  return applyEnvelopeEdges(out);
}

// === lock_denied — metallic clank + low buzzer (~500ms) ==============
function makeDenied() {
  const dur = 0.5;
  const N = Math.floor(SR * dur);
  const out = new Float32Array(N);
  let prev = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const raw = noise();
    const hp = raw - prev * 0.6;
    prev = raw;

    const clankEnv = Math.exp(-t / 0.07);
    const clank = (
      hp * 0.5 +
      Math.sin(2 * Math.PI * 850 * t) * 0.25 +
      Math.sin(2 * Math.PI * 1320 * t) * 0.18
    ) * clankEnv;

    const buzzAttack = Math.min(1, t / 0.02);
    const buzzRelease = Math.exp(-t / 0.3);
    const buzz = square(t, 110) * 0.13 * buzzAttack * buzzRelease;

    out[i] = clank + buzz;
  }
  return applyEnvelopeEdges(out);
}

const outDir = path.resolve(__dirname, '../src/assets/sounds');
fs.mkdirSync(outDir, { recursive: true });

writeWav(path.join(outDir, 'lock_tick.wav'), makeTick());
writeWav(path.join(outDir, 'lock_unlock.wav'), makeUnlock());
writeWav(path.join(outDir, 'lock_denied.wav'), makeDenied());

console.log('Wrote lock_tick.wav, lock_unlock.wav, lock_denied.wav to', outDir);
