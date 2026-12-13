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
