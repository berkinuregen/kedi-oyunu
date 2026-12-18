// Arayüz sesleri tarayıcının ses motoruyla (Web Audio) anında üretilir. Kedi sesleri ve müzik CC0 kayıtlar
// (OpenGameArt; kaynaklar docs/tasarim.md). Ses iPhone'un sessiz düğmesine uyar ve oyuncunun kendi müziğini kesmez.
import { assetUrl } from './ui/dom.js';

let ctx = null;
let enabled = true;

const SAMPLES = { meow: 'sfx/meow.mp3', pet: 'sfx/pet.mp3', newcat: 'sfx/newcat.mp3' };
const buffers = {};
let samplesRequested = false;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    // 'ambient': sessiz düğmesine uyar, arka planda çalan müziği durdurmaz (Safari 16.4+)
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* eski sürüm */ }
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  if (!samplesRequested) loadSamples(ctx);
  return ctx;
}

function loadSamples(c) {
  samplesRequested = true;
  for (const [name, path] of Object.entries(SAMPLES)) {
    fetch(assetUrl(path))
      .then((r) => r.arrayBuffer())
      .then((b) => new Promise((res, rej) => c.decodeAudioData(b, res, rej)))
      .then((buf) => { buffers[name] = buf; })
      .catch(() => { /* yüklenemezse üretilen ses çalar */ });
  }
}

/** Kayıtlı sesi çalar; henüz yüklenmediyse false (çağıran üretilen sese düşer). */
function sample(name, vol = 0.9) {
  const c = ensure();
  const buf = buffers[name];
  if (!c || !buf) return false;
  const src = c.createBufferSource();
  const gain = c.createGain();
  gain.gain.value = vol;
  src.buffer = buf;
  src.connect(gain).connect(c.destination);
  src.start();
  return true;
}

// arka plan müziği: <audio> akışı Web Audio kazancından geçer (iPhone'da <audio>.volume değiştirilemez)
const MUSIC_VOL = 0.35;
let music = null;
let musicOn = true;
function startMusic() {
  const c = ensure();
  if (!c || !musicOn || document.hidden) return;
  if (!music) {
    music = new Audio(assetUrl('sfx/muzik.mp3'));
    music.loop = true;
    const gain = c.createGain();
    gain.gain.value = MUSIC_VOL;
    c.createMediaElementSource(music).connect(gain).connect(c.destination);
  }
  music.play().catch(() => { /* etkileşimden önce çalınamaz; sonraki dokunuşta denenir */ });
}
function stopMusic() { music?.pause(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) stopMusic(); else if (music) startMusic(); });

function tone({ freq, to = freq, dur = 0.12, type = 'sine', vol = 0.15, delay = 0 }) {
  const c = ensure();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

const SOUNDS = {
  // yumuşak "pıt" + kısa miyav kıvrımı
  tap: () => { tone({ freq: 620 + Math.random() * 120, to: 900, dur: 0.09, vol: 0.08 }); },
  buy: () => { tone({ freq: 660, dur: 0.08, type: 'triangle' }); tone({ freq: 990, dur: 0.12, type: 'triangle', delay: 0.07 }); },
  unlock: () => [523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, dur: 0.18, type: 'triangle', delay: i * 0.09 })),
  meow: () => { tone({ freq: 500, to: 820, dur: 0.16, type: 'sawtooth', vol: 0.04 }); tone({ freq: 820, to: 420, dur: 0.22, type: 'sawtooth', vol: 0.04, delay: 0.15 }); },
  // Kedi Sepeti: sallanırken hasır "tık"ı, açılınca kapak "pop"u
  shake: () => { tone({ freq: 180, to: 120, dur: 0.06, type: 'square', vol: 0.05 }); tone({ freq: 220, to: 140, dur: 0.06, type: 'square', vol: 0.04, delay: 0.16 }); },
  open: () => { tone({ freq: 300, to: 900, dur: 0.14, type: 'triangle', vol: 0.12 }); },
  // nadirliğe göre jingle: nadirlik arttıkça daha uzun, daha yüksek ve daha parlak
  'jingle-yaygin': () => [659, 880].forEach((f, i) => tone({ freq: f, dur: 0.16, type: 'triangle', delay: i * 0.1 })),
  'jingle-nadir': () => [587, 740, 880, 1175].forEach((f, i) => tone({ freq: f, dur: 0.18, type: 'triangle', delay: i * 0.08 })),
  'jingle-epik': () => {
    [523, 659, 784, 1046, 1318].forEach((f, i) => tone({ freq: f, dur: 0.2, type: 'square', vol: 0.06, delay: i * 0.08 }));
    [1568, 2093].forEach((f, i) => tone({ freq: f, dur: 0.3, type: 'sine', vol: 0.06, delay: 0.45 + i * 0.1 }));
  },
  'jingle-efsane': () => {
    // kısa fanfar + yukarı tırmanan parıltı
    [[523, 0], [523, 0.1], [784, 0.2], [1046, 0.4]].forEach(([f, d]) => tone({ freq: f, dur: d === 0.4 ? 0.45 : 0.12, type: 'square', vol: 0.07, delay: d }));
    [1318, 1568, 2093, 2637, 3136].forEach((f, i) => tone({ freq: f, dur: 0.14, type: 'sine', vol: 0.05, delay: 0.55 + i * 0.06 }));
  },
};

const PET_GAP_MS = 5000; // sevme mırlaması her dokunuşta değil: en çok 5 saniyede bir
let lastPet = 0;

export const audio = {
  play(name) {
    if (!enabled) return;
    if (SAMPLES[name] && sample(name)) return;
    SOUNDS[name]?.();
  },
  /** Bir kedi doğrudan sevildi: ara ara gerçek mırlama. */
  pet() {
    if (!enabled) return;
    const now = performance.now();
    if (now - lastPet < PET_GAP_MS) return;
    if (sample('pet', 0.7)) lastPet = now;
  },
  setEnabled(on) { enabled = on; },
  setMusic(on) { musicOn = on; if (on) startMusic(); else stopMusic(); },
  // ilk dokunuşta çağrılır (tarayıcılar sesi ancak kullanıcı etkileşiminden sonra açar); müzik de o an başlar
  unlock() { ensure(); if (musicOn && !music?.played.length) startMusic(); },
};
