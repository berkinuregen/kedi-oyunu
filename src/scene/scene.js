import VENUE_LAYOUT from '../data/venues.json';
import PEOPLE from '../data/people.json';
import { kittenProgress } from '../core/kittens.js';
import { breedScale } from '../core/basket.js';
import { goldenGapMult } from '../core/perks.js';
import { SCENE_W, SCENE_H, visibleCats, coverScale, randomPoint, stepToward, jumpPoint, sceneOffset, perchPoints, followSpeed, itemAt, interactionFor, seatRow, walkZone } from './layout.js';
import { itemSlots, floorClamp } from '../core/placements.js';

const FRAME = 50;
const FPS = { eat: 6, default: 8 };
const POSES = ['idle', 'sit', 'lick', 'lay', 'stretch', 'eat', 'sit', 'meow'];
const WALK_CHANCE = 0.5;
const WALK_SPEED = 11; // sahne pikseli / sn
const JUMP_TIME = 0.55; // sn
const ENTRY_GAP = 1.2; // aynı anda gelen kediler arasındaki süre (sn)
const KITTEN_SPEED = 15;
const PERSON_SPEED = 22; // yayaların adımıyla uyumlu: people.json fps 5 × ~4,5 px/kare (¾ boy)
const PERSON_GAP = [14, 32]; // yoldan geçenler arası (sn)
const BAG_CHANCE = 0.3;
const MAX_HEARTS = 6; // dokunuş kalpleri üst üste kırmızı leke olmasın
const GHOST_ALPHA = 0.45; // eşyanın arkasındaki kedinin silüeti
const GHOST_COVER = 0.25; // kedi kutusunun bu kadarı örtülünce silüet çizilir
/** Kedinin sahnedeki kaba kutusu: 50'lik karede gövde ~32×24, ayak y=32. */
const catBox = (x, y, s) => [x - 15 * s, y - 22 * s, x + 15 * s, y];
const GOLDEN_SCALE = 0.85; // altın tonu zaten öne çıkarıyor; tam boy diğer kedilerin yanında dev kalıyordu
const DOG_SPEED = 18; // köpeklerin adımıyla uyumlu: people.json dog.frame fps 12 × ~1,5 px/kare (0,6 boy)
const DOG_GAP = [35, 75]; // köpekler arası (sn)
const PERCH_CHANCE = 0.2; // boştaki kedinin tırmalama oyuncağına zıplama olasılığı
const PERCH_TIME = [6, 14];
const INTERACT_GAP = [20, 40]; // kedi başına eşyayla etkileşim arası (sn)
const NUDGE = [6, 10]; // yumak bu kadar yuvarlanır (sahne pikseli)
const GOLDEN_GAP = [180, 360]; // altın kedi arası (sn): 3-6 dk
const GOLDEN_STAY = 12; // sn dolaşır, sonra çıkar
const GOLDEN_SPEED = 16;
const GOLDEN_HIT = 16; // dokunma yarıçapı (sahne pikseli)
const GOLDEN_RAMP = ['#4a2a00', '#8a5a00', '#d99a00', '#ffc933', '#ffe680', '#fffbe0']; // koyudan açığa
const ONCE = { lay: 'sleep', stretch: 'idle', meow: 'idle' }; // bir kez oynayıp sonrakine geçenler
/** Bir kezlik animasyondan sonra yerinde durulan poz: yatan uyur, diğerleri oturur. */
const afterOnce = (anim) => (ONCE[anim] === 'idle' ? 'sit' : ONCE[anim]);

const rand = (a, b) => a + Math.random() * (b - a);

export function createScene(canvas, assets) {
  const ctx = canvas.getContext('2d');
  // Tuval ekran çözünürlüğünde tutulur (Q = sahne pikseli başına cihaz pikseli); çizim kodu sahne
  // pikseliyle çalışır. Böylece yavrular gibi küçültülen sprite'lar piksel kaybetmeden çizilir.
  let Q = 0;
  function setQuality(q) {
    if (q === Q) return;
    Q = q;
    canvas.width = SCENE_W * Q;
    canvas.height = SCENE_H * Q;
    ctx.imageSmoothingEnabled = false;
  }
  setQuality(1);

  let scale = 1;
  let venue = null;
  const cats = new Map(); // breedId → {x, y, dir, target, anim, t, frame, until}
  const hearts = [];
  let reacts = 0; // dokunuşla sevilme sayısı (test)
  const bounces = new Map(); // eşya kimliği → geliştirme zıplamasının süresi (sn)
  const puffs = []; // eşya alınınca çıkan toz
  const kittens = new Map(); // anahtar → {breed, x, y, dir, target, anim, ..., leaving}
  const people = []; // {id, bag, x, dir, t, used}
  let nextPerson = 4;
  const dogs = []; // {id, x, dir, t}
  let nextDog = 20;
  let golden = null; // {breed, x, y, dir, target, t, frame, phase: 'in'|'roam'|'out', life}
  let nextGolden = rand(...GOLDEN_GAP);
  const sparkles = []; // altın ışıltı parçacıkları
  const goldSprites = new Map(); // 'cins:anim' → altın tonlu kopya (bir kez üretilir)
  let perches = []; // o anki mekânda zıplanabilir eşya tepeleri
  let perchKey = '';
  let forcePerch = false; // test için: sıradaki boş kedi hemen oyuncağa gitsin
  let held = null; // tutulan eşya: {id, x, y, t} (sürüklenirken konumu buradan)
  let cur = null; // son update'in oyun durumu (davranış seçimi eşya konumlarını buradan okur)
  let forceItem = null; // test için: sıradaki boş kedi bu eşyaya gitsin
  let nudgeHandler = null; // yumak yuvarlanınca: (itemId, {x, y}) → kaydeden (main.js)
  const seatCache = new Map(); // görsel → oturma satırı

  /** Eşya görselinin üstünde oturulacak satır (orta sütundaki ilk dolu piksel). */
  function seatOf(img) {
    let r = seatCache.get(img);
    if (r === undefined) {
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      r = seatRow((x, y) => d[(y * c.width + x) * 4 + 3] > 0, c.width, c.height);
      seatCache.set(img, r);
    }
    return r;
  }

  /** Mekânın etkin eşya konumları: kayıt + varsayılan; tutulan eşya parmağın altında. */
  let slotCache = null; // kare başına bir kez kurulur (update başında sıfırlanır)
  let slotState = null;
  function slotsOf(state) {
    if (!slotCache || slotState !== state) { slotCache = itemSlots(state, state.venue); slotState = state; }
    if (held && Object.hasOwn(slotCache, held.id)) slotCache[held.id] = { x: held.x, y: held.y };
    return slotCache;
  }
  function itemImg(state, id) {
    return assets.items[id][Math.min(4, state.upgrades?.[id] || 0)];
  }
  const motes = Array.from({ length: 16 }, () => ({ x: Math.random() * SCENE_W, y: rand(70, 200), p: Math.random() * 6.28 }));

  function frameCount(breed, anim) {
    // kare sayısı cinse göre değişebilir (paketin bazı kedilerinde oturma 5, bazılarında 10 kare)
    const img = assets.cats[breed]?.[anim];
    return img?.width ? Math.round(img.width / FRAME) : (assets.manifest[anim]?.frames ?? 1);
  }

  function setAnim(cat, anim, hold = rand(3, 7)) {
    cat.anim = anim; cat.t = 0; cat.frame = 0; cat.until = hold;
  }

  /** Sıradaki davranış: ya rastgele bir yere yürü ya da bir poz al. Yavrular annesinin yanına gider. */
  function chooseNext(cat, zone) {
    const mother = cat.kitten ? cats.get(cat.breed) : null;
    if (!cat.kitten && cur && (forceItem || cat.nextInteract <= 0)) {
      const id = forceItem ?? pickItem();
      forceItem = null;
      cat.nextInteract = rand(...INTERACT_GAP);
      if (id && startInteract(cat, id, zone)) return;
    }
    const free = cat.kitten ? [] : perches.filter((p) => !p.seat && !spotTaken(p));
    if (free.length && (forcePerch || Math.random() < PERCH_CHANCE)) {
      forcePerch = false;
      goPerch(cat, free[Math.floor(Math.random() * free.length)], zone);
    } else if (mother && !mother.phase && Math.random() < 0.75) {
      cat.target = { x: Math.min(zone.maxX, Math.max(zone.minX, mother.x + rand(-9, 9))), y: Math.min(zone.maxY, mother.y + rand(1, 4)) };
      setAnim(cat, 'walk', Infinity);
    } else if (Math.random() < WALK_CHANCE) {
      cat.target = randomPoint(zone);
      setAnim(cat, 'walk', Infinity);
    } else {
      cat.target = null;
      setAnim(cat, POSES[Math.floor(Math.random() * POSES.length)]);
    }
  }

  function spotTaken(p) { for (const c of cats.values()) if (c.perch === p) return true; return false; }
  function itemBusy(id) { for (const c of cats.values()) if (c.useItem === id) return true; return false; }

  /** Tüneğe (oyuncak tepesi ya da eşya üstü) git: önce yanına yürür, sonra zıplar. */
  function goPerch(cat, spot, zone) {
    const side = spot.x > SCENE_W / 2 ? -1 : 1;
    cat.perch = spot;
    cat.phase = 'toPerch';
    const floor = VENUE_LAYOUT[venue].floor; // eşya yürüme alanının altına konmuş olabilir
    cat.target = { x: spot.x + side * 14, y: Math.min(Math.max(zone.maxY, floor.maxY), Math.max(zone.minY, spot.y + 34)) };
    setAnim(cat, 'walk', Infinity);
  }

  /** Etkileşilebilecek rastgele bir eşya: sahip olunan, tutulmayan, boşta (tüneği boş) olan. */
  function pickItem() {
    const ids = Object.keys(slotsOf(cur)).filter((id) => {
      if ((cur.items[id] || 0) < 1 || held?.id === id) return false;
      const how = interactionFor(id);
      if (!how) return false;
      if (how.kind === 'beside') return !itemBusy(id);
      return perches.some((p) => p.item === id && !spotTaken(p));
    });
    return ids.length ? ids[Math.floor(Math.random() * ids.length)] : null;
  }

  /** Kediyi eşyaya gönderir; gidemiyorsa false. */
  function startInteract(cat, id, zone) {
    const how = interactionFor(id);
    if (!how || (cur.items[id] || 0) < 1 || held?.id === id) return false;
    if (how.kind !== 'beside') {
      const free = perches.filter((p) => p.item === id && !spotTaken(p));
      if (!free.length) return false;
      goPerch(cat, free[Math.floor(Math.random() * free.length)], zone);
      return true;
    }
    if (itemBusy(id)) return false;
    const slot = slotsOf(cur)[id];
    const half = itemImg(cur, id).width / 2 + 5;
    let side = cat.x < slot.x ? -1 : 1; // kedinin geldiği taraf
    if (slot.x + side * half < zone.minX || slot.x + side * half > zone.maxX) side = -side;
    cat.useItem = id; cat.useHow = how; cat.useAt = { x: slot.x, y: slot.y };
    cat.phase = 'toItem';
    cat.target = {
      x: Math.min(zone.maxX, Math.max(zone.minX, slot.x + side * half)),
      y: Math.min(Math.max(zone.maxY, VENUE_LAYOUT[venue].floor.maxY), Math.max(zone.minY, slot.y + 1)), // yolun kenarındaki eşyaya da gider
    };
    setAnim(cat, 'walk', Infinity);
    return true;
  }

  function endInteract(cat) {
    cat.phase = null; cat.useItem = null; cat.useHow = null; cat.useAt = null;
  }

  /** Eşyanın yanına gidiş ve yanında yapılan şey. true: kedi bu karede işlendi. */
  function updateInteract(cat, dt, zone, n, f) {
    if (cat.phase !== 'toItem' && cat.phase !== 'atItem') return false;
    const slot = slotsOf(cur)[cat.useItem];
    // eşya taşındı, tutuldu ya da yok: kedi bırakır, dolaşmaya döner
    if (!slot || (cur.items[cat.useItem] || 0) < 1 || held?.id === cat.useItem || slot.x !== cat.useAt.x || slot.y !== cat.useAt.y) {
      endInteract(cat); chooseNext(cat, zone); return true;
    }
    if (cat.phase === 'toItem') {
      cat.frame = f % n;
      if (stepToward(cat, cat.target, WALK_SPEED, dt)) {
        cat.phase = 'atItem';
        cat.dir = slot.x >= cat.x ? 1 : -1;
        const how = cat.useHow;
        setAnim(cat, how.alt && Math.random() < 0.5 ? how.alt : how.anim, rand(...how.time));
      }
      return true;
    }
    if (ONCE[cat.anim] && f >= n) {
      const then = cat.useHow.then;
      setAnim(cat, then && cat.anim !== then ? then : afterOnce(cat.anim), cat.until);
      return true;
    }
    cat.frame = n > 1 ? f % n : 0;
    cat.until -= dt;
    if (cat.until <= 0) {
      if (cat.useHow.nudge) {
        // kenarda dışarı itilemiyorsa içeri doğru yuvarlanır
        const half = Math.ceil(itemImg(cur, cat.useItem).width / 2);
        const d = rand(...NUDGE);
        const dir = slot.x + cat.dir * d < half || slot.x + cat.dir * d > SCENE_W - half ? -cat.dir : cat.dir;
        nudgeHandler?.(cat.useItem, { x: slot.x + dir * d, y: slot.y });
      }
      endInteract(cat); chooseNext(cat, zone);
    }
    return true;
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
        Object.assign(cat, randomPoint(walkZone(layout)), { dir: Math.random() < 0.5 ? 1 : -1 });
        chooseNext(cat, walkZone(layout));
      } else {
        enter(cat, layout, queued++ * ENTRY_GAP);
      }
      cats.set(id, cat);
    }
  }

  function syncKittens(state) {
    const zone = walkZone(VENUE_LAYOUT[state.venue]);
    const keys = new Set();
    for (const k of state.kittens) {
      const key = `${k.breed}:${k.born}`;
      keys.add(key);
      if (!kittens.has(key)) {
        const mother = cats.get(k.breed);
        const p = mother && !mother.phase ? { x: mother.x + rand(-6, 6), y: Math.min(zone.maxY, mother.y + 2) } : randomPoint(zone);
        const kit = {
          ...p, dir: Math.random() < 0.5 ? 1 : -1, kitten: true, breed: k.breed, born: k.born, target: null, phase: null,
          side: rand(7, 12) * (Math.random() < 0.5 ? 1 : 0.6), playIn: rand(6, 16), play: false,
        };
        setAnim(kit, 'idle', Infinity);
        kittens.set(key, kit);
        if (venue !== null && Date.now() - k.born < 5000) hearts.push({ x: kit.x, y: kit.y - 10, t: 0 });
      }
      kittens.get(key).grow = kittenProgress(k, state.lastSeen);
    }
    // büyüyen yavru koloniye katılmak için yürüyüp gider
    for (const [key, kit] of kittens) {
      if (keys.has(key) || kit.leaving) continue;
      kit.leaving = true; kit.grow = 1;
      kit.target = { x: kit.x < SCENE_W / 2 ? -20 : SCENE_W + 20, y: kit.y };
      setAnim(kit, 'walk', Infinity);
    }
  }

  function updateKittens(dt, zone) {
    for (const [key, kit] of kittens) {
      const mother = cats.get(kit.breed);
      const sc = 0.5 + 0.5 * (kit.grow ?? 0);
      // annesi yerdeyse onun biraz arkasından sürekli izler
      if (!kit.leaving && mother && !mother.phase && !kit.play) {
        const goal = {
          x: Math.min(zone.maxX, Math.max(zone.minX, mother.x - mother.dir * kit.side)),
          y: Math.min(zone.maxY, mother.y + 2),
        };
        const dist = Math.hypot(goal.x - kit.x, goal.y - kit.y);
        const speed = followSpeed(dist);
        if (speed > 0) {
          if (kit.anim !== 'walk') setAnim(kit, 'walk', Infinity);
          stepToward(kit, goal, speed, dt);
          advanceWalk(kit, speed * dt, sc);
        } else {
          if (kit.anim === 'walk') { setAnim(kit, mother.anim === 'walk' ? 'idle' : mother.anim, Infinity); kit.dir = mother.dir; }
          animateInPlace(kit, dt);
        }
        // arada bir oyuna dalar (birkaç saniye kendi başına)
        kit.playIn -= dt;
        if (kit.playIn <= 0) { kit.play = true; kit.playIn = rand(10, 20); chooseKittenPlay(kit, zone); }
        continue;
      }
      if (kit.anim === 'walk' && kit.target) {
        const speed = kit.leaving ? WALK_SPEED : KITTEN_SPEED;
        const before = { x: kit.x, y: kit.y };
        const arrived = stepToward(kit, kit.target, speed, dt);
        advanceWalk(kit, Math.hypot(kit.x - before.x, kit.y - before.y), sc);
        if (arrived) {
          if (kit.leaving) { kittens.delete(key); continue; }
          kit.target = null;
          setAnim(kit, POSES[Math.floor(Math.random() * POSES.length)], rand(1.5, 3));
        }
        continue;
      }
      animateInPlace(kit, dt);
      kit.until -= dt;
      if (kit.until <= 0) kit.play = false; // annesinin yanına döner
    }
  }

  function chooseKittenPlay(kit, zone) {
    const p = randomPoint(zone);
    kit.target = { x: (kit.x + p.x) / 2, y: (kit.y + p.y) / 2 }; // yakın bir yere koşar
    setAnim(kit, 'walk', Infinity);
  }

  /** Yürüme karesini gidilen yola göre ilerletir (olduğu yerde koşma olmaz). */
  function advanceWalk(kit, moved, sc) {
    kit.walkPhase = (kit.walkPhase ?? 0) + moved / Math.max(0.5, sc);
    kit.frame = Math.floor(kit.walkPhase) % frameCount(kit.breed, 'walk');
  }

  function animateInPlace(kit, dt) {
    kit.t += dt;
    const n = frameCount(kit.breed, kit.anim);
    const f = Math.floor(kit.t * (FPS[kit.anim] ?? FPS.default));
    if (ONCE[kit.anim] && f >= n) { setAnim(kit, ONCE[kit.anim], kit.until); return; }
    kit.frame = n > 1 ? f % n : 0;
  }

  function spawnPerson(forceBag = false) {
    const pool = PEOPLE.people.filter((p) => (forceBag || Math.random() < BAG_CHANCE ? p.bag : !p.bag));
    const p = pool[Math.floor(Math.random() * pool.length)];
    const dir = Math.random() < 0.5 ? 1 : -1;
    people.push({ id: p.id, bag: p.bag, x: dir > 0 ? -12 : SCENE_W + 12, dir, t: 0, used: false });
  }

  function updatePeople(dt) {
    nextPerson -= dt;
    if (nextPerson <= 0) { spawnPerson(); nextPerson = rand(...PERSON_GAP); }
    for (const p of people) { p.t += dt; p.x += p.dir * PERSON_SPEED * dt; }
    for (let i = people.length - 1; i >= 0; i--) if (people[i].x < -20 || people[i].x > SCENE_W + 20) people.splice(i, 1);
  }

  function updateDogs(dt) {
    nextDog -= dt;
    if (nextDog <= 0) { spawnDog(); nextDog = rand(...DOG_GAP); }
    for (const d of dogs) { d.t += dt; d.x += d.dir * DOG_SPEED * dt; }
    for (let i = dogs.length - 1; i >= 0; i--) if (dogs[i].x < -40 || dogs[i].x > SCENE_W + 40) dogs.splice(i, 1);
  }

  function spawnDog() {
    const ids = PEOPLE.dog.dogs;
    const dir = Math.random() < 0.5 ? 1 : -1;
    dogs.push({ id: ids[Math.floor(Math.random() * ids.length)], x: dir > 0 ? -30 : SCENE_W + 30, dir, t: 0 });
  }

  /** Tırmalama oyuncağına gidiş, zıplayış, oturuş ve iniş. true: kedi bu karede işlendi. */
  function updatePerch(cat, dt, zone, n, f) {
    // gidilen tünek yok oldu (eşya tutuldu ya da taşındı): boşa zıplamaz
    if ((cat.phase === 'toPerch' || cat.phase === 'perchUp') && !perches.includes(cat.perch)) {
      if (cat.phase === 'toPerch') { cat.phase = null; cat.perch = null; chooseNext(cat, zone); return true; }
      cat.phase = 'perchDown'; cat.jumpT = 0;
      cat.from = { x: cat.x, y: cat.y }; cat.to = randomPoint(zone);
      return true;
    }
    if (cat.phase === 'toPerch') {
      cat.frame = f % n;
      if (stepToward(cat, cat.target, WALK_SPEED, dt)) {
        cat.phase = 'perchUp'; cat.jumpT = 0;
        cat.from = { x: cat.x, y: cat.y }; cat.to = { x: cat.perch.x, y: cat.perch.y };
        cat.dir = cat.to.x >= cat.x ? 1 : -1; cat.frame = 2;
      }
      return true;
    }
    if (cat.phase === 'perchUp' || cat.phase === 'perchDown') {
      cat.jumpT += dt / JUMP_TIME;
      Object.assign(cat, jumpPoint(cat.from, cat.to, cat.jumpT, cat.s ?? 1));
      if (cat.jumpT >= 1) {
        if (cat.phase === 'perchUp') {
          cat.phase = 'perched';
          cat.dir = cat.perch.x > SCENE_W / 2 ? -1 : 1;
          setAnim(cat, cat.perch.anim ?? 'sit', rand(...(cat.perch.time ?? PERCH_TIME)));
        } else {
          cat.phase = null; cat.perch = null;
          dust(cat.x, cat.y);
          setAnim(cat, 'sit', rand(1.5, 3));
        }
      }
      return true;
    }
    if (cat.phase === 'perched') {
      const gone = !perches.includes(cat.perch);
      if (ONCE[cat.anim] && f >= n) setAnim(cat, afterOnce(cat.anim), cat.until);
      else cat.frame = n > 1 ? f % n : 0;
      cat.until -= dt;
      if (cat.until <= 0 || gone) {
        cat.phase = 'perchDown'; cat.jumpT = 0;
        cat.from = { x: cat.x, y: cat.y }; cat.to = randomPoint(zone);
        cat.dir = cat.to.x >= cat.x ? 1 : -1;
        setAnim(cat, 'walk', Infinity); cat.frame = 2;
      }
      return true;
    }
    return false;
  }

  /** Kedi sprite'ının altın tonlu kopyası: parlaklığı altın rampasına eşler, alfa aynen kalır (piksel keskin). */
  function goldSprite(breed, anim) {
    const key = `${breed}:${anim}`;
    if (goldSprites.has(key)) return goldSprites.get(key);
    const src = assets.cats[breed][anim];
    const c = document.createElement('canvas');
    c.width = src.width; c.height = src.height;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(src, 0, 0);
    const data = g.getImageData(0, 0, c.width, c.height);
    const ramp = GOLDEN_RAMP.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
    for (let i = 0; i < data.data.length; i += 4) {
      if (data.data[i + 3] === 0) continue;
      const lum = (0.3 * data.data[i] + 0.59 * data.data[i + 1] + 0.11 * data.data[i + 2]) / 255;
      const [r, gr, b] = ramp[Math.min(ramp.length - 1, Math.floor(lum * ramp.length))];
      data.data[i] = r; data.data[i + 1] = gr; data.data[i + 2] = b;
    }
    g.putImageData(data, 0, 0);
    goldSprites.set(key, c);
    return c;
  }

  function spawnGolden() {
    if (golden) return;
    const layout = VENUE_LAYOUT[venue ?? 'sokak'];
    const ids = Object.keys(assets.cats);
    const fromLeft = Math.random() < 0.5;
    golden = {
      breed: [...cats.keys()][0] ?? ids[0], x: fromLeft ? -16 : SCENE_W + 16, y: randomPoint(walkZone(layout)).y,
      dir: fromLeft ? 1 : -1, target: randomPoint(walkZone(layout)), t: 0, frame: 0, phase: 'in', life: 0,
    };
  }

  function updateGolden(dt, zone, state) {
    nextGolden -= dt * (state ? 1 / goldenGapMult(state) : 1); // Altın: aralık yarıya iner
    if (nextGolden <= 0) { nextGolden = rand(...GOLDEN_GAP); spawnGolden(); }
    if (!golden) return;
    const gc = golden;
    gc.t += dt; gc.life += dt;
    gc.frame = Math.floor(gc.t * FPS.default) % frameCount(gc.breed, 'walk');
    if (gc.phase === 'roam' && gc.life > GOLDEN_STAY) {
      gc.phase = 'out';
      gc.target = { x: gc.x < SCENE_W / 2 ? -20 : SCENE_W + 20, y: gc.y };
    }
    if (stepToward(gc, gc.target, GOLDEN_SPEED, dt)) {
      if (gc.phase === 'out') { golden = null; return; }
      gc.phase = 'roam';
      gc.target = randomPoint(zone);
    }
    if (Math.random() < dt * 14) sparkles.push({ x: gc.x + rand(-9, 9), y: gc.y - rand(2, 26), t: 0, c: Math.random() < 0.5 ? '#fff6b0' : '#ffd35c' });
  }

  /** Dokunuş kalbi: hızlı dokunuşta en çok 6 kalp; yenisi en eskisini siler, yana dağılır. */
  function pushTapHeart(cat) {
    if (hearts.length >= MAX_HEARTS) hearts.shift();
    hearts.push({ x: cat.x + rand(-10, 10), y: cat.y - 30 * (cat.s ?? 1) + rand(-3, 2), t: 0 }); // kafanın üstünden
  }

  /** Yerdeki gölge: piksel elips (3 satır), her şeyden önce çizilir ki hiçbir çizimin üstüne düşmesin. */
  function drawShadow(cx, y, w, alpha = 0.3) {
    const W = Math.max(4, Math.round(w));
    const x = Math.round(cx - W / 2);
    const yy = Math.round(y);
    const inset = Math.max(1, Math.round(W / 6));
    ctx.fillStyle = `rgba(20, 12, 30, ${alpha})`;
    ctx.fillRect(x + inset, yy - 1, W - 2 * inset, 1);
    ctx.fillRect(x, yy, W, 1);
    ctx.fillRect(x + inset, yy + 1, W - 2 * inset, 1);
  }

  function drawSprite(img, frame, cx, footY, frameW, frameH, footRow, dir, s = 1) {
    // boyut cihaz pikseline yuvarlanır (küçük kedi her pikselini korur), konum sahne pikseline
    const w = Math.max(1, Math.round(frameW * s * Q)) / Q;
    const h = Math.max(1, Math.round(frameH * s * Q)) / Q;
    const x = s === 1 ? Math.round(cx - w / 2) : Math.round((cx - w / 2) * Q) / Q;
    const y = s === 1 ? Math.round(footY - footRow * s) : Math.round((footY - footRow * s) * Q) / Q;
    ctx.save();
    // sola bakarken resim kendi kutusunun ortasında aynalanır: kutunun sol kenarı (x) iki yönde de aynı
    // yuvarlanır; eskiden ayna ekseni ayrı yuvarlandığı için sola yürürken 1 piksel ileri geri titriyordu
    if (dir < 0) { ctx.translate(2 * x + w, 0); ctx.scale(-1, 1); }
    ctx.drawImage(img, frame * frameW, 0, frameW, frameH, x, y, w, h);
    ctx.restore();
  }

  return {
    /** Hata ayıklama ve test için: hemen poşetli biri geçsin. */
    spawnPerson,
    spawnDog,
    spawnGolden,
    /** Test için: altın kedinin gövde ortası (sahne koordinatı) ya da null. */
    debugGolden() { return golden && { x: golden.x, y: golden.y - 10 }; },
    /** Test için: kedilerin tünek durumları. */
    debugPerchNow() {
      forcePerch = true;
      const cat = [...cats.values()].find((c) => !c.phase);
      if (cat) chooseNext(cat, walkZone(VENUE_LAYOUT[venue]));
    },
    /** Test için: ilk yavrunun ve annesinin konumu, animasyonu. */
    debugKitten() {
      const kit = kittens.values().next().value;
      if (!kit) return null;
      const m = cats.get(kit.breed);
      return { kx: kit.x, ky: kit.y, kanim: kit.anim, frame: kit.frame, play: kit.play, mx: m?.x, manim: m?.anim, mphase: m?.phase ?? null };
    },
    /** Yumak yuvarlanınca çağrılacak işlev: (itemId, {x, y}). */
    setNudgeHandler(fn) { nudgeHandler = fn; },
    /** Test için: boştaki bir kedi hemen bu eşyaya gitsin. */
    forceInteract(itemId) {
      forceItem = itemId;
      const cat = [...cats.values()].find((c) => !c.phase && !c.kitten);
      if (cat) chooseNext(cat, walkZone(VENUE_LAYOUT[venue]));
    },
    /** Test için: yetişkin kedilerin ayak konumları. */
    debugCats() { return [...cats.values()].map((c) => ({ x: c.x, y: c.y, phase: c.phase ?? null, anim: c.anim })); },
    /** Test için: eşyayla meşgul kediler. */
    debugInteract() {
      return [...cats.values()].filter((c) => c.useItem || c.perch).map((c) => ({ item: c.useItem ?? c.perch.item, phase: c.phase, anim: c.anim, x: c.x, y: c.y }));
    },
    debugPerches() { return { perches: perches.length, perched: [...cats.values()].filter((c) => c.phase === 'perched').length }; },
    /** Test için: ilk poşetli kişinin gövde ortası (sahne koordinatı). */
    debugPerson() {
      const p = people.find((q) => q.bag && !q.used);
      const lane = VENUE_LAYOUT[venue ?? 'sokak'].lane.y;
      return p && { x: p.x, y: lane - 18 };
    },

    /**
     * Sahneyi ekranı boşluk bırakmadan kaplayacak şekilde büyütür ve kedilerin alanı
     * görünür bölgenin (sayacın altı ile panelin üstü arası) ortasına gelecek şekilde kaydırır.
     */
    resize(cssWidth, cssHeight, visibleTop = 0, visibleBottom = cssHeight) {
      scale = coverScale(cssWidth, cssHeight);
      setQuality(Math.min(12, Math.max(1, Math.round(scale * (globalThis.devicePixelRatio || 1)))));
      const L = VENUE_LAYOUT[venue ?? 'sokak'];
      // yoldan geçenlerin yolu görünsün, ama kedilerin alanının üstü kesilmesin
      const offset = sceneOffset({
        scale, focusY: L.focusY, top: visibleTop, bottom: visibleBottom, screenH: cssHeight,
        showY: L.lane.y + 2, keepY: L.zone.minY - 28,
      });
      canvas.style.width = `${SCENE_W * scale}px`;
      canvas.style.height = `${SCENE_H * scale}px`;
      canvas.style.left = `${(cssWidth - SCENE_W * scale) / 2}px`;
      canvas.style.transform = `translateY(${-offset}px)`;
    },

    update(dt, state) {
      cur = state;
      slotCache = null;
      // sürüklerken oyun sıfırlandı, sahiplendirildi ya da taşınıldı: tutulan eşya bırakılır (yeni oyuna yazılmaz)
      if (held && (held.state !== state || held.venue !== state.venue)) held = null;
      syncCats(state);
      syncKittens(state);
      updateKittens(dt, walkZone(VENUE_LAYOUT[state.venue]));
      updatePeople(dt);
      updateDogs(dt);
      const zone = walkZone(VENUE_LAYOUT[state.venue]);
      updateGolden(dt, zone, state);
      // tünek listesi yalnızca eşyalar ya da mekân değişince yenilenir (kediler nesneye bağlı tutar)
      // tutulan eşyanın tünekleri kalkar: üstündeki kedi aşağı atlar
      const owned = held ? { ...state.items, [held.id]: 0 } : state.items;
      const slotNow = slotsOf(state);
      const fresh = perchPoints({ ...VENUE_LAYOUT[state.venue], itemSlots: slotNow }, owned);
      // kutu, minder, salıncak: üstüne zıplanan yüzeyler (yalnızca etkileşimle seçilir)
      for (const [id, p] of Object.entries(slotNow)) {
        if ((owned[id] || 0) < 1) continue;
        const how = interactionFor(id);
        if (how?.kind !== 'top') continue;
        const img = itemImg(state, id);
        fresh.push({ item: id, x: p.x, y: p.y - img.height + seatOf(img) + 1, anim: how.anim, time: how.time, seat: true });
      }
      const key = fresh.map((p) => `${p.item}:${p.x}:${p.y}`).join('|');
      // değişmeyen noktalar aynı nesne kalır: yalnız taşınan eşyadaki kedi iner, aynı noktaya iki kedi gitmez
      if (key !== perchKey) {
        const old = new Map(perches.map((p) => [`${p.item}:${p.x}:${p.y}`, p]));
        perchKey = key;
        perches = fresh.map((p) => old.get(`${p.item}:${p.x}:${p.y}`) ?? p);
      }
      for (const [id, cat] of cats) {
        cat.s = breedScale(state, id); // yavru boy: yıldızla büyür; zıplama yüksekliği de buna göre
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
        cat.nextInteract = (cat.nextInteract ?? rand(...INTERACT_GAP)) - dt;
        if (updatePerch(cat, dt, zone, n, f)) continue;
        if (updateInteract(cat, dt, zone, n, f)) continue;
        if (cat.phase === 'jump') {
          cat.jumpT += dt / JUMP_TIME;
          Object.assign(cat, jumpPoint(cat.from, cat.to, cat.jumpT, cat.s ?? 1));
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
      for (const [id, bt] of bounces) { if (bt + dt >= 0.3) bounces.delete(id); else bounces.set(id, bt + dt); }
      for (const p of puffs) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 30 * dt; }
      while (puffs.length && puffs[0].t > 0.6) puffs.shift();
      // coşku: sahnenin her yerinde altın ışıltılar
      if (state.lastSeen < state.frenzyUntil && Math.random() < dt * 18) {
        const z = VENUE_LAYOUT[state.venue].floor;
        sparkles.push({ x: rand(4, SCENE_W - 4), y: rand(z.minY - 40, z.maxY), t: 0, c: Math.random() < 0.5 ? '#fff6b0' : '#ffd35c' });
      }
      for (const sp of sparkles) sp.t += dt;
      while (sparkles.length && sparkles[0].t > 0.7) sparkles.shift();
      for (const h of hearts) h.t += dt;
      while (hearts.length && hearts[0].t > 0.9) hearts.shift();
      if (held) held.t += dt;
      this.state = state;
    },

    /** Dokunulan, sahip olunan eşya (öndeki) ya da null. */
    hitItem(cssX, cssY) {
      const state = this.state;
      if (!state) return null;
      const boxes = [];
      for (const [id, p] of Object.entries(slotsOf(state))) {
        if ((state.items[id] || 0) < 1) continue;
        const img = itemImg(state, id);
        const x0 = Math.round(p.x - img.width / 2);
        boxes.push({ id, x0, y0: p.y - img.height, x1: x0 + img.width, y1: p.y, y: p.y });
      }
      return itemAt(boxes, cssX / scale, cssY / scale);
    },
    /** Eşyayı tutar (kalkar, titrer). */
    liftItem(id) {
      const p = this.state && (this.state.items[id] || 0) > 0 && slotsOf(this.state)[id];
      if (!p) return false;
      held = { id, x: p.x, y: p.y, t: 0, state: this.state, venue: this.state.venue };
      return true;
    },
    /** Tutulan eşyayı parmağın altına taşır (taban parmakta); zemine sıkıştırılmış konumu döndürür. */
    dragItem(cssX, cssY) {
      if (!held) return null;
      const w = itemImg(this.state, held.id).width;
      Object.assign(held, floorClamp(this.state.venue, w, { x: cssX / scale, y: cssY / scale }));
      return { x: held.x, y: held.y };
    },
    /** Bırakır: son konumu döndürür (çağıran kaydeder), yere inişte toz. */
    dropItem(state = this.state) {
      if (!held) return null;
      if (held.state !== state || held.venue !== state.venue) { held = null; return null; } // arada oyun değişti
      const out = { id: held.id, x: held.x, y: held.y };
      dust(held.x, held.y);
      held = null;
      return out;
    },
    cancelLift() { held = null; },
    /** Eşyanın güncel kademedeki görsel genişliği (zemin sınırı için). */
    itemWidth(id) { return this.state ? itemImg(this.state, id).width : assets.items[id][0].width; },

    draw() {
      const state = this.state;
      if (!state) return;
      ctx.setTransform(Q, 0, 0, Q, 0, 0);
      ctx.clearRect(0, 0, SCENE_W, SCENE_H);
      ctx.drawImage(assets.venues[state.venue], 0, 0);
      const slots = slotsOf(state);
      const drawables = [];
      const shadows = []; // [cx, y, genişlik]
      for (const [itemId, pos] of Object.entries(slots)) {
        if ((state.items[itemId] || 0) < 1) continue;
        const img = itemImg(state, itemId);
        // geliştirme kutlamasında görsel ~300 ms içinde 3 sahne pikseli zıplar (tam piksel)
        const bt = bounces.get(itemId);
        let lift = bt === undefined ? 0 : Math.round(3 * Math.sin(Math.min(1, bt / 0.3) * Math.PI));
        let jitter = 0;
        if (held?.id === itemId) { // tutulan eşya: 3 px yukarıda, hafif titrer, altında gölge
          lift = 3; jitter = Math.round(Math.sin(held.t * 40));
          const sh = { y: pos.y + 0.1, draw: () => { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(Math.round(pos.x - img.width / 2) + 1, pos.y - 2, img.width - 2, 2); } };
          drawables.push(sh);
        }
        if (held?.id !== itemId) shadows.push([pos.x, pos.y - 1, img.width * 0.9]);
        drawables.push({
          y: held?.id === itemId ? pos.y + 0.2 : pos.y,
          box: [pos.x - img.width / 2, pos.y - img.height, pos.x + img.width / 2, pos.y], // saydam kedi için örtme kutusu
          draw: () => ctx.drawImage(img, Math.round(pos.x - img.width / 2) + jitter, pos.y - img.height - lift),
        });
      }
      for (const [id, cat] of cats) {
        if (cat.phase === 'wait') continue;
        const img = assets.cats[id][cat.anim];
        const footY = assets.manifest[cat.anim]?.footY ?? 32;
        const onPerch = cat.perch && (cat.phase === 'perched' || cat.phase === 'perchUp' || cat.phase === 'perchDown');
        if (!onPerch) shadows.push([cat.x, cat.y - 1, 20 * (cat.s ?? 1)]);
        drawables.push({
          // oyuncağın üstündeki kedi oyuncağın önünde çizilir
          y: onPerch ? (slots[cat.perch.item]?.y ?? cat.y) + 0.5 : cat.y + 0.5,
          draw: () => {
            drawSprite(img, cat.frame, cat.x, cat.y, FRAME, FRAME, footY, cat.dir, cat.s ?? 1);
          },
          ghost: catBox(cat.x, cat.y, cat.s ?? 1),
        });
      }
      for (const kit of kittens.values()) {
        const img = assets.cats[kit.breed][kit.anim];
        const footY = assets.manifest[kit.anim]?.footY ?? 32;
        const sc = 0.5 + 0.5 * (kit.grow ?? 0);
        shadows.push([kit.x, kit.y - 1, 20 * sc]);
        drawables.push({ y: kit.y + 0.4, draw: () => drawSprite(img, kit.frame, kit.x, kit.y, FRAME, FRAME, footY, kit.dir, sc), ghost: catBox(kit.x, kit.y, sc) });
      }
      if (golden) {
        const gc = golden;
        const img = goldSprite(gc.breed, 'walk');
        const footY = assets.manifest.walk?.footY ?? 32;
        shadows.push([gc.x, gc.y - 1, 20 * GOLDEN_SCALE]);
        drawables.push({ y: gc.y + 0.5, draw: () => drawSprite(img, gc.frame, gc.x, gc.y, FRAME, FRAME, footY, gc.dir, GOLDEN_SCALE) });
      }
      const lane = VENUE_LAYOUT[state.venue].lane.y;
      const df = PEOPLE.dog.frame;
      for (const d of dogs) {
        const img = assets.dogs[d.id];
        const frame = Math.floor(d.t * (df.fps ?? 10)) % df.count;
        shadows.push([d.x, lane + 2, df.w * (df.scale ?? 1) * 0.6]);
        drawables.push({ y: lane + 3, draw: () => drawSprite(img, frame, d.x, lane + 3, df.w, df.h, df.h - 1, d.dir, df.scale ?? 1) });
      }
      const pf = PEOPLE.frame;
      for (const p of people) {
        const img = assets.people[p.id];
        const frame = Math.floor(p.t * (pf.fps ?? 6)) % pf.count;
        shadows.push([p.x, lane - 1, pf.w * (pf.scale ?? 1) * 0.55]);
        drawables.push({ y: lane, draw: () => {
          drawSprite(img, frame, p.x, lane, pf.w, pf.h, pf.h - 1, p.dir, pf.scale ?? 1);
          if (p.bag && !p.used) {
            // poşetin üstünde parlayan kalp: dokunulabilir olduğunu gösterir
            ctx.globalAlpha = 0.6 + 0.4 * Math.sin(p.t * 6);
            drawHeart(ctx, Math.round(p.x), lane - Math.round(pf.h * (pf.scale ?? 1)) - 6);
            ctx.globalAlpha = 1;
          }
        } });
      }
      for (const [x, y, w] of shadows) drawShadow(x, y, w);
      drawables.sort((a, b) => a.y - b.y).forEach((d) => d.draw());
      // Önündeki eşyanın arkasında kalan kedi saydam silüetle yeniden çizilir (dolu mekânda kediler kaybolmasın).
      // Görünen kedinin üstüne saydam çizmek görüntüyü değiştirmez; bu yüzden kaba kutu kesişimi yeter.
      drawables.forEach((d, i) => {
        if (!d.ghost) return;
        const [ax0, ay0, ax1, ay1] = d.ghost;
        const area = (ax1 - ax0) * (ay1 - ay0);
        const hidden = drawables.slice(i + 1).some((o) => {
          if (!o.box) return false;
          const w = Math.min(ax1, o.box[2]) - Math.max(ax0, o.box[0]);
          const h = Math.min(ay1, o.box[3]) - Math.max(ay0, o.box[1]);
          return w > 0 && h > 0 && w * h > area * GHOST_COVER;
        });
        if (!hidden) return;
        ctx.globalAlpha = GHOST_ALPHA;
        d.draw();
        ctx.globalAlpha = 1;
      });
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
      for (const sp of sparkles) {
        ctx.globalAlpha = 1 - sp.t / 0.7;
        ctx.fillStyle = sp.c;
        const x = Math.round(sp.x), y = Math.round(sp.y - sp.t * 8);
        ctx.fillRect(x, y, 1, 1);
        if (sp.t < 0.35) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); } // artı biçimli parıltı
      }
      ctx.globalAlpha = 1;
      // kalpler: kademeli saydamlık (tam → yarım) ve tam piksel adımlarla yükselir; üst üste leke olmasın diye sınırlı
      for (const h of hearts) {
        if (h.t < 0) continue;
        ctx.globalAlpha = h.t < 0.6 ? 1 : 0.5;
        drawHeart(ctx, Math.round(h.x), Math.round(h.y) - Math.floor(h.t * 22));
        ctx.globalAlpha = 1;
      }
    },

    /** Poşetli yoldan geçene dokunulduysa true (bir kez); mama atar. */
    hitPerson(cssX, cssY) {
      const x = cssX / scale;
      const y = cssY / scale;
      const lane = VENUE_LAYOUT[venue ?? 'sokak'].lane.y;
      for (const p of people) {
        if (!p.bag || p.used) continue;
        if (Math.abs(p.x - x) <= 12 && y >= lane - PEOPLE.frame.h * (PEOPLE.frame.scale ?? 1) - 10 && y <= lane + 3) {
          p.used = true;
          for (let i = 0; i < 4; i++) hearts.push({ x: p.x + rand(-6, 6), y: lane - 30 - i * 3, t: -i * 0.12 });
          for (let i = 0; i < 12; i++) puffs.push({ x: p.x + p.dir * 6, y: lane - 16, vx: rand(-20, 20), vy: rand(-30, -5), t: 0, c: i % 2 ? '#c9934f' : '#8a5a2b' });
          return true;
        }
      }
      return false;
    },

    /** Altın kediye dokunulduysa true; kedi kaybolur, yerinde altın parçacıklar uçar. */
    hitGolden(cssX, cssY) {
      if (!golden) return false;
      const x = cssX / scale;
      const y = cssY / scale;
      if (Math.hypot(golden.x - x, golden.y - 10 - y) > GOLDEN_HIT) return false;
      for (let i = 0; i < 24; i++) {
        const a = rand(0, Math.PI * 2);
        const v = rand(15, 45);
        puffs.push({ x: golden.x, y: golden.y - 12, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 10, t: 0, c: i % 3 ? '#ffd35c' : '#fff6b0' });
      }
      golden = null;
      return true;
    },

    /** Dokunulan kediyi bulur; yoksa dokunulan noktaya en yakın kedi. Sahne dışı → null. */
    hitTest(cssX, cssY) {
      const x = cssX / scale;
      const y = cssY / scale;
      if (x < 0 || y < 0 || x > SCENE_W || y > SCENE_H) return null;
      // yalnızca doğrudan kedinin üstüne dokunuş sayılır (çizim kutusu + biraz pay); boş yere dokunuş kediyi oynatmaz
      let best = null;
      let bestD = Infinity;
      for (const [id, cat] of cats) {
        if (cat.phase && cat.phase !== 'perched' && cat.phase !== 'atItem') continue; // yoldaki ya da zıplayan kediler tepki vermez
        const s = cat.s ?? 1;
        if (Math.abs(x - cat.x) > 17 * s || y < cat.y - 26 * s || y > cat.y + 4) continue;
        const d = Math.hypot(cat.x - x, cat.y - 8 * s - y);
        if (d < bestD) { bestD = d; best = id; }
      }
      return best;
    },

    /** Eşya alınınca slotunda toz ve yıldız parçacıkları. */
    puff(itemId) {
      const pos = this.state && slotsOf(this.state)[itemId];
      if (!pos) return;
      for (let i = 0; i < 14; i++) {
        const a = rand(Math.PI, Math.PI * 2);
        const v = rand(15, 40);
        puffs.push({ x: pos.x, y: pos.y - 6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, c: i % 3 ? '#fff4e6' : '#ffd35c' });
      }
    },

    /** Geliştirme alınınca: eşyanın slotunda altın parıltı ve görselin kısa zıplaması. */
    celebrateUpgrade(itemId) {
      const pos = this.state && slotsOf(this.state)[itemId];
      if (!pos) return;
      bounces.set(itemId, 0);
      const h = assets.items[itemId]?.[Math.min(4, this.state?.upgrades?.[itemId] || 0)]?.height ?? 16;
      for (let i = 0; i < 18; i++) {
        const a = rand(0, Math.PI * 2);
        const v = rand(12, 34);
        puffs.push({ x: pos.x + rand(-6, 6), y: pos.y - h / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 14, t: 0, c: i % 3 ? '#ffd35c' : '#fff4c2' });
      }
    },

    /** Yıldız artınca: kedinin üstünde puf ve kalp (kedi büyüdü). */
    celebrateGrow(breedId, { puff = true } = {}) {
      const cat = cats.get(breedId);
      if (!cat) return;
      const h = 12 * (cat.s ?? 1);
      // eski yetişkinde boy değişmez: büyüme tozu yok, yalnızca kalpler
      for (let i = 0; puff && i < 10; i++) {
        const a = rand(0, Math.PI * 2);
        const v = rand(15, 35);
        puffs.push({ x: cat.x, y: cat.y - h, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 10, t: 0, c: i % 2 ? '#fff4e6' : '#ffd35c' });
      }
      for (let i = 0; i < 3; i++) hearts.push({ x: cat.x + rand(-6, 6), y: cat.y - 2 * h - 4, t: -i * 0.12 });
    },

    debugReacts() { return reacts; },

    react(breedId) {
      reacts += 1;
      const cat = cats.get(breedId);
      if (!cat || (cat.phase && cat.phase !== 'perched' && cat.phase !== 'atItem')) return;
      if (cat.phase === 'atItem') { pushTapHeart(cat); return; } // yemeğini bırakmaz
      if (!cat.phase) cat.target = null;
      if (cat.anim !== 'meow') setAnim(cat, 'meow');
      pushTapHeart(cat);
    },
  };
}

const HEART = ['.HH.HH.', 'HHHHHHH', 'HHHHHHH', '.HHHHH.', '..HHH..', '...H...'];
/** Piksel kalp: koyu dış çizgili, böylece üst üste gelince de tek tek seçilir. */
function drawHeart(ctx, x, y) {
  ctx.fillStyle = '#5a1a2e';
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    HEART.forEach((row, j) => [...row].forEach((c, i) => { if (c === 'H') ctx.fillRect(x - 3 + i + dx, y + j + dy, 1, 1); }));
  }
  ctx.fillStyle = '#eb465a';
  HEART.forEach((row, j) => [...row].forEach((c, i) => { if (c === 'H') ctx.fillRect(x - 3 + i, y + j, 1, 1); }));
}
