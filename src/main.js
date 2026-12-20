import BREEDS from './data/breeds.json';
import { ITEMS, VENUES, itemArt } from './data/items.js';
import { createGame, adoptRow } from './game.js';
import { frenzyMs, frenzyMult } from './core/perks.js';
import { storage } from './platform/storage.js';
import { haptic, onAppState, isNative } from './platform/native.js';
import { notify } from './platform/notify.js';
import { cloud } from './platform/cloud.js';
import { chooseSave } from './core/cloudsave.js';
import { returnDelaySec, shouldAskNotify } from './core/notify.js';
import { detectLang, t } from './core/i18n.js';
import { formatNumber } from './core/format.js';
import { isFrenzy } from './core/economy.js';
import { loadAssets } from './scene/assets.js';
import { createScene } from './scene/scene.js';
import { createHud } from './ui/hud.js';
import { createShop } from './ui/shop.js';
import { createDungeonTab, openDungeonRun } from './ui/dungeon.js';
import { isUnlocked } from './core/dungeon.js';
import { createAlbum } from './ui/album.js';
import { NAME_MAX } from './core/names.js';
import { itemSlots } from './core/placements.js';
import { createTapRate } from './core/tapRate.js';
import { createSettings } from './ui/settings.js';
import { createBasketCard, showOdds, showOpening, preloadBasketFx, albumBadge } from './ui/basket.js';
import { showModal } from './ui/modal.js';
import { showToast, floatText, burstAt } from './ui/toast.js';
import { audio } from './audio.js';
import { VENUE_PRICES, nextVenue, venueCost, moveVenue } from './core/progress.js';
import { el, icon, assetUrl, pixelFit, setArtSrc } from './ui/dom.js';
import PEOPLE from './data/people.json';

const SAVE_EVERY_MS = 10_000;
// açılış ekranı en az bu kadar görünür (oyun daha erken hazır olsa da), sonra yavaşça kaybolur;
// otomatik testlerde beklenmez
const SPLASH_MIN_MS = navigator.webdriver ? 0 : 1600;
const SPLASH_FADE_MS = 450;

function hideLoading() {
  const node = document.getElementById('loading');
  const wait = Math.max(0, SPLASH_MIN_MS - performance.now());
  if (!SPLASH_MIN_MS) { node.remove(); return; }
  setTimeout(() => {
    node.classList.add('hide');
    setTimeout(() => node.remove(), SPLASH_FADE_MS);
  }, wait);
}
const OFFLINE_MODAL_MIN_SEC = 60;

/** Ayarlardaki test paneli (hızlı para, pati, sepet…): geliştirmede ve VITE_TEST_TOOLS=1 ile derlenen test sitesinde. */
const TEST_TOOLS = import.meta.env.DEV || import.meta.env.VITE_TEST_TOOLS === '1';

await storage.init(); // uygulamada kalıcı kayıt önce belleğe alınır
await pickCloudSave();

/** iCloud'da daha ileri bir kayıt varsa (ör. yeni telefon) onu kullanır; telefonda da oynanmışsa önce sorar. */
async function pickCloudSave() {
  const cloudText = await cloud.load();
  const pick = chooseSave(storage.load(), cloudText, Date.now());
  if (pick.use === 'local') return;
  if (pick.use === 'ask') {
    const l = detectLang(navigator.language);
    const asked = showModal({
      title: t(l, 'cloud.found.title'),
      body: t(l, 'cloud.found.body', { n: formatNumber(pick.summary.lifetime), cats: pick.summary.breeds }),
      button: t(l, 'cloud.found.yes'), cancel: t(l, 'cloud.found.no'),
    });
    document.querySelector('.modal-overlay:last-of-type').style.zIndex = 50; // açılış ekranının üstünde
    if (!(await asked)) return;
  }
  storage.save(cloudText);
}
const game = createGame({ storage, now: Date.now() });
const debugVenue = import.meta.env.DEV ? applyDebugParams(game) : null;
audio.setEnabled(game.state.settings.sound);
const lang = () => game.state.settings.lang ?? detectLang(navigator.language);

async function start() {
  const assets = await loadAssets(BREEDS, ITEMS.map((i) => i.id), VENUES, PEOPLE.people.map((p) => p.id), PEOPLE.dog.dogs);
  const canvas = document.getElementById('scene');
  const wrap = document.getElementById('scene-wrap');
  const scene = createScene(canvas, assets);
  const app = document.getElementById('app');
  const hudEl = document.getElementById('hud');
  const handle = document.getElementById('handle');
  const tabsEl = document.getElementById('tabs');
  const PANEL_OPEN = 0.4; // panel yüksekliği: ekranın %40'ı (style.css ile aynı)
  // Kedilerin alanını sayacın altı ile panelin üstü arasına ortalar; panel kapanınca sahne aşağı iner.
  const fit = () => {
    const h = wrap.clientHeight;
    const top = hudEl.getBoundingClientRect().bottom;
    const panel = app.classList.contains('collapsed') ? 0 : h * PANEL_OPEN;
    const bottom = tabsEl.getBoundingClientRect().top - handle.offsetHeight - panel;
    scene.resize(wrap.clientWidth, h, top, bottom);
  };
  addEventListener('resize', fit);

  const hud = createHud(document.getElementById('hud'));
  const tapRate = createTapRate(); // anlık dokunuş mırlaması (HUD)
  const shop = createShop(document.getElementById('tab-items'), {
    onBuy: (id, n, ev) => { if (game.buy(id, n)) celebrate(ev); },
    onBuyUpgrade: (id, ev) => { if (game.buyUpgrade(id)) celebrate(ev); },
    onBuyTap: (ev) => { if (game.buyTap()) celebrate(ev); },
    onAdopt: () => confirmAdopt(),
    onMoveVenue: (ev) => { if (game.moveVenue()) celebrate(ev); },
  });
  // albüm sekmesi: üstte Kedi Sepeti kartı (kendi küçük güncellemesi), altında albüm
  const albumTab = document.getElementById('tab-album');
  const basketEl = el('div');
  const albumEl = el('div');
  albumTab.append(basketEl, albumEl);
  const album = createAlbum(albumEl, BREEDS, assets.manifest, { onRename: (b) => renameUi(b) });
  const basketCard = createBasketCard(basketEl, {
    onOpen: (kind) => openBasketUi(kind),
    onOdds: () => { audio.unlock(); showOdds(game.state, lang()); },
  });
  /** Albümde kediye dokununca isim penceresi. */
  async function renameUi(breed) {
    const l = lang();
    const input = el('input.rename-input', { type: 'text', maxLength: NAME_MAX, value: game.state.names?.[breed] || '', autocomplete: 'off', 'aria-label': t(l, 'album.rename.title') });
    setTimeout(() => { input.focus(); input.select(); }, 50);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.closest('.modal')?.querySelector('.primary')?.click(); });
    const ok = await showModal({ title: t(l, 'album.rename.title'), body: t(l, 'album.rename.body', { breed: t(l, `breed.${breed}`) }), extra: input,
      button: t(l, 'album.rename.save'), cancel: t(l, 'album.rename.cancel') });
    if (ok && game.renameCat(breed, input.value)) { game.save(Date.now()); refreshUi(); }
  }
  preloadBasketFx().catch(() => {}); // başarısızsa açılışta yeniden denenir
  // zindan sekmesi ve dövüş katmanı
  const runDungeon = () => openDungeonRun({
    state: game.state, lang: lang(), frames: assets.manifest.idle.frames,
    actFn: (a) => { const r = game.dungeonAct(a); game.save(Date.now()); return r; },
    leaveFn: () => { const n = game.dungeonLeave(); game.save(Date.now()); return n; },
    onDone: () => refreshUi(),
  });
  const dungeonTab = createDungeonTab(document.getElementById('tab-dungeon'), {
    frames: assets.manifest.idle.frames,
    onTrain: (b) => { if (game.dungeonTrain(b)) { haptic('light'); audio.play('buy'); refreshUi(); } },
    onPick: (b) => { game.dungeonPick(b); refreshUi(); },
    onEnter: (zone) => { if (game.dungeonEnter(zone, Date.now())) { game.save(Date.now()); runDungeon(); } },
    onResume: () => runDungeon(),
    onEquip: (b, id) => { if (game.dungeonEquip(b, id)) { haptic('light'); refreshUi(); } },
    onUnequip: (b, slot) => { game.dungeonUnequip(b, slot); refreshUi(); },
    onSalvage: (id) => { if (game.dungeonSalvage(id)) { audio.play('buy'); refreshUi(); } },
  });
  /** Zindan açılınca bir kez kısa bildirim; sekmede "!" ilk girişe dek kalır (pencere yığılmasın diye modal yok). */
  let dungeonAnnounced = false;
  function announceDungeon() {
    if (dungeonAnnounced || game.state.dungeon.unlocked || !isUnlocked(game.state)) return;
    dungeonAnnounced = true;
    showToast(t(lang(), 'dungeon.open.toast'), 'trophy');
  }
  const settings = createSettings(document.getElementById('tab-settings'), {
    onSound: (on) => { game.state.settings.sound = on; audio.setEnabled(on); },
    // bildirim ayarı yalnızca uygulamada görünür; açarken izin yoksa iPhone sorar, reddedildiyse nereden açılacağı söylenir
    onNotify: isNative ? async (on) => {
      if (on && !(await notify.ask())) { showToast(t(lang(), 'notify.denied')); on = false; }
      game.state.settings.notify = on;
      if (!on) notify.cancelReturn();
      game.save(Date.now()); refreshUi();
    } : null,
    onLang: (l) => { game.state.settings.lang = l; document.documentElement.lang = l; },
    // test paneli: geliştirmede ve arkadaş testi sitesinde (VITE_TEST_TOOLS=1, GitHub Pages); mağaza sürümüne girmez
    onCheat: TEST_TOOLS ? (v) => {
      if (v === 'paw') game.addPaw();
      else if (v === 'golden') scene.spawnGolden();
      else if (v === 'day') { game.advanceDay(); showDaily(); }
      else if (v === 'basket') game.grantFreeBaskets(5);
      else game.addPurrs(v === 'x10' ? Math.max(1000, game.state.purrs * 9) : v);
      refreshUi();
    } : undefined,
    onReset: () => { game.reset(Date.now()); },
    onResetLayout: () => { game.resetLayout(); },
  });

  // alt panel: tutamağa dokun ya da aşağı/yukarı kaydır
  const setCollapsed = (on) => { app.classList.toggle('collapsed', on); fit(); };
  // tutup sürükleyince panel parmağı izler; bırakınca yöne göre açılır/kapanır, dokununca aç/kapa
  const panelEl = document.getElementById('panel');
  let drag = null;
  handle.addEventListener('pointerdown', (e) => {
    drag = { y: e.clientY, h: panelEl.offsetHeight, max: wrap.clientHeight * PANEL_OPEN, moved: false, wasCollapsed: app.classList.contains('collapsed') };
    try { handle.setPointerCapture(e.pointerId); } catch { /* sentetik işaretçi */ }
  });
  handle.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(dy) < 6) return;
    drag.moved = true;
    app.classList.add('dragging');
    app.classList.remove('collapsed');
    panelEl.style.height = `${Math.max(0, Math.min(drag.max, drag.h - dy))}px`;
  });
  const endDrag = (e) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    const dy = e.clientY - d.y;
    app.classList.remove('dragging');
    panelEl.style.height = '';
    if (!d.moved) setCollapsed(!d.wasCollapsed);
    else if (dy > 30) setCollapsed(true);
    else if (dy < -30) setCollapsed(false);
    else setCollapsed(d.wasCollapsed);
  };
  handle.addEventListener('pointerup', endDrag);
  handle.addEventListener('pointercancel', endDrag);

  // sekmeler
  const tabs = [...document.querySelectorAll('#tabs button')];
  const selectTab = (name) => {
    if (name === 'dungeon' && !game.state.dungeon.unlocked) { game.state.dungeon.unlocked = true; game.save(Date.now()); }
    setCollapsed(false);
    tabs.forEach((x) => x.classList.toggle('active', x.dataset.tab === name));
    document.querySelectorAll('.tab-page').forEach((p) => p.classList.toggle('active', p.id === `tab-${name}`));
  };
  // açık sekmeye yeniden dokununca panel kapanır
  tabs.forEach((b) => b.addEventListener('click', () => {
    if (b.classList.contains('active') && !app.classList.contains('collapsed')) setCollapsed(true);
    else selectTab(b.dataset.tab);
  }));

  function celebrate(ev) {
    audio.play('buy');
    haptic('medium');
    const btn = ev?.currentTarget;
    if (btn) {
      const r = btn.getBoundingClientRect();
      burstAt(r.left + r.width / 2, r.top + r.height / 2);
      const row = btn.closest('.row');
      row?.classList.remove('flash'); void row?.offsetWidth; row?.classList.add('flash');
    }
  }
  game.on('purchase', (id) => scene.puff(id));
  game.on('upgrade', ({ itemId, tier }) => later(() => {
    scene.celebrateUpgrade(itemId);
    showToast(t(lang(), 'upgrade.toast', { item: t(lang(), `item.${itemId}.name`), n: tier }), pixelFit(setArtSrc(el('img.toast-item', { alt: '' }), assetUrl(itemArt(itemId, tier)), assetUrl(itemArt(itemId, 0))), 32, assetUrl(itemArt(itemId, 0))));
  }));

  // Kedi Sepeti açılışı. `opening` açık katman varken ikinci açılışı engeller (hızlı çift dokunuş);
  // katman açıkken olan sahne kutlaması ve başarım bildirimleri katman kapanınca gösterilir.
  let opening = false;
  const afterOpening = [];
  const later = (fn) => (opening ? afterOpening.push(fn) : fn());
  function openBasketUi(kind) {
    if (opening) return;
    audio.unlock();
    opening = true; // olay dinleyicileri (basket, achievement) bunu görsün diye çekilişten ÖNCE
    const roll = game.openBasket(kind);
    if (!roll) { opening = false; return; }
    const legacy = game.state.legacyAdult.includes(roll.breed); // eski yetişkin: ★ kazanır ama büyümez
    refreshUi();
    const done = () => { opening = false; afterOpening.splice(0).forEach((fn) => fn()); refreshUi(); };
    // katman yüklenemezse (ör. efekt dosyası alınamadı) kilit açık kalmasın; sonuç zaten kaydedildi
    // ama oyuncu görsün diye kısa bir bildirimle de söylenir
    const failed = () => { showToast(basketResultText(roll, lang()), 'basket'); done(); };
    showOpening({
      roll, lang: lang(), legacy, cats: assets.cats, catManifest: assets.manifest,
      play: (name) => audio.play(name),
      onClose: done,
    }).catch(failed);
  }
  /** Sonucun tek satırlık özeti (katman açılamazsa bildirim olarak). */
  function basketResultText(roll, l) {
    const breed = roll.name ? `${roll.name} (${t(l, `breed.${roll.breed}`)})` : t(l, `breed.${roll.breed}`);
    if (roll.refund > 0) return t(l, 'basket.refund', { n: formatNumber(roll.refund) });
    return roll.isNew ? t(l, 'basket.fallbackNew', { breed }) : t(l, 'basket.fallbackStar', { breed, n: roll.stars });
  }
  // yıldız arttıysa kedi büyür (yeni cins yavru olarak belirir, iade = 5★ zaten tam boy)
  game.on('basket', (r) => {
    if (r.isNew || r.refund) return;
    const legacy = game.state.legacyAdult.includes(r.breed);
    later(() => scene.celebrateGrow(r.breed, { puff: !legacy }));
  });
  // bedava sepet hediyeleri: sessiz kalmasın, açılış katmanı açıksa kapanınca bildirilir
  game.on('freeBasket', ({ n, reason }) => later(() => showToast(t(lang(), `basket.freeGot.${reason}`, { n }), 'basket')));

  // kedileri sahiplendir: önce onay penceresi, sonra sahne sokağa döner
  async function confirmAdopt() {
    const r = adoptRow(game.state, lang());
    if (!r.enabled) return;
    const l = lang();
    const ok = await showModal({
      title: t(l, 'adopt.confirm.title'),
      body: t(l, 'adopt.confirm.gain', { n: formatNumber(r.gain), p: r.newBonusPct }),
      extra: el('div.modal-lists', {}, el('p.resets', {}, t(l, 'adopt.confirm.resets')), el('p.keeps', {}, t(l, 'adopt.confirm.keeps'))),
      button: t(l, 'adopt.confirm.yes'),
      cancel: t(l, 'adopt.confirm.no'),
    });
    if (!ok) return;
    const n = game.adopt(Date.now());
    if (n > 0) { audio.play('unlock'); requestAnimationFrame(fit); refreshUi(); }
  }
  game.on('golden', () => showToast(t(lang(), 'golden.toast', { s: frenzyMs(game.state) / 1000, m: frenzyMult(game.state) }), 'paw'));
  game.on('achievement', (id) => later(() => { audio.play('unlock'); showToast(t(lang(), 'achievement.won', { name: t(lang(), `ach.${id}.name`) }), 'trophy'); }));
  game.on('adopt', (n) => showToast(t(lang(), 'adopt.done', { n: formatNumber(n) }), 'paw'));

  // yumak yuvarlanınca yeni yeri kaydedilir
  scene.setNudgeHandler((id, pos) => game.moveItem(id, pos, scene.itemWidth(id)));

  // ilk adımlar: hiç dokunmamış oyuncuya "kedilere dokun" ipucu
  const FIRST_STEP_TAPS = 10;
  const firstSteps = () => game.state.stats.taps < FIRST_STEP_TAPS && game.state.daily.lastDay === null;
  let dailyDeferred = false;
  let tapHint = game.state.stats.taps === 0 ? el('div.tap-hint', {}, icon('heart', '.x2'), el('span', {}, t(lang(), 'hint.tap'))) : null;
  if (tapHint) document.getElementById('hud-spacer').append(tapHint);
  // dokunma: kısa dokunuş mırlama verir; eşyanın üstüne basılı tutunca eşya kalkar ve sürüklenir
  let taps = 0;
  const HOLD_MS = 500; // bu kadar basılı tutunca eşya kalkar
  const HOLD_SLOP = 4; // CSS px: bundan fazla kayarsa basış iptal (ne dokunuş ne tutma)
  let press = null; // eşya üstündeki basış: {id, x, y, lifted, timer}
  const local = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function tapAt(e, x, y) {
    const cat = scene.hitTest(x, y);
    const amount = game.tap();
    if (tapHint) { tapHint.remove(); tapHint = null; }
    if (dailyDeferred && game.state.stats.taps >= FIRST_STEP_TAPS) { dailyDeferred = false; showDaily(); }
    tapRate.add(amount, performance.now());
    if (cat) { scene.react(cat); haptic('light'); }
    audio.play(++taps % 7 === 0 ? 'meow' : 'tap');
    floatText(e.clientX, e.clientY, `+${formatNumber(amount)}`);
  }
  canvas.addEventListener('pointerdown', (e) => {
    audio.unlock();
    const [x, y] = local(e);
    if (scene.hitPerson(x, y)) {
      const bonus = game.passerby();
      audio.play('buy');
      floatText(e.clientX, e.clientY, `+${formatNumber(bonus)}`);
      showToast(t(lang(), 'passerby'), 'fish');
      return;
    }
    if (scene.hitGolden(x, y)) {
      game.golden(game.state.lastSeen);
      audio.play('unlock');
      haptic('success');
      floatText(e.clientX, e.clientY, `×${frenzyMult(game.state)}`);
      return;
    }
    const itemId = press ? null : scene.hitItem(x, y);
    if (!itemId) { tapAt(e, x, y); return; }
    // eşyanın üstü: dokunuş mu tutma mı, parmak kalkınca ya da süre dolunca belli olur
    try { canvas.setPointerCapture(e.pointerId); } catch { /* sentetik ya da bitmiş işaretçi */ }
    press = { id: itemId, pointerId: e.pointerId, x: e.clientX, y: e.clientY, lifted: false };
    press.timer = setTimeout(() => {
      if (!press) return;
      if (!scene.liftItem(press.id)) { press = null; return; } // eşya bu arada gitti (mekân değişti)
      press.lifted = true;
      audio.play('buy');
      navigator.vibrate?.(15);
    }, HOLD_MS);
  });
  // yalnızca eşyaya basan parmağın olayları basışı etkiler (ikinci parmak normal dokunuştur)
  const mine = (e) => press && e.pointerId === press.pointerId;
  canvas.addEventListener('pointermove', (e) => {
    if (!mine(e)) return;
    if (press.lifted) { scene.dragItem(...local(e)); return; }
    // parmak kaydı: tutma iptal, ama dokunuş sayılır (hızlı tıklarken parmak kayabilir)
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > HOLD_SLOP) { clearTimeout(press.timer); press = null; tapAt(e, ...local(e)); }
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!mine(e)) return;
    clearTimeout(press.timer);
    const p = press;
    press = null;
    if (p.lifted) {
      const r = scene.dropItem(game.state);
      if (r) { game.moveItem(r.id, r, scene.itemWidth(r.id)); audio.play('tap'); }
    } else {
      tapAt(e, ...local(e));
    }
  });
  canvas.addEventListener('pointercancel', (e) => {
    if (!mine(e)) return;
    clearTimeout(press.timer);
    if (press.lifted) scene.cancelLift();
    press = null;
  });

  /** Mekân penceresindeki resim: mekânı tanıtan duvar ve zeminin başı (sahne y 80–192), tam piksel 2×. */
  function venueShot(venue) {
    const c = el('canvas.modal-venue', { width: 112, height: 112 });
    c.getContext('2d').drawImage(assets.venues[venue], 0, 80, 112, 112, 0, 0, 112, 112);
    return c;
  }

  /** İlk taşınmadan sonra bir kez: önce oyunun kendi penceresi, oyuncu isterse iPhone'un izin penceresi. */
  async function askNotify(venue) {
    if (!shouldAskNotify(game.state, { native: isNative, venue })) return;
    const yes = await showModal({ title: t(lang(), 'notify.ask.title'), body: t(lang(), 'notify.ask.body'), button: t(lang(), 'notify.ask.yes'), cancel: t(lang(), 'notify.ask.no') });
    game.state.settings.notify = yes ? await notify.ask() : false;
    game.save(Date.now());
  }

  // mekân açılışı (cinsler artık yalnızca Kedi Sepeti'nden gelir; onların ekranı açılış katmanıdır)
  game.on('unlock', ({ venue, refund }) => {
    if (!venue) return;
    audio.play('unlock');
    haptic('success');
    requestAnimationFrame(fit);
    const moved = t(lang(), 'moved', { venue: t(lang(), `venue.${venue}`) });
    showModal({
      title: t(lang(), `venue.${venue}`),
      // önceki mekânın eşyaları yenilendiyse geri gelen mırlama da söylenir
      body: refund > 0 ? `${moved} ${t(lang(), 'moved.refund', { n: formatNumber(refund) })}` : moved,
      button: 'OK',
      image: venueShot(venue),
    }).then(() => askNotify(venue)).then(() => announceDungeon());
    // kutlama: resmin ortasından kalpler fışkırır
    requestAnimationFrame(() => {
      const r = document.querySelector('.modal-venue')?.getBoundingClientRect();
      if (r) { burstAt(r.left + r.width / 2, r.top + r.height / 2, 16); setTimeout(() => burstAt(r.left + r.width / 2, r.top + r.height / 3, 12), 250); }
    });
  });

  // yavrular
  game.on('kitten', (k) => { audio.play('meow'); showToast(t(lang(), 'kitten.born', { name: k.name || t(lang(), `breed.${k.breed}`), breed: t(lang(), `breed.${k.breed}`) }), 'heart'); });
  game.on('grown', (k) => showToast(t(lang(), 'kitten.grown', { name: k.name || t(lang(), `breed.${k.breed}`) }), 'heart'));
  if (import.meta.env.DEV) {
    window.__kedi = {
      game, scene, showToast, // showToast: yalnızca ekran görüntüsü/test için
      slot: (id) => itemSlots(game.state, game.state.venue)[id], // etkin eşya konumu
      // yalnızca ekran görüntüsü için: verilen sonucu durumu değiştirmeden gösterir
      showOpening: (roll) => showOpening({ roll, lang: lang(), cats: assets.cats, catManifest: assets.manifest }),
    };
  }

  // oyun kapalıyken kazanç
  // günlük ödül penceresi: aynı anda tek pencere (çevrimdışı pencere bitince açılır)
  let dailyOpen = false;
  async function showDaily() {
    if (import.meta.env.DEV && window.__skipDaily) return; // tarayıcı testleri (yalnızca geliştirme)
    const r = game.dailyAvailable(Date.now());
    if (!r || dailyOpen) return;
    dailyOpen = true;
    const l = lang();
    const boxes = el('div.daily-days', {}, ...Array.from({ length: 7 }, (_, i) => {
      const n = i + 1;
      const cls = n < r.day ? '.done' : n === r.day ? '.today' : '';
      return el(`div.daily-box${cls}`, {}, el('span.daily-n', {}, String(n)), el('span.daily-ico', {}, icon(n < r.day ? 'check' : n === 7 ? 'paw' : 'fish')));
    }));
    const extra = el('div.daily-extra', {}, boxes,
      r.paw ? el('p.daily-paw', {}, icon('paw'), ' ', t(l, 'daily.paw')) : null,
      r.basket ? el('p.daily-paw.daily-basket', {}, icon('basket'), ' ', t(l, 'daily.basket')) : null);
    await showModal({
      title: t(l, 'daily.title'),
      body: t(l, r.day === 1 ? 'daily.body1' : 'daily.body', { n: r.day, amount: formatNumber(r.amount) }),
      extra,
      button: t(l, 'daily.claim'),
    });
    dailyOpen = false;
    if (game.claimDaily(Date.now())) { audio.play('unlock'); refreshUi(); }
  }
  game.on('daily', (r) => showToast(t(lang(), 'daily.got', { n: formatNumber(r.amount) }), 'fish'));

  const welcome = async (r) => {
    if (r.seconds >= OFFLINE_MODAL_MIN_SEC && r.amount > 0) {
      await showModal({
      title: t(lang(), 'offline.title'),
      body: t(lang(), 'offline.body', { n: formatNumber(r.amount) }),
      button: t(lang(), 'offline.ok'),
      });
    }
    // yepyeni oyuncu önce kediye dokunmayı öğrensin: günlük ödül ilk 10 dokunuştan sonra gelir
    if (firstSteps()) dailyDeferred = true;
    else await showDaily();
    await showWelcomeOnce();
    await showRenewedOnce();
    announceDungeon();
  };
  // mekân eşyaları öncesi kayıt: eşyalar yüklemede bir kez yenilendi, oyuncuya bir kez söylenir
  let renewedPending = game.renewedOnLoad;
  async function showRenewedOnce() {
    if (!(renewedPending > 0)) return;
    const n = renewedPending;
    renewedPending = 0;
    const l = lang();
    await showModal({
      title: t(l, 'renewed.title'),
      body: t(l, 'renewed.body', { n: formatNumber(n) }),
      button: t(l, 'renewed.button'),
    });
  }
  // sepet öncesi kayıt ilk kez yüklenince tek seferlik tanıtım (çevrimdışı ve günlük pencerelerden sonra)
  let welcomePending = game.welcome;
  async function showWelcomeOnce() {
    if (!welcomePending) return;
    welcomePending = false;
    const l = lang();
    await showModal({
      title: t(l, 'welcome.title'),
      body: t(l, 'welcome.body', { n: game.state.basket.free }),
      button: t(l, 'welcome.button'),
      image: icon('basket', '.x4'),
    });
    selectTab('album');
  }
  welcome(game.resume(Date.now()));
  if (debugVenue) debugMoveTo(game, debugVenue);

  // kayıt
  const LONG_GAP_SEC = 5;
  let last = performance.now(); // döngünün son karesi (aşağıda)
  setInterval(() => game.save(Date.now()), SAVE_EVERY_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) game.save(Date.now());
    else { last = performance.now(); welcome(game.resume(Date.now())); } // döngü süreyi ikinci kez saymasın
  });
  addEventListener('pagehide', () => game.save(Date.now()));
  onAppState((active) => {
    if (active) { notify.cancelReturn(); return; }
    game.save(Date.now()); // uygulama arka plana geçti
    cloud.flush();
    if (game.state.settings.notify) {
      notify.scheduleReturn({ seconds: returnDelaySec(game.state), title: t(lang(), 'notify.title'), body: t(lang(), 'notify.body') });
    }
  });

  // döngü
  let uiTimer = 0;
  const refreshUi = () => {
    const l = lang();
    document.body.classList.toggle('frenzy', isFrenzy(game.state)); // coşku: sahnenin kenarında altın parıltı
    hud.update(game.state, l, { tapPerSec: tapRate.perSec(performance.now()) });
    shop.update(game.state, l);
    album.update(game.state, l);
    basketCard.update(game.state, l);
    settings.update(game.state, l);
    const dungeonOn = isUnlocked(game.state);
    document.querySelector('#tabs [data-tab="dungeon"]').hidden = !dungeonOn;
    if (dungeonOn) dungeonTab.update(game.state, l, Date.now());
    tabs.forEach((b) => {
      const text = t(l, `tab.${b.dataset.tab}`);
      const badge = b.dataset.tab === 'album' ? albumBadge(game.state)
        : b.dataset.tab === 'dungeon' && isUnlocked(game.state) && !game.state.dungeon.unlocked ? '!' : '';
      const key = `${text}|${badge}`;
      if (b.dataset.key === key) return; // her 0,1 sn'de DOM'u yeniden kurma
      b.dataset.key = key;
      b.replaceChildren(text, badge ? el('span.tab-badge', {}, badge) : '');
    });
  };
  refreshUi();
  fit();
  requestAnimationFrame(() => canvas.classList.add('animated')); // açılışta kaymadan yerine otursun
  hideLoading();
  function frame(nowMs) {
    const dt = (nowMs - last) / 1000;
    last = nowMs;
    // ekran açıkken cihaz uyudu ya da döngü uzun süre durdu: kaçan süre "sen yokken" sayılır
    if (dt > LONG_GAP_SEC) welcome(game.resume(Date.now()));
    else game.tick(dt);
    scene.update(Math.min(dt, 0.1), game.state);
    scene.draw();
    uiTimer += dt;
    if (uiTimer >= 0.1) { uiTimer = 0; refreshUi(); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

start().catch((err) => {
  console.error(err);
  document.getElementById('loading').textContent = ':(';
});

/** Yalnızca geliştirmede: ?debug=1&purrs=1e6&venue=bahce&items=3 */
function applyDebugParams(g) {
  const q = new URLSearchParams(location.search);
  if (q.get('debug') !== '1') return;
  const purrs = Number(q.get('purrs'));
  if (purrs > 0) { g.state.purrs = purrs; g.state.totalEarned = Math.max(g.state.totalEarned, purrs); }
  const thresholds = VENUE_PRICES;
  const venue = q.get('venue');
  g.state.lifetimeEarned = Math.max(g.state.lifetimeEarned, g.state.totalEarned);
  // items=N: hedef mekâna kadar (dahil) bütün eşyalardan N adet; taşınınca geçmiş mekânlarınki yenilenir
  const items = Number(q.get('items'));
  if (items > 0) {
    const upto = VENUES.indexOf(thresholds[venue] ? venue : g.state.venue);
    for (const it of ITEMS) if (VENUES.indexOf(it.venue) <= upto) g.state.items[it.id] = items;
  }
  // breeds=siyah,tekir: bu cinsler açılmış sayılır (mağaza görüntüleri için)
  for (const b of (q.get('breeds') || '').split(',').filter(Boolean)) if (!g.state.breeds.includes(b)) g.state.breeds.push(b);
  const kittens = Number(q.get('kittens'));
  for (let i = 0; i < Math.min(3, kittens || 0); i++) {
    g.state.kittens.push({ breed: g.state.breeds[i % g.state.breeds.length], born: Date.now() - i * 20 * 60 * 1000 });
  }
  // venue=: mekân dinleyiciler kurulduktan sonra satın alınır (taşınma penceresi bir kez çıkar)
  return thresholds[venue] ? venue : null;
}

/** Yalnızca geliştirmede: hedef mekâna kadar parasını verip taşınır; son taşınma olay yayar. */
function debugMoveTo(g, venue) {
  while (g.state.venue !== venue && nextVenue(g.state)) {
    const next = nextVenue(g.state);
    g.state.purrs += venueCost(next, g.state);
    if (next === venue) g.moveVenue();
    else moveVenue(g.state);
  }
}
