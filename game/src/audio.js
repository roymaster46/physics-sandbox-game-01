// Tumbleworks — audio.js
// One job: tiny WebAudio synth sounds (thud, snap, pop). No audio files,
// no network. The context is created lazily on the first user gesture so
// browsers never block it, and it stays silent in shot mode.

let audioCtx = null;
let masterGain = null;

export function ensureAudio() {
  if (audioCtx) {
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return true;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    audioCtx = new AC();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.35;
    masterGain.connect(audioCtx.destination);
    return true;
  } catch {
    return false;
  }
}

function noiseBuffer(duration) {
  const len = Math.floor(audioCtx.sampleRate * duration);
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  return buf;
}

function playThud(vol) {
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(140, t);
  osc.frequency.exponentialRampToValueAtTime(55, t + 0.12);
  gain.gain.setValueAtTime(0.9 * vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(t);
  osc.stop(t + 0.18);
}

function playSnap(vol) {
  const t = audioCtx.currentTime;
  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuffer(0.09);
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 1800;
  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(0.8 * vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  src.start(t);
}

function playPop(vol) {
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(520, t);
  osc.frequency.exponentialRampToValueAtTime(880, t + 0.07);
  gain.gain.setValueAtTime(0.5 * vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(t);
  osc.stop(t + 0.12);
}

// Drain the world's sound queue: at most a few sounds a frame, quietest last.
export function drainSounds(world) {
  if (!audioCtx || world.sounds.length === 0) {
    world.sounds.length = 0;
    return;
  }
  const queue = world.sounds.splice(0, 4);
  for (const s of queue) {
    if (s.type === 'thud') playThud(s.vol);
    else if (s.type === 'snap') playSnap(s.vol);
    else if (s.type === 'pop') playPop(s.vol);
  }
  world.sounds.length = 0;
}

export function playPlaceSound() {
  if (!audioCtx) return;
  playPop(0.7);
}
