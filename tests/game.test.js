import VENUE_LAYOUT from '../src/data/venues.json';
import { breedProdMult } from '../src/core/perks.js';
import { describe, it, expect } from 'vitest';
import { createGame, venueRow, shopRows, tapRow, upgradeRows, adoptRow } from '../src/game.js';
import { createState, serialize } from '../src/core/state.js';
import { FRENZY_MS } from '../src/game.js';
import { makeState } from './helpers.js';

const T0 = 1_800_000_000_000;
function memStorage(text = null) {
  const s = { text, backup: undefined };
  return { load: () => s.text, save: (t) => { s.text = t; }, backupCorrupt: (t) => { s.backup = t; }, s };
}
function gameWith(over, now = T0) {
  const st = createState(now); Object.assign(st, over);
  return createGame({ storage: memStorage(serialize(st)), now });
}

describe('oyun', () => {
  it('tick adımı 1 saniyeyle sınırlı', () => {
    const g = gameWith({ items: { ...createState(T0).items, box: 10 } });
    g.tick(5);
    expect(g.state.purrs).toBeCloseTo(10 * 1.03); // tek cins (yaygın) +%3
  });
  it('resume aradaki süreyi bir kez sayar', () => {
    const g = gameWith({ items: { ...createState(T0).items, box: 10 } });
    const r = g.resume(T0 + 2 * 3600 * 1000);
    expect(r.amount).toBeCloseTo(36_000 * 1.03); // çevrimdışı yarı hız
    expect(g.state.lastSeen).toBe(T0 + 2 * 3600 * 1000);
    expect(g.resume(T0 + 2 * 3600 * 1000).amount).toBe(0);
  });
  it('tick ile sayılan süre resume ile tekrar sayılmaz', () => {
    const g = gameWith({ items: { ...createState(T0).items, box: 10 } });
    for (let i = 0; i < 10; i++) g.tick(1);
    const r = g.resume(T0 + 10_000);
    expect(r.amount).toBeCloseTo(0);
    // 10 sn × 10/sn; cinsler tick sırasında açıldığı için +%1..%3 sapma olur, resume ise bir şey eklemez
    expect(g.state.purrs).toBeGreaterThanOrEqual(100);
    expect(g.state.purrs).toBeLessThan(103);
  });
  it('eşya alımı artık cins açmaz: unlock olayı yayılmaz', () => {
    const g = gameWith({ purrs: 15 });
    const events = [];
    g.on('unlock', (e) => events.push(e));
    expect(g.buy('bowl')).toBe(true);
    expect(events).toEqual([]);
    expect(g.state.breeds).toEqual(['sarman']);
  });
  it('mekân satın alınınca +1 bedava sepet ve taşınma olayı; kazanç tek başına taşımaz', () => {
    const g = gameWith({});
    const unlocks = [];
    g.on('unlock', (r) => unlocks.push(r));
    g.addPurrs(3e8);
    expect(g.state.venue).toBe('sokak');
    expect(unlocks).toEqual([]);
    expect(g.moveVenue()).toMatchObject({ venue: 'bahce' });
    expect(g.state.basket.free).toBe(1);
    expect(g.moveVenue()).toMatchObject({ venue: 'kafe' });
    expect(g.state.basket.free).toBe(2);
    expect(unlocks.map((r) => r.venue)).toEqual(['bahce', 'kafe']);
    expect(g.moveVenue()).toBeNull(); // çatı 5e12: para yetmez
    expect(g.state.venue).toBe('kafe');
  });
  it('her 5. altın kedi dokunuşunda +1 bedava sepet', () => {
    const g = gameWith({ stats: { ...createState(T0).stats, golden: 3 } });
    g.golden(T0); // 4
    expect(g.state.basket.free).toBe(0);
    g.golden(T0); // 5
    expect(g.state.basket.free).toBe(1);
    for (let i = 0; i < 5; i++) g.golden(T0); // 10 → +1
    expect(g.state.basket.free).toBe(2);
  });
  it('bedava sepet olayları: mekân, altın kedi, günlük 7. gün, her biri nedeniyle', () => {
    const g = gameWith({ stats: { ...createState(T0).stats, golden: 4 }, daily: { lastDay: '2026-12-13', streak: 6 } });
    const ev = [];
    g.on('freeBasket', (e) => ev.push(e));
    g.golden(T0); // 5. dokunuş
    g.addPurrs(5e4); g.moveVenue(); // bahçe
    g.state.daily = { lastDay: new Date(T0 - 86_400_000).toISOString().slice(0, 10), streak: 6 };
    g.claimDaily(T0);
    expect(ev).toEqual([{ n: 1, reason: 'golden' }, { n: 1, reason: 'venue' }, { n: 1, reason: 'daily' }]);
  });
  it('olay yoksa (4. dokunuş, eşik aşılması) bedava sepet yayılmaz', () => {
    const g = gameWith({});
    const ev = [];
    g.on('freeBasket', (e) => ev.push(e));
    g.addPurrs(2e8);
    expect(ev).toEqual([]);
    g.moveVenue();
    expect(ev).toEqual([{ n: 1, reason: 'venue' }]);
    g.golden(T0);
    expect(ev.length).toBe(1);
  });
  it('hoş geldin bayrağı yalnızca sepet öncesi kayıtta ve bir kez', () => {
    const old = { ...createState(T0), breeds: ['sarman', 'siyah'] };
    delete old.basket; delete old.legacyAdult;
    const store = memStorage(JSON.stringify(old));
    const g = createGame({ storage: store, now: T0 });
    expect(g.welcome).toBe(true);
    expect(g.state.basket.free).toBe(3);
    g.save(T0);
    expect(createGame({ storage: store, now: T0 }).welcome).toBe(false);
    expect(gameWith({}).welcome).toBe(false);
  });
  it('grantFreeBaskets bedava sepet ekler, openBasket açar ve basket olayı yayar', () => {
    const g = gameWith({});
    const ev = [];
    g.on('basket', (r) => ev.push(r));
    expect(g.openBasket('free')).toBeNull();
    g.grantFreeBaskets(2);
    const roll = g.openBasket('free');
    expect(roll).toMatchObject({ isNew: expect.any(Boolean) });
    expect(ev).toEqual([roll]);
    expect(g.state.basket.free).toBe(1);
    expect(g.state.stats.baskets).toBe(1);
  });
  it('openBasket paid: para yetmezse null, hızlı çift dokunuşta ikinci kez açılmaz', () => {
    const g = gameWith({ purrs: 100 });
    expect(g.openBasket('paid')).not.toBeNull();
    expect(g.state.purrs).toBe(0);
    expect(g.openBasket('paid')).toBeNull();
    expect(g.state.purrs).toBe(0);
  });
  it('sepetten 10 açılış "10 sepet" başarımını verir', () => {
    const g = gameWith({});
    const won = [];
    g.on('achievement', (id) => won.push(id));
    g.grantFreeBaskets(10);
    for (let i = 0; i < 10; i++) g.openBasket('free');
    expect(won).toContain('baskets10');
  });
  it('dokunma mırlama kazandırır', () => {
    const g = gameWith({});
    expect(g.tap()).toBe(1);
    expect(g.state.purrs).toBe(1);
  });
  it('bozuk kayıt yedeklenir ve yeni oyun başlar', () => {
    const storage = memStorage('{bozuk');
    const g = createGame({ storage, now: T0 });
    expect(storage.s.backup).toBe('{bozuk');
    expect(g.state.purrs).toBe(0);
  });
  it('save kaydı yazar, reset sıfırlar', () => {
    const storage = memStorage();
    const g = createGame({ storage, now: T0 });
    g.tap(); g.save(T0 + 1000);
    expect(JSON.parse(storage.s.text).purrs).toBe(1);
    g.reset(T0 + 2000);
    expect(g.state.purrs).toBe(0);
    expect(JSON.parse(storage.s.text).purrs).toBe(0);
  });
});

describe('son gözden geçirme düzeltmeleri', () => {
  it('reset ayarları (ses, dil, bildirim) korur', () => {
    const g = gameWith({ purrs: 500, settings: { sound: false, music: false, lang: 'en', notify: true } });
    g.reset(T0 + 1000);
    expect(g.state.purrs).toBe(0);
    expect(g.state.settings).toEqual({ sound: false, music: false, lang: 'en', notify: true });
  });
  it('resume sonrası ilk tick süreyi ikinci kez saymaz', () => {
    const g = gameWith({ items: { ...createState(T0).items, box: 10 } });
    g.resume(T0 + 3600 * 1000);
    const after = g.state.purrs;
    g.tick(5); // arka plandan dönüşteki ilk kare: büyük dt
    expect(g.state.purrs).toBe(after);
    expect(g.state.lastSeen).toBe(T0 + 3600 * 1000);
    g.tick(1);
    expect(g.state.purrs).toBeCloseTo(after + 10 * breedProdMult(g.state));
  });
});

describe('yavrular oyunda', () => {
  it('10. kap alımında açılmış bir kedinin yavrusu doğar ve olay yayılır', () => {
    const g = gameWith({ purrs: 1e6, breeds: ['sarman', 'siyah'] });
    const born = [];
    g.on('kitten', (k) => born.push(k));
    for (let i = 0; i < 10; i++) g.buy('bowl');
    expect(born).toHaveLength(1);
    expect(['sarman', 'siyah']).toContain(born[0].breed);
    expect(g.state.kittens).toHaveLength(1);
  });
  it('yavru oyun saatiyle büyür ve grown olayı yayılır', () => {
    const g = gameWith({ kittens: [{ breed: 'sarman', born: T0 }] });
    const grown = [];
    g.on('grown', (k) => grown.push(k));
    g.resume(T0 + 3600 * 1000);
    expect(grown).toEqual([{ breed: 'sarman', born: T0 }]);
    expect(g.state.grownCats).toBe(1);
  });
  it('poşetli yoldan geçen bonus verir', () => {
    const g = gameWith({});
    expect(g.passerby()).toBe(25);
    expect(g.state.purrs).toBe(25);
  });
});

describe('test parası', () => {
  it('addPurrs mırlama ve toplam kazancı artırır, taşımaz', () => {
    const g = gameWith({});
    const unlocks = [];
    g.on('unlock', (r) => unlocks.push(r));
    g.addPurrs(60_000);
    expect(g.state.purrs).toBe(60_000);
    expect(g.state.totalEarned).toBe(60_000);
    expect(unlocks).toEqual([]);
    expect(g.state.venue).toBe('sokak');
  });
});

describe('dükkân satırları', () => {
  it('sokakta minder kilitli ve bahçe adını gösterir', () => {
    const rows = shopRows(makeState({ purrs: 20 }), 'tr');
    const cushion = rows.find((r) => r.id === 'cushion');
    expect(cushion.locked).toBe(true);
    expect(cushion.lockedLabel).toContain('Arka Bahçe');
    const bowl = rows.find((r) => r.id === 'bowl');
    expect(bowl).toMatchObject({ name: 'Mama Kabı', owned: 0, cost: 15, affordable: true, locked: false });
  });
  it('her satır eşyanın ne işe yaradığını söyler', () => {
    const items = { ...makeState().items, box: 30 };
    const rows = shopRows(makeState({ items }), 'tr');
    const bowl = rows.find((r) => r.id === 'bowl');
    expect(bowl.effect).toBe('Her biri +0.1 mırlama/sn');
    expect(bowl.detail).toBe('Dolu bir kap herkesi toplar.'); // artık cins vaadi yok
    const box = rows.find((r) => r.id === 'box');
    // 30 kutu: 25'te ×2 olmuş → her biri 2, toplam 60, sıradaki eşik 50
    expect(box.effect).toBe('Her biri +2 mırlama/sn');
    expect(box.detail).toBe('Şu an: +60/sn · 50 adette ×2');
  });
  it('yalnızca güncel mekânın eşyaları ve sonraki mekânın kendi eşyaları (kilitli) listelenir', () => {
    const ids = (venue) => shopRows(makeState({ venue }), 'tr').map((r) => r.id);
    // sokakta: sokak eşyaları + bahçe eşyaları (kilitli); kafe/çatı/otel görünmez
    expect(ids('sokak')).toEqual(['bowl', 'box', 'yarn', 'cushion', 'scratcher', 'cathouse']);
    const bahce = shopRows(makeState({ venue: 'bahce' }), 'tr');
    expect(bahce.filter((r) => !r.locked).map((r) => r.id)).toEqual(['bowl_bahce', 'box_bahce', 'yarn_bahce', 'cushion', 'scratcher', 'cathouse']);
    expect(bahce.filter((r) => r.locked).map((r) => r.id)).toEqual(['cattree', 'counter', 'espresso']);
    expect(bahce.some((r) => r.id === 'bowl')).toBe(false);
    // son mekânda 15 eşya, hepsi açık
    const otel = shopRows(makeState({ venue: 'otel' }), 'tr');
    expect(otel).toHaveLength(15);
    expect(otel.some((r) => r.locked)).toBe(false);
  });
  it('sevgi eli satırı dokunma değerinin nasıl değişeceğini söyler', () => {
    expect(tapRow(makeState({ tapLevel: 1 }), 'tr').effect).toBe('Sevme: +2 → +4');
  });
});

describe('geliştirmeler (oyun)', () => {
  it('buyUpgrade alımı purchase olayıyla bildirir ve üretimi artırır', () => {
    const g = gameWith({ purrs: 1000, items: { ...createState(T0).items, bowl: 10 } });
    const events = [];
    g.on('purchase', (id) => events.push(id));
    expect(upgradeRows(g.state, 'tr')).toMatchObject([{ id: 'bowl', tier: 1, name: 'Mama Kabı ×2', affordable: true }]);
    expect(g.buyUpgrade('bowl')).toBe(true);
    expect(events).toEqual(['bowl']);
    expect(g.buyUpgrade('bowl')).toBe(false); // 2. kademe 25 adet ister
    expect(upgradeRows(g.state, 'tr')).toEqual([]);
  });
  it('şerit en fazla 4 satır gösterir', () => {
    const g = gameWith({ venue: 'kafe', items: Object.fromEntries(Object.keys(createState(T0).items).map((k) => [k, 10])) });
    expect(upgradeRows(g.state, 'en')).toHaveLength(4);
  });

  it('adopt: pati alınır, olay yayılır ve kayıt yazılır', () => {
    const g = gameWith({ purrs: 1e9, totalEarned: 1e9, lifetimeEarned: 1e9, venue: 'kafe' });
    const events = [];
    g.on('adopt', (n) => events.push(n));
    expect(g.adopt(T0 + 5)).toBe(1);
    expect(events).toEqual([1]);
    expect(g.state.paws).toBe(1);
    expect(g.state.venue).toBe('sokak');
    expect(g.state.purrs).toBe(0);
    expect(g.state.stats.adoptions).toBe(1);
  });
  it('adopt: alınabilir pati yokken olay yok, durum aynı', () => {
    const g = gameWith({ purrs: 100, totalEarned: 100, lifetimeEarned: 100 });
    const events = [];
    g.on('adopt', (n) => events.push(n));
    expect(g.adopt(T0 + 5)).toBe(0);
    expect(events).toEqual([]);
    expect(g.state.purrs).toBe(100);
  });
  it('adoptRow: kart satırı alınabilir pati ve bonusu söyler', () => {
    const g = gameWith({ lifetimeEarned: 8e9, totalEarned: 8e9 });
    expect(adoptRow(g.state, 'tr')).toMatchObject({ gain: 2, enabled: true, bonusPct: 0 });
    const h = gameWith({ lifetimeEarned: 1e8, totalEarned: 1e8, paws: 0 });
    expect(adoptRow(h.state, 'en')).toMatchObject({ gain: 0, enabled: false });
  });

  it('başarım: 100 dokunuş sayaçla başarım olayı verir, bonus üretime girer', () => {
    const g = gameWith({ items: { ...createState(T0).items, bowl: 10 } });
    const won = [];
    g.on('achievement', (id) => won.push(id));
    for (let i = 0; i < 100; i++) g.tap();
    expect(g.state.stats.taps).toBe(100);
    expect(won).toEqual(['taps100']);
    for (let i = 0; i < 5; i++) g.tap();
    expect(won).toEqual(['taps100']);
    expect(g.state.achievements).toContain('taps100');
  });
  it('başarım: yoldan geçen sayacı, yavru sayacı ve geliştirme sonrası denetim', () => {
    const g = gameWith({ purrs: 1e12, totalEarned: 1e12, venue: 'kafe', items: { ...createState(T0).items, box_kafe: 10 } });
    const won = [];
    g.on('achievement', (id) => won.push(id));
    g.passerby();
    expect(g.state.stats.passerby).toBe(1);
    expect(g.buyUpgrade('box_kafe')).toBe(true);
    expect(won).toContain('upgrade1');
  });
  it('başarım: yavru doğunca kittensBorn artar ve ilk yavru başarımı gelir', () => {
    const g = gameWith({ purrs: 1e9, items: { ...createState(T0).items, box: 9 } }, T0);
    const won = [];
    g.on('achievement', (id) => won.push(id));
    g.buy('box'); // 10. adet yavru doğurur (shouldBirth)
    {
      expect(g.state.stats.kittensBorn).toBe(1);
      expect(won).toContain('kitten1');
    }
    expect(g.state.items.box).toBe(10);
  });

describe('altın kedi ve coşku', () => {
  const boxes = () => ({ items: { ...createState(T0).items, box: 10 }, breeds: [] });
  it('golden sonrası 30 sn üretim ×5, 31. sn ×1', () => {
    const g = gameWith(boxes());
    g.golden(T0);
    expect(FRENZY_MS).toBe(30_000);
    expect(g.state.frenzyUntil).toBe(T0 + 30_000);
    g.tick(1); // 0-1 sn: ×5
    expect(g.state.purrs).toBeCloseTo(50, -1); // cins/başarım bonusları birkaç % ekleyebilir
    for (let i = 0; i < 29; i++) g.tick(1); // 30. sn dolana dek
    expect(g.state.purrs).toBeCloseTo(1500, -2);
    const at30 = g.state.purrs;
    g.tick(1); // 31. sn: ×1
    expect(g.state.purrs - at30).toBeCloseTo(10, 0);
  });
  it('saat geri alınınca coşku uzamaz', () => {
    const g = gameWith(boxes());
    g.golden(T0);
    g.resume(T0 - 3600_000); // saat 1 saat geri alındı
    expect(g.state.frenzyUntil).toBeLessThanOrEqual(T0 - 3600_000 + FRENZY_MS);
  });
  it('DEV addPaw: bonus pati, bekleyen patiyi değiştirmez', () => {
    const g = gameWith({ lifetimeEarned: 2.5e11, totalEarned: 2.5e11, paws: 5 });
    expect(adoptRow(g.state, 'tr').gain).toBe(1);
    g.addPaw();
    expect(g.state.paws).toBe(6);
    expect(g.state.bonusPaws).toBe(1);
    expect(g.state.lifetimeEarned).toBe(2.5e11);
    expect(adoptRow(g.state, 'tr').gain).toBe(1);
  });
  it('golden sayacı artırır, olay yayar ve başarımı denetler', () => {
    const g = gameWith({ ...boxes(), stats: { ...createState(T0).stats, golden: 9 } });
    const ev = [];
    g.on('golden', () => ev.push('golden'));
    g.on('achievement', (id) => ev.push(id));
    g.golden(T0);
    expect(g.state.stats.golden).toBe(10);
    expect(ev).toEqual(['golden', 'golden10']);
  });
  it('coşku sürerken uygulama kapanıp açılınca çevrimdışı kazanç ×1', () => {
    const g = gameWith(boxes());
    g.golden(T0);
    const r = g.resume(T0 + 20_000);
    expect(r.amount).toBeCloseTo(100 * 1.03, 0); // 20 sn × 10/sn × yarı hız × tek cins; ×5 olsaydı 500
  });
});

  it('geliştirme alınınca tam bir kez upgrade olayı yayılır; yetersiz parada yayılmaz', () => {
    const g = gameWith({ items: { ...createState(T0).items, bowl: 10 }, purrs: 10 });
    const got = [];
    g.on('upgrade', (e) => got.push(e));
    expect(g.buyUpgrade('bowl')).toBe(false);
    expect(got).toEqual([]);
    g.state.purrs = 1000;
    expect(g.buyUpgrade('bowl')).toBe(true);
    expect(got).toEqual([{ itemId: 'bowl', tier: 1 }]);
  });
  it('upgradeRows her satırda alınacak kademeyi verir', () => {
    const s = makeState();
    s.items.bowl = 25; s.upgrades.bowl = 1;
    expect(upgradeRows(s, 'tr')[0]).toMatchObject({ id: 'bowl', tier: 2 });
  });
});

describe('eşya yerleşimi (oyun)', () => {
  it('moveItem bulunulan mekânda kaydeder ve zemine sıkıştırır; resetLayout sıfırlar', () => {
    const g = gameWith({ items: { ...createState(T0).items, bowl: 1 } });
    expect(g.moveItem('bowl', { x: -40, y: 0 }, 12)).toEqual({ x: 6, y: VENUE_LAYOUT.sokak.floor.minY });
    expect(g.state.placements.sokak.bowl).toEqual({ x: 6, y: VENUE_LAYOUT.sokak.floor.minY });
    g.resetLayout();
    expect(g.state.placements.sokak).toBeUndefined();
  });
  it('başka mekânın eşyası taşınamaz', () => {
    const g = gameWith({ venue: 'bahce' });
    expect(g.moveItem('bowl', { x: 40, y: 180 }, 12)).toBeNull();
    expect(g.state.placements.bahce).toBeUndefined();
  });
});

describe('mekân satırı', () => {
  it('sıradaki mekânın adı ve fiyatı; para yetince alınabilir; otelde yok', () => {
    const r = venueRow(makeState({ purrs: 2e4 }), 'tr');
    expect(r).toMatchObject({ venue: 'bahce', cost: 2.5e4, affordable: false });
    expect(r.name).toContain('Arka Bahçe');
    expect(venueRow(makeState({ purrs: 2.5e4 }), 'tr').affordable).toBe(true);
    expect(venueRow(makeState({ venue: 'otel', purrs: 1e20 }), 'en')).toBeNull();
    expect(venueRow(makeState({ venue: 'kafe' }), 'en').name).toContain('Rooftop');
  });
});


describe('inceleme düzeltmeleri (2026-12-18)', () => {
  it('arka plandaki aralıklı kayıt "sen yokken" süresini silmez', () => {
    const storage = memStorage();
    const g = createGame({ storage, now: T0 });
    g.state.items.box = 10;
    g.save(T0); // sekme gizlendi
    for (let k = 1; k <= 360; k++) g.save(T0 + k * 10_000); // gizliyken 10 sn'de bir kayıt, 1 saat
    expect(g.state.lastSeen).toBe(T0);
    const r = g.resume(T0 + 3600 * 1000);
    expect(r.seconds).toBe(3600);
    expect(r.amount).toBeGreaterThan(0);
    // yeniden yükleme de aynı süreyi görür
    expect(JSON.parse(storage.s.text).lastSeen).toBe(T0);
  });
  it("kayıt lastSeen'i ileri taşımaz, saat geri alınınca şimdiye çeker", () => {
    const g = gameWith({});
    g.save(T0 - 5000);
    expect(g.state.lastSeen).toBe(T0 - 5000);
  });
  it('tanınmayan cins kayıttan atılır', () => {
    const raw = { ...createState(T0), breeds: ['sarman', 'yokcins'], stars: { yokcins: 2, siyah: 1 }, legacyAdult: ['yokcins'], kittens: [{ breed: 'yokcins', born: T0 }] };
    const g = createGame({ storage: memStorage(JSON.stringify(raw)), now: T0 });
    expect(g.state.breeds).toEqual(['sarman']);
    expect(g.state.stars).toEqual({ siyah: 1 });
    expect(g.state.legacyAdult).toEqual([]);
    expect(g.state.kittens).toEqual([]);
  });
});

describe('toplu alım (oyun)', () => {
  it('buy(id, 10) on tane alır, parası yetmezse hiç almaz; her 10. alımda yavru doğar', () => {
    const g = gameWith({ purrs: 1e9 });
    expect(g.buy('bowl', 10)).toBe(true);
    expect(g.state.items.bowl).toBe(10);
    expect(g.state.kittens.length).toBe(1);
    g.state.purrs = 1;
    expect(g.buy('bowl', 10)).toBe(false);
    expect(g.state.items.bowl).toBe(10);
  });
  it('shopRows max kipinde alınabilecek adedi ve toplam fiyatı verir', () => {
    const r = shopRows(makeState({ purrs: 1e6 }), 'tr', 'max').find((x) => x.id === 'bowl');
    expect(r.count).toBeGreaterThan(10);
    expect(r.affordable).toBe(true);
  });
});
