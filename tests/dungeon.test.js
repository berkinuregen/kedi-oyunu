import { describe, it, expect } from 'vitest';
import { createState, serialize, deserialize } from '../src/core/state.js';
import {
  ZONES, FLOORS, MAX_ENERGY, ENERGY_MS, MAX_LEVEL, ABILITY, defaultDungeon, sanitizeDungeon, levelOf, xpTotalFor, catStats,
  trainCost, train, syncEnergy, startRun, currentEnemy, fightView, act, autoAction, leaveRun, zoneOpen, activeCat, pickCat,
  isUnlocked, equip, unequip, salvage, equippedItems,
} from '../src/core/dungeon.js';
import { globalMultiplier } from '../src/core/economy.js';
import { adopt } from '../src/core/prestige.js';

const NOW = 1_700_000_000_000;
const fresh = () => { const s = createState(NOW); s.venue = 'bahce'; return s; };
const maxed = (s) => { s.breeds = ['kraliyet']; s.stars.kraliyet = 5; s.dungeon.xp.kraliyet = xpTotalFor(MAX_LEVEL); s.dungeon.cat = 'kraliyet'; return s; };
/** otomatik oynayarak koşuyu bitirir; sonuç olaylarını döndürür */
function autoplay(s, maxTurns = 2000) {
  const outs = [];
  for (let i = 0; i < maxTurns && s.dungeon.run; i++) {
    const r = act(s, autoAction(s));
    if (r.outcome) outs.push(r);
  }
  return outs;
}

describe('seviye ve istatistik', () => {
  it('seviye eğrisi', () => {
    expect(levelOf(0).level).toBe(1);
    expect(levelOf(xpTotalFor(2)).level).toBe(2);
    expect(xpTotalFor(2)).toBe(10);
    expect(levelOf(1e12).level).toBe(MAX_LEVEL);
  });
  it('istatistik formülü ve kaynakları', () => {
    const s = fresh();
    const a = catStats(s, 'sarman');
    expect(a).toMatchObject({ hp: 50, atk: 10, crit: 0.05, level: 1 });
    s.breeds.push('kraliyet'); s.stars.kraliyet = 5; s.dungeon.xp.kraliyet = xpTotalFor(11);
    const b = catStats(s, 'kraliyet');
    expect(b.atk).toBe(Math.round(19 * 1.75 * 1.8));
    expect(b.parts).toMatchObject({ baseHp: 95, baseAtk: 19, starMult: 1.75, levelMult: 1.8 });
  });
  it('eğit bir seviye atlatır, parayı düşer, gelir yokken taban 100', () => {
    const s = fresh();
    expect(trainCost(s, 'sarman')).toBe(100);
    expect(train(s, 'sarman')).toBe(false);
    s.purrs = 100;
    expect(train(s, 'sarman')).toBe(true);
    expect(s.purrs).toBe(0);
    expect(levelOf(s.dungeon.xp.sarman).level).toBe(2);
    expect(trainCost(s, 'sarman')).toBe(Math.ceil(100 * 1.15));
  });
  it('her cinsin bir yeteneği var', () => {
    for (const id of createState(NOW).breeds.concat(['siyah', 'kraliyet', 'inci', 'kizil', 'sfenks', 'gece'])) expect(ABILITY[id]).toBeTruthy();
  });
});

describe('enerji ve giriş', () => {
  it('3te kalır, 2 saatte +1, saat geri giderse sapmaz', () => {
    const d = defaultDungeon(NOW);
    syncEnergy(d, NOW + 10 * ENERGY_MS);
    expect(d.energy).toBe(MAX_ENERGY);
    d.energy = 0; d.energyAt = NOW;
    syncEnergy(d, NOW + ENERGY_MS + 5);
    expect(d.energy).toBe(1);
    syncEnergy(d, NOW - 1e9);
    expect(d.energy).toBe(1);
  });
  it('kilitli, kapalı bölüm ya da enerjisizken giriş yok', () => {
    expect(isUnlocked(createState(NOW))).toBe(false);
    expect(startRun(createState(NOW), 0, NOW, 1)).toBe(false);
    expect(startRun(fresh(), 1, NOW, 1)).toBe(false);
    const s = fresh(); s.dungeon.energy = 0;
    expect(startRun(s, 0, NOW, 1)).toBe(false);
  });
  it('koşu sürerken kedi değişmez; tek kedi seçilir', () => {
    const s = fresh(); s.breeds.push('kraliyet');
    expect(pickCat(s, 'kraliyet')).toBe(true);
    startRun(s, 0, NOW, 3);
    expect(pickCat(s, 'sarman')).toBe(false);
    s.dungeon.cat = 'yok';
    expect(activeCat(s)).toBe('sarman');
  });
});

describe('tur motoru', () => {
  it('düşman niyeti önceden belli, aynı tohum aynı sonuç', () => {
    const a = fresh(); const b = fresh();
    startRun(a, 0, NOW, 42); startRun(b, 0, NOW, 42);
    expect(fightView(a).intent).toBeTruthy();
    expect(act(a, 'pence')).toEqual(act(b, 'pence'));
  });
  it('Kaçın güçlü saldırıda alınan hasarı dörtte bire indirir', () => {
    const mk = () => { const s = fresh(); startRun(s, 0, NOW, 1); s.dungeon.run.intent = 'heavy'; return s; };
    const a = mk(); const b = mk();
    const hpA = a.dungeon.run.hp; act(a, 'pence');
    const hpB = b.dungeon.run.hp; act(b, 'kacin');
    expect(hpB - b.dungeon.run.hp).toBeLessThan((hpA - a.dungeon.run.hp) / 2);
  });
  it('Miyav-şok hazırlığı iptal eder; iptal edilmezse sonraki tur ×3', () => {
    const s = fresh(); startRun(s, 0, NOW, 1); s.dungeon.run.intent = 'prep';
    act(s, 'miyav');
    expect(s.dungeon.run.intent).not.toBe('super');
    const t = fresh(); startRun(t, 0, NOW, 1); t.dungeon.run.intent = 'prep';
    act(t, 'pence');
    if (t.dungeon.run) expect(t.dungeon.run.intent).toBe('super');
  });
  it('yetenek dövüş başına bir kez', () => {
    const s = fresh(); startRun(s, 0, NOW, 1);
    act(s, 'yetenek');
    expect(fightView(s).abilityUsed).toBe(true);
    const hp = s.dungeon.run.foeHp;
    const r = act(s, 'yetenek');
    expect(r).toBe(null);
    expect(s.dungeon.run.foeHp).toBe(hp);
  });
  it('ziyafet can doldurur, korkut düşmanı bekletir', () => {
    const s = fresh(); startRun(s, 0, NOW, 1); s.dungeon.run.hp = 10;
    act(s, 'yetenek'); // sarman: ziyafet
    expect(s.dungeon.run.hp).toBeGreaterThan(10);
    const k = maxed(fresh()); startRun(k, 0, NOW, 1); k.dungeon.run.intent = 'heavy';
    const before = k.dungeon.run.hp;
    const r = act(k, 'yetenek'); // kraliyet: korkut
    if (k.dungeon.run) expect(k.dungeon.run.hp).toBe(before);
    expect(r.events.some((e) => e.kind === 'scared') || r.outcome).toBeTruthy();
  });
  it('kazanınca XP, ganimet, sonraki kat; ilk kat yaygın kediyle kazanılır', () => {
    const s = fresh(); startRun(s, 0, NOW, 3);
    let r;
    for (let i = 0; i < 50 && !r?.outcome; i++) r = act(s, autoAction(s));
    expect(r.outcome).toBe('won');
    expect(r.xp).toBeGreaterThan(0);
    expect(s.dungeon.xp.sarman).toBe(r.xp);
    expect(s.dungeon.run.floor).toBe(2);
    expect(s.dungeon.best.bodrum).toBe(1);
  });
  it('tam güçlü kedi bölümü bitirir: tasma, sepet, eşya, sonraki bölüm', () => {
    const s = maxed(fresh()); startRun(s, 0, NOW, 9);
    const free = s.basket.free;
    const outs = autoplay(s);
    const last = outs.at(-1);
    expect(last.outcome).toBe('cleared');
    expect(s.dungeon.collars).toEqual(['bodrum']);
    expect(s.basket.free).toBe(free + 1);
    expect(s.dungeon.items.length).toBeGreaterThan(0);
    expect(zoneOpen(s, 1)).toBe(true);
    expect(globalMultiplier(s)).toBeGreaterThan(1);
  });
  it('kayıpta ganimetin yarısı kalır', () => {
    const s = fresh(); s.dungeon.best = Object.fromEntries(ZONES.map((z) => [z.id, FLOORS]));
    startRun(s, 4, NOW, 1); s.dungeon.run.loot = 1000;
    const outs = autoplay(s);
    expect(outs.at(-1).outcome).toBe('lost');
    expect(s.purrs).toBe(500);
    expect(s.dungeon.run).toBe(null);
  });
  it('ganimetle dön hepsini verir; sahiplendirme koşuyu kapatır', () => {
    const s = fresh(); startRun(s, 0, NOW, 3); s.dungeon.run.loot = 77;
    expect(leaveRun(s)).toBe(77);
    expect(s.purrs).toBe(77);
    const t = fresh(); t.lifetimeEarned = 1e12; startRun(t, 0, NOW, 3);
    adopt(t, NOW);
    expect(t.dungeon.run).toBe(null);
  });
});

describe('ekipman', () => {
  const item = (id, slot, value, rarity = 'nadir') => ({ id, slot, rarity, value });
  it('takılan eşya istatistiğe eklenir, başka kediye geçince eskisinden çıkar', () => {
    const s = fresh(); s.breeds.push('siyam');
    s.dungeon.items = [item(1, 'pencelik', 7), item(2, 'tasma', 20), item(3, 'zil', 5)];
    expect(equip(s, 'sarman', 1)).toBe(true);
    equip(s, 'sarman', 2); equip(s, 'sarman', 3);
    expect(catStats(s, 'sarman')).toMatchObject({ atk: 17, hp: 70 });
    expect(catStats(s, 'sarman').crit).toBeCloseTo(0.10);
    equip(s, 'siyam', 1);
    expect(equippedItems(s, 'sarman').pencelik).toBe(null);
    expect(equippedItems(s, 'siyam').pencelik.id).toBe(1);
    unequip(s, 'siyam', 'pencelik');
    expect(equippedItems(s, 'siyam').pencelik).toBe(null);
  });
  it('bozmak eşyayı siler ve mırlama verir', () => {
    const s = fresh(); s.dungeon.items = [item(1, 'pencelik', 7)]; equip(s, 'sarman', 1);
    expect(salvage(s, 1)).toBeGreaterThan(0);
    expect(s.dungeon.items).toEqual([]);
    expect(equippedItems(s, 'sarman').pencelik).toBe(null);
    expect(s.purrs).toBeGreaterThan(0);
  });
});

describe('kayıt', () => {
  it('eski kayıt (alan yok) → varsayılan', () => {
    const raw = JSON.parse(serialize(fresh())); delete raw.dungeon;
    const { state, corrupt } = deserialize(JSON.stringify(raw), NOW);
    expect(corrupt).toBe(false);
    expect(state.dungeon).toEqual(defaultDungeon(NOW));
  });
  it('zindan 1 kaydı: eğitim seviyesi L → seviye 1+L, koşu atılmaz', () => {
    const old = { unlocked: true, cat: 'sarman', energy: 2, energyAt: NOW, training: { sarman: 4, yokcins: 2 }, best: { bodrum: 3 }, collars: ['bodrum'], run: { zone: 0, floor: 2, hp: 30, loot: 5, seed: 1 } };
    const d = sanitizeDungeon(old, NOW);
    expect(levelOf(d.xp.sarman).level).toBe(5);
    expect(d.xp.yokcins).toBeUndefined();
    expect(d.collars).toEqual(['bodrum']);
    expect(d.run.floor).toBe(2);
    const s = fresh(); s.dungeon = d;
    expect(fightView(s).intent).toBeTruthy();
    const big = sanitizeDungeon({ ...old, run: { ...old.run, hp: 999 } }, NOW);
    const b = fresh(); b.dungeon = big;
    expect(fightView(b).catHp).toBe(catStats(b, 'sarman').hp);
  });
  it('bozuk alanlar yalnız kendini düşürür', () => {
    const d = sanitizeDungeon({ energy: 'x', run: 5, collars: ['bodrum', 'yok'], items: [{ id: 1, slot: 'zil', rarity: 'epik', value: 5 }, { bad: 1 }] }, NOW);
    expect(d.energy).toBe(MAX_ENERGY);
    expect(d.run).toBe(null);
    expect(d.collars).toEqual(['bodrum']);
    expect(d.items).toHaveLength(1);
    expect(sanitizeDungeon(null, NOW)).toEqual(defaultDungeon(NOW));
  });
  it('yarım dövüş kayıttan aynı turda sürer', () => {
    const s = fresh(); startRun(s, 0, NOW, 3); act(s, 'pence');
    const { state } = deserialize(serialize(s), NOW);
    expect(state.dungeon.run).toEqual(s.dungeon.run);
  });
});
