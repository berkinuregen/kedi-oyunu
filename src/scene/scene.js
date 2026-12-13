import VENUE_LAYOUT from '../data/venues.json';
import { SCENE_W, SCENE_H, visibleCats, coverScale, randomPoint, stepToward, jumpPoint, sceneOffset } from './layout.js';

const FRAME = 50;
const FPS = { eat: 6, default: 8 };
const POSES = ['idle', 'sit', 'lick', 'lay', 'stretch', 'eat', 'sit', 'meow'];
const WALK_CHANCE = 0.5;
const WALK_SPEED = 11; // sahne pikseli / sn
const JUMP_TIME = 0.55; // sn
const ENTRY_GAP = 1.2; // aynı anda gelen kediler arasındaki süre (sn)
const ONCE = { lay: 'sleep', stretch: 'idle', meow: 'idle' }; // bir kez oynayıp sonrakine geçenler

const rand = (a, b) => a + Math.random() * (b - a);

export function createScene(canvas, assets) {
  const ctx = canvas.getContext('2d');
  canvas.width = SCENE_W;
  canvas.height = SCENE_H;
  ctx.imageSmoothingEnabled = false;

  let scale = 1;
  let venue = null;
  const cats = new Map(); // breedId → {x, y, dir, target, anim, t, frame, until}
  const hearts = [];
  const puffs = []; // eşya alınınca çıkan toz
  const motes = Array.from({ length: 16 }, () => ({ x: Math.random() * SCENE_W, y: rand(70, 200), p: Math.random() * 6.28 }));

  function frameCount(breed, anim) {
    return assets.manifest[anim]?.frames ?? Math.round(assets.cats[breed][anim].width / FRAME);
  }

  function setAnim(cat, anim, hold = rand(3, 7)) {
    cat.anim = anim; cat.t = 0; cat.frame = 0; cat.until = hold;
  }

  /** Sıradaki davranış: ya rastgele bir yere yürü ya da bir poz al. */
  function chooseNext(cat, zone) {
    if (Math.random() < WALK_CHANCE) {
      cat.target = randomPoint(zone);
      setAnim(cat, 'walk', Infinity);
    } else {
      cat.target = null;
      setAnim(cat, POSES[Math.floor(Math.random() * POSES.length)]);
    }
  }

  /** Yeni kedi: ekranın kenarından duvarın üstünde yürüyerek gelir, sonra zemine atlar. */
  function enter(cat, layout, delay) {
    const fromLeft = Math.random() < 0.5;
    cat.x = fromLeft ? -14 : SCENE_W + 14;
    cat.y = layout.entry.y;
    cat.dir = fromLeft ? 1 : -1;
    cat.phase = delay > 0 ? 'wait' : 'wall';
    cat.delay = delay;
    cat.wallTarget = { x: rand(layout.zone.minX + 10, layout.zone.maxX - 10), y: layout.entry.y };
    setAnim(cat, 'walk', Infinity);
  }

  function dust(x, y) {
    for (let i = 0; i < 8; i++) {
      const a = rand(Math.PI * 1.1, Math.PI * 1.9);
      const v = rand(8, 22);
      puffs.push({ x, y: y - 1, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5, t: 0, c: '#e8dccb' });
    }
  }

  function syncCats(state) {
    const wanted = visibleCats(state);
    const layout = VENUE_LAYOUT[state.venue];
    const firstLoad = venue === null; // açılışta kediler zaten yerinde
    if (venue !== state.venue) { cats.clear(); venue = state.venue; }
    for (const id of [...cats.keys()]) if (!wanted.includes(id)) cats.delete(id);
    let queued = [...cats.values()].filter((c) => c.phase === 'wait' || c.phase === 'wall').length;
    for (const id of wanted) {
      if (cats.has(id)) continue;
      const cat = { x: 0, y: 0, dir: 1, target: null, phase: null };
      if (firstLoad) {
        Object.assign(cat, randomPoint(layout.zone), { dir: Math.random() < 0.5 ? 1 : -1 });
        chooseNext(cat, layout.zone);
      } else {
        enter(cat, layout, queued++ * ENTRY_GAP);
      }
      cats.set(id, cat);
    }
  }

  return {
    /**
     * Sahneyi ekranı boşluk bırakmadan kaplayacak şekilde büyütür ve kedilerin alanı
     * görünür bölgenin (sayacın altı ile panelin üstü arası) ortasına gelecek şekilde kaydırır.
     */
    resize(cssWidth, cssHeight, visibleTop = 0, visibleBottom = cssHeight) {
      scale = coverScale(cssWidth, cssHeight);
      const focusY = VENUE_LAYOUT[venue ?? 'sokak'].focusY;
      const offset = sceneOffset({ scale, focusY, top: visibleTop, bottom: visibleBottom, screenH: cssHeight });
      canvas.style.width = `${SCENE_W * scale}px`;
      canvas.style.height = `${SCENE_H * scale}px`;
      canvas.style.left = `${(cssWidth - SCENE_W * scale) / 2}px`;
      canvas.style.transform = `translateY(${-offset}px)`;
    },

    update(dt, state) {
      syncCats(state);
      const zone = VENUE_LAYOUT[state.venue].zone;
      for (const [id, cat] of cats) {
        cat.t += dt;
        const n = frameCount(id, cat.anim);
        const fps = FPS[cat.anim] ?? FPS.default;
        const f = Math.floor(cat.t * fps);
        if (cat.phase === 'wait') {
          cat.delay -= dt;
          if (cat.delay <= 0) cat.phase = 'wall';
          continue;
        }
        if (cat.phase === 'wall') {
          cat.frame = f % n;
          if (stepToward(cat, cat.wallTarget, WALK_SPEED * 1.3, dt)) {
            cat.phase = 'jump';
            cat.jumpT = 0;
            cat.from = { x: cat.x, y: cat.y };
            cat.to = randomPoint(zone);
            cat.dir = cat.to.x >= cat.x ? 1 : -1;
            cat.frame = 2;
          }
          continue;
        }
        if (cat.phase === 'jump') {
          cat.jumpT += dt / JUMP_TIME;
          Object.assign(cat, jumpPoint(cat.from, cat.to, cat.jumpT));
          if (cat.jumpT >= 1) {
            cat.phase = null;
            dust(cat.x, cat.y);
            setAnim(cat, 'sit', rand(1.5, 3));
          }
          continue;
        }
        if (cat.anim === 'walk' && cat.target) {
          cat.frame = f % n;
          if (stepToward(cat, cat.target, WALK_SPEED, dt)) chooseNext(cat, zone);
          continue;
        }
        if (ONCE[cat.anim] && f >= n) { setAnim(cat, ONCE[cat.anim]); continue; }
        cat.frame = n > 1 ? f % n : 0;
        cat.until -= dt;
        if (cat.until <= 0 && !ONCE[cat.anim]) chooseNext(cat, zone);
      }
      for (const m of motes) {
        m.p += dt; m.x += Math.sin(m.p * 0.7) * dt * 3; m.y += Math.cos(m.p * 0.5) * dt * 2 - (state.venue === 'bahce' ? dt * 1.5 : 0);
        if (m.y < 60) m.y = 200;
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
        if (cat.phase === 'wait') continue;
        const img = assets.cats[id][cat.anim];
        const footY = assets.manifest[cat.anim]?.footY ?? 32;
        const cx = Math.round(cat.x);
        const x = cx - FRAME / 2;
        const y = Math.round(cat.y) - footY;
        drawables.push({
          y: cat.y + 0.5,
          draw: () => {
            ctx.save();
            if (cat.dir < 0) { ctx.translate(cx * 2, 0); ctx.scale(-1, 1); }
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
        if (cat.phase) continue; // yoldaki kediler dokunmaya tepki vermez
        const d = Math.hypot(cat.x - x, cat.y - 8 - y);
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
      if (!cat || cat.phase) return;
      cat.target = null;
      if (cat.anim !== 'meow') setAnim(cat, 'meow');
      hearts.push({ x: cat.x + rand(-4, 4), y: cat.y - 20, t: 0 });
    },
  };
}

const HEART = ['.HH.HH.', 'HHHHHHH', 'HHHHHHH', '.HHHHH.', '..HHH..', '...H...'];
function drawHeart(ctx, x, y) {
  ctx.fillStyle = '#eb465a';
  HEART.forEach((row, j) => [...row].forEach((c, i) => { if (c === 'H') ctx.fillRect(x - 3 + i, y + j, 1, 1); }));
}
