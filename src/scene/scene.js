import VENUE_LAYOUT from '../data/venues.json';
import { SCENE_W, SCENE_H, visibleCats, computeScale } from './layout.js';

const FRAME = 50;
const FPS = { eat: 6, default: 8 };
const IDLE_CHOICES = ['idle', 'sit', 'lick', 'lay', 'stretch', 'eat', 'sit', 'idle'];
const ONCE = { lay: 'sleep', stretch: 'idle', meow: 'idle' }; // bir kez oynayıp sonrakine geçenler

const rand = (a, b) => a + Math.random() * (b - a);

export function createScene(canvas, assets) {
  const ctx = canvas.getContext('2d');
  canvas.width = SCENE_W;
  canvas.height = SCENE_H;
  ctx.imageSmoothingEnabled = false;

  let scale = 1;
  let venue = null;
  const cats = new Map(); // breedId → {spot, anim, t, frame, until, flip}
  const hearts = [];
  const puffs = []; // eşya alınınca çıkan toz
  const motes = Array.from({ length: 10 }, () => ({ x: Math.random() * SCENE_W, y: rand(20, 90), p: Math.random() * 6.28 }));

  function frameCount(breed, anim) {
    return assets.manifest[anim]?.frames ?? Math.round(assets.cats[breed][anim].width / FRAME);
  }

  function setAnim(cat, anim) {
    cat.anim = anim; cat.t = 0; cat.frame = 0; cat.until = rand(4, 8);
  }

  function syncCats(state) {
    const wanted = visibleCats(state);
    const spots = VENUE_LAYOUT[state.venue].catSpots;
    if (venue !== state.venue) { cats.clear(); venue = state.venue; }
    for (const id of [...cats.keys()]) if (!wanted.includes(id)) cats.delete(id);
    wanted.forEach((id, i) => {
      if (!cats.has(id)) {
        const cat = { spot: spots[i % spots.length], flip: i % 2 === 1 };
        setAnim(cat, IDLE_CHOICES[i % IDLE_CHOICES.length]);
        cats.set(id, cat);
      } else {
        cats.get(id).spot = spots[i % spots.length];
      }
    });
  }

  return {
    resize(cssWidth, cssHeight) {
      scale = computeScale(cssWidth, cssHeight);
      canvas.style.width = `${SCENE_W * scale}px`;
      canvas.style.height = `${SCENE_H * scale}px`;
    },

    update(dt, state) {
      syncCats(state);
      for (const [id, cat] of cats) {
        cat.t += dt;
        const n = frameCount(id, cat.anim);
        const fps = FPS[cat.anim] ?? FPS.default;
        const f = Math.floor(cat.t * fps);
        if (ONCE[cat.anim] && f >= n) { setAnim(cat, ONCE[cat.anim]); continue; }
        cat.frame = n > 1 ? f % n : 0;
        cat.until -= dt;
        if (cat.until <= 0 && !ONCE[cat.anim]) {
          setAnim(cat, IDLE_CHOICES[Math.floor(Math.random() * IDLE_CHOICES.length)]);
        }
      }
      for (const m of motes) {
        m.p += dt; m.x += Math.sin(m.p * 0.7) * dt * 3; m.y += Math.cos(m.p * 0.5) * dt * 2 - (state.venue === 'bahce' ? dt * 1.5 : 0);
        if (m.y < 4) m.y = 96;
        if (m.x < 0) m.x += SCENE_W; if (m.x > SCENE_W) m.x -= SCENE_W;
      }
      for (const p of puffs) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 30 * dt; }
      while (puffs.length && puffs[0].t > 0.6) puffs.shift();
      for (const h of hearts) h.t += dt;
      while (hearts.length && hearts[0].t > 0.9) hearts.shift();
      this.state = state;
    },

    draw() {
      const state = this.state;
      if (!state) return;
      ctx.clearRect(0, 0, SCENE_W, SCENE_H);
      ctx.drawImage(assets.venues[state.venue], 0, 0);
      const layout = VENUE_LAYOUT[state.venue];
      const drawables = [];
      for (const [itemId, pos] of Object.entries(layout.itemSlots)) {
        if ((state.items[itemId] || 0) < 1) continue;
        const img = assets.items[itemId];
        drawables.push({ y: pos.y, draw: () => ctx.drawImage(img, Math.round(pos.x - img.width / 2), pos.y - img.height) });
      }
      for (const [id, cat] of cats) {
        const img = assets.cats[id][cat.anim];
        const footY = assets.manifest[cat.anim]?.footY ?? 32;
        const x = cat.spot.x - FRAME / 2;
        const y = cat.spot.y - footY;
        drawables.push({
          y: cat.spot.y + 0.5,
          draw: () => {
            ctx.save();
            if (cat.flip) { ctx.translate(cat.spot.x * 2, 0); ctx.scale(-1, 1); }
            ctx.drawImage(img, cat.frame * FRAME, 0, FRAME, FRAME, x, y, FRAME, FRAME);
            ctx.restore();
          },
        });
      }
      drawables.sort((a, b) => a.y - b.y).forEach((d) => d.draw());
      const moteColor = { sokak: '#ffe38a', bahce: '#ffffff', kafe: '#fff0cc' }[state.venue];
      for (const m of motes) {
        ctx.globalAlpha = 0.35 + 0.35 * Math.sin(m.p * 3);
        ctx.fillStyle = moteColor;
        ctx.fillRect(Math.round(m.x), Math.round(m.y), 1, 1);
      }
      for (const p of puffs) {
        ctx.globalAlpha = 1 - p.t / 0.6;
        ctx.fillStyle = p.c;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
      }
      ctx.globalAlpha = 1;
      for (const h of hearts) {
        ctx.globalAlpha = 1 - h.t / 0.9;
        drawHeart(ctx, Math.round(h.x), Math.round(h.y - h.t * 14));
        ctx.globalAlpha = 1;
      }
    },

    /** Dokunulan kediyi bulur; yoksa dokunulan noktaya en yakın kedi. Sahne dışı → null. */
    hitTest(cssX, cssY) {
      const x = cssX / scale;
      const y = cssY / scale;
      if (x < 0 || y < 0 || x > SCENE_W || y > SCENE_H) return null;
      let best = null;
      let bestD = Infinity;
      for (const [id, cat] of cats) {
        const d = Math.hypot(cat.spot.x - x, cat.spot.y - 8 - y);
        if (d < bestD) { bestD = d; best = id; }
      }
      return best;
    },

    /** Eşya alınınca slotunda toz ve yıldız parçacıkları. */
    puff(itemId) {
      const pos = VENUE_LAYOUT[this.state?.venue]?.itemSlots[itemId];
      if (!pos) return;
      for (let i = 0; i < 14; i++) {
        const a = rand(Math.PI, Math.PI * 2);
        const v = rand(15, 40);
        puffs.push({ x: pos.x, y: pos.y - 6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, c: i % 3 ? '#fff4e6' : '#ffd35c' });
      }
    },

    react(breedId) {
      const cat = cats.get(breedId);
      if (!cat) return;
      if (cat.anim !== 'meow') setAnim(cat, 'meow');
      hearts.push({ x: cat.spot.x + rand(-4, 4), y: cat.spot.y - 20, t: 0 });
    },
  };
}

const HEART = ['.HH.HH.', 'HHHHHHH', 'HHHHHHH', '.HHHHH.', '..HHH..', '...H...'];
function drawHeart(ctx, x, y) {
  ctx.fillStyle = '#eb465a';
  HEART.forEach((row, j) => [...row].forEach((c, i) => { if (c === 'H') ctx.fillRect(x - 3 + i, y + j, 1, 1); }));
}
