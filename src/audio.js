// Sesler dosyadan değil, tarayıcının ses motoruyla (Web Audio) anında üretilir: lisans derdi yok, dosya boyutu sıfır.
let ctx = null;
let enabled = true;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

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
};

export const audio = {
  play(name) { if (enabled) SOUNDS[name]?.(); },
  setEnabled(on) { enabled = on; },
  unlock() { ensure(); }, // ilk dokunuşta çağrılır (tarayıcılar sesi ancak kullanıcı etkileşiminden sonra açar)
};
