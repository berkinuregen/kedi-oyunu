import BREEDS from './data/breeds.json';
import { ITEMS, VENUES } from './data/items.js';
import { createGame } from './game.js';
import { storage } from './platform/storage.js';
import { detectLang, t } from './core/i18n.js';
import { formatNumber } from './core/format.js';
import { loadAssets } from './scene/assets.js';
import { createScene } from './scene/scene.js';
import { createHud } from './ui/hud.js';
import { createShop } from './ui/shop.js';
import { createAlbum } from './ui/album.js';
import { createSettings } from './ui/settings.js';
import { showModal } from './ui/modal.js';
import { showToast, floatText } from './ui/toast.js';
import { el } from './ui/dom.js';

const SAVE_EVERY_MS = 10_000;
const OFFLINE_MODAL_MIN_SEC = 60;

const game = createGame({ storage, now: Date.now() });
const lang = () => game.state.settings.lang ?? detectLang(navigator.language);

async function start() {
  const assets = await loadAssets(BREEDS, ITEMS.map((i) => i.id), VENUES);
  const canvas = document.getElementById('scene');
  const wrap = document.getElementById('scene-wrap');
  const scene = createScene(canvas, assets);
  const fit = () => scene.resize(wrap.clientWidth, wrap.clientHeight);
  fit();
  addEventListener('resize', fit);

  const hud = createHud(document.getElementById('hud'));
  const shop = createShop(document.getElementById('tab-items'), {
    onBuy: (id) => game.buy(id),
    onBuyTap: () => game.buyTap(),
  });
  const album = createAlbum(document.getElementById('tab-album'), BREEDS, assets.manifest);
  const settings = createSettings(document.getElementById('tab-settings'), {
    onSound: (on) => { game.state.settings.sound = on; },
    onLang: (l) => { game.state.settings.lang = l; document.documentElement.lang = l; },
    onReset: () => { game.reset(Date.now()); },
  });

  // sekmeler
  const tabs = [...document.querySelectorAll('#tabs button')];
  tabs.forEach((b) => b.addEventListener('click', () => {
    tabs.forEach((x) => x.classList.toggle('active', x === b));
    document.querySelectorAll('.tab-page').forEach((p) => p.classList.toggle('active', p.id === `tab-${b.dataset.tab}`));
  }));

  // dokunma
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const cat = scene.hitTest(e.clientX - rect.left, e.clientY - rect.top);
    const amount = game.tap();
    if (cat) scene.react(cat);
    floatText(e.clientX, e.clientY, `+${formatNumber(amount)}`);
  });

  // kilit açılışları
  game.on('unlock', ({ venue, breeds }) => {
    if (venue) {
      showModal({
        title: t(lang(), `venue.${venue}`),
        body: t(lang(), 'moved', { venue: t(lang(), `venue.${venue}`) }),
        button: 'OK',
        image: el('img.modal-venue', { src: assets.venues[venue].src, alt: '' }),
      });
    }
    for (const b of breeds) showToast(t(lang(), 'newBreed', { breed: t(lang(), `breed.${b}`) }));
  });

  // oyun kapalıyken kazanç
  const welcome = (r) => {
    if (r.seconds < OFFLINE_MODAL_MIN_SEC || r.amount <= 0) return;
    showModal({
      title: t(lang(), 'offline.title'),
      body: t(lang(), 'offline.body', { n: formatNumber(r.amount) }),
      button: t(lang(), 'offline.ok'),
    });
  };
  welcome(game.resume(Date.now()));

  // kayıt
  setInterval(() => game.save(Date.now()), SAVE_EVERY_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) game.save(Date.now());
    else welcome(game.resume(Date.now()));
  });
  addEventListener('pagehide', () => game.save(Date.now()));

  // döngü
  let last = performance.now();
  let uiTimer = 0;
  const refreshUi = () => {
    const l = lang();
    hud.update(game.state, l);
    shop.update(game.state, l);
    album.update(game.state, l);
    settings.update(game.state, l);
    tabs.forEach((b) => { b.textContent = t(l, `tab.${b.dataset.tab}`); });
  };
  refreshUi();
  document.getElementById('loading').remove();
  function frame(nowMs) {
    const dt = (nowMs - last) / 1000;
    last = nowMs;
    game.tick(dt);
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
  document.getElementById('loading').textContent = '😿';
});
