import { describe, it, expect } from 'vitest';
import { createState, serialize, deserialize } from '../src/core/state.js';
import {
  ZONES, FLOORS, MAX_ENERGY, ENERGY_MS, ENEMIES, defaultDungeon, sanitizeDungeon, catPower, trainCost, train,
  syncEnergy, startRun, currentEnemy, fight, leaveRun, collarMult, zoneOpen, activeCat, isUnlocked,
} from '../src/core/dungeon.js';
import { globalMultiplier } from '../src/core/economy.js';

const NOW = 1_700_000_000_000;
const fresh = () => { const s = createState(NOW); s.venue = 'bahce'; return s; };
const strong = (s) => { s.breeds = ['kraliyet']; s.stars.kraliyet = 5; s.dungeon.training.kraliyet = 30; s.dungeon.cat = 'kraliyet'; return s; };

describe('zindan: güç ve eğitim', () => {
  it('güç formülü', () => {
    const s = fresh();
    expect(catPower(s, 'sarman')).toBe(10);
    s.breeds.push('kraliyet'); s.stars.kraliyet = 5; s.dungeon.training.kraliyet = 10;
    expect(catPower(s, 'kraliyet')).toBeCloseTo(28 * 2 * 2);
  });
  it('eğitim bedeli: gelir yokken taban 100, seviye başına ×1.4', () => {
    const s = fresh();
    expect(trainCost(s, 'sarman')).toBe(100);
    s.dungeon.training.sarman = 2;
    expect(trainCost(s, 'sarman')).toBe(Math.ceil(100 * 1.4 ** 2));
  });
  it('eğitim parayı düşer, yetmezse olmaz, 30 sınırı', () => {
    const s = fresh();
    expect(train(s, 'sarman')).toBe(false);
    s.purrs = 100;
    expect(train(s, 'sarman')).toBe(true);
    expect(s.purrs).toBe(0);
    expect(s.dungeon.training.sarman).toBe(1);
    s.dungeon.training.sarman = 30; s.purrs = 1e30;
    expect(train(s, 'sarman')).toBe(false);
  });
});

describe('zindan: enerji', () => {
  it('3te kalır, 2 saatte +1, saat geri giderse sapmaz', () => {
    const d = defaultDungeon(NOW);
    syncEnergy(d, NOW + 10 * ENERGY_MS);
    expect(d.energy).toBe(MAX_ENERGY);
    d.energy = 0; d.energyAt = NOW;
    syncEnergy(d, NOW + ENERGY_MS + 5);
    expect(d.energy).toBe(1);
    syncEnergy(d, NOW - 1e9);
    expect(d.energyAt).toBe(NOW - 1e9);
    expect(d.energy).toBe(1);
  });
  it('enerji yoksa giriş yok, girince 1 düşer', () => {
    const s = fresh();
    expect(startRun(s, 0, NOW, 1)).toBe(true);
    expect(s.dungeon.energy).toBe(MAX_ENERGY - 1);
    leaveRun(s);
    s.dungeon.energy = 0;
    expect(startRun(s, 0, NOW, 1)).toBe(false);
  });
  it('kilitli (sokak) ya da kapalı bölüme giriş yok', () => {
    const s = createState(NOW);
    expect(isUnlocked(s)).toBe(false);
    expect(startRun(s, 0, NOW, 1)).toBe(false);
    expect(startRun(fresh(), 1, NOW, 1)).toBe(false);
  });
});

describe('zindan: dövüş', () => {
  it('aynı tohum aynı sonuç', () => {
    const a = fresh(); const b = fresh();
    startRun(a, 0, NOW, 42); startRun(b, 0, NOW, 42);
    expect(fight(a, 'pence')).toEqual(fight(b, 'pence'));
  });
  it('doğru taktik daha az tur', () => {
    const a = fresh(); startRun(a, 0, NOW, 7);
    const weak = ENEMIES[currentEnemy(a).type].weak;
    const wrong = ['pence', 'kacin', 'miyav'].find((t) => t !== weak);
    const b = fresh(); startRun(b, 0, NOW, 7);
    const ra = fight(a, weak); const rb = fight(b, wrong);
    expect(ra.won).toBe(true);
    expect(ra.turns.length).toBeLessThanOrEqual(rb.turns.length);
  });
  it('ilk katı yaygın kedi kazanır', () => {
    const s = fresh(); startRun(s, 0, NOW, 3);
    expect(fight(s, 'pence').won).toBe(true);
    expect(s.dungeon.run.floor).toBe(2);
    expect(s.dungeon.best.bodrum).toBe(1);
  });
  it('güçlü kedi bölümü bitirir: tasma + bedava sepet + sonraki bölüm açık', () => {
    const s = strong(fresh()); startRun(s, 0, NOW, 9);
    const free = s.basket.free;
    let r;
    for (let i = 0; i < FLOORS; i++) r = fight(s, ENEMIES[currentEnemy(s).type].weak);
    expect(r.won).toBe(true);
    expect(r.cleared).toBe(true);
    expect(s.dungeon.run).toBe(null);
    expect(s.dungeon.collars).toEqual(['bodrum']);
    expect(s.basket.free).toBe(free + 1);
    expect(zoneOpen(s, 1)).toBe(true);
    expect(collarMult(s)).toBeCloseTo(1.05);
    expect(s.purrs).toBeGreaterThan(0);
  });
  it('kayıpta ganimetin yarısı kalır', () => {
    const s = fresh(); s.purrs = 0;
    startRun(s, 4, NOW, 1); // kapalı bölüm: başlamaz
    s.dungeon.best = Object.fromEntries(ZONES.map((z) => [z.id, FLOORS]));
    expect(startRun(s, 4, NOW, 1)).toBe(true);
    s.dungeon.run.loot = 1000;
    const r = fight(s, 'pence');
    expect(r.won).toBe(false);
    expect(s.dungeon.run).toBe(null);
    expect(s.purrs).toBe(500);
  });
  it('ganimetle dönmek hepsini verir', () => {
    const s = fresh(); startRun(s, 0, NOW, 3); fight(s, 'pence');
    const loot = s.dungeon.run.loot;
    expect(loot).toBeGreaterThan(0);
    expect(leaveRun(s)).toBe(loot);
    expect(s.purrs).toBe(loot);
  });
  it('tasmalar ana gelire çarpan olarak girer', () => {
    const s = fresh(); const base = globalMultiplier(s);
    s.dungeon.collars = ['bodrum', 'kanal'];
    expect(globalMultiplier(s)).toBeCloseTo(base * 1.1);
  });
});

describe('zindan: kayıt', () => {
  it('eski kayıt (alan yok) → varsayılan', () => {
    const raw = JSON.parse(serialize(fresh())); delete raw.dungeon;
    const { state, corrupt } = deserialize(JSON.stringify(raw), NOW);
    expect(corrupt).toBe(false);
    expect(state.dungeon).toEqual(defaultDungeon(NOW));
  });
  it('bozuk alan oyunu bozmaz → varsayılan', () => {
    const raw = JSON.parse(serialize(fresh())); raw.dungeon = { energy: 'x', run: 5 };
    const { state, corrupt } = deserialize(JSON.stringify(raw), NOW);
    expect(corrupt).toBe(false);
    expect(state.dungeon).toEqual(defaultDungeon(NOW));
    expect(sanitizeDungeon(null, NOW)).toEqual(defaultDungeon(NOW));
  });
  it('yarım koşu kayıttan sürer', () => {
    const s = fresh(); startRun(s, 0, NOW, 3); fight(s, 'pence');
    const { state } = deserialize(serialize(s), NOW);
    expect(state.dungeon.run).toEqual(s.dungeon.run);
    expect(state.dungeon.best).toEqual({ bodrum: 1 });
  });
  it('seçili kedi koleksiyonda yoksa ilk cinse düşer', () => {
    const s = fresh(); s.dungeon.cat = 'kraliyet';
    expect(activeCat(s)).toBe('sarman');
  });
});

describe('zindan: gözden geçirme düzeltmeleri', () => {
  it('sahiplendirme açık koşuyu kapatır (ganimet yeni oyuna taşınmaz)', async () => {
    const { adopt } = await import('../src/core/prestige.js');
    const s = fresh(); s.lifetimeEarned = 1e12; startRun(s, 0, NOW, 3); s.dungeon.run.loot = 1e9;
    expect(adopt(s, NOW)).toBeGreaterThan(0);
    expect(s.dungeon.run).toBe(null);
    expect(leaveRun(s)).toBe(0);
  });
  it('koşu sürerken kedi değiştirilemez', async () => {
    const { pickCat } = await import('../src/core/dungeon.js');
    const s = fresh(); s.breeds.push('kraliyet');
    expect(pickCat(s, 'kraliyet')).toBe(true);
    startRun(s, 0, NOW, 3);
    expect(pickCat(s, 'sarman')).toBe(false);
    expect(s.dungeon.cat).toBe('kraliyet');
  });
  it('derin bölüm daha çok ganimet verir', () => {
    const a = strong(fresh()); const b = strong(fresh());
    b.dungeon.best = { bodrum: FLOORS };
    startRun(a, 0, NOW, 3); startRun(b, 1, NOW, 3);
    const ga = fight(a, 'kacin').gained; const gb = fight(b, ENEMIES[currentEnemy(b).type].weak).gained;
    expect(gb).toBeGreaterThan(ga);
  });
  it('bilinmeyen cins eğitimi atılır, gerisi kalır; koşuda kedi yoksa sahip olunan kedi', () => {
    const raw = { ...defaultDungeon(NOW), training: { sarman: 3, yokcins: 2 }, collars: ['bodrum'], run: { zone: 0, floor: 2, hp: 10, loot: 5, seed: 1 }, cat: null };
    const d = sanitizeDungeon(raw, NOW);
    expect(d.training).toEqual({ sarman: 3 });
    expect(d.collars).toEqual(['bodrum']);
    const s = fresh(); s.dungeon = d;
    expect(fight(s, 'pence')).not.toBe(null);
    expect(s.dungeon.cat).toBe('sarman');
  });
});
