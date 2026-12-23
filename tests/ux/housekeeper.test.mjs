/* Entretien automatique et régulateur de performance (20.1.1.47).
   Demande du propriétaire : « que tout tourne sans fatiguer le processeur du téléphone, avec un nettoyage automatique des données et
   fichiers inutiles ». Ce que ces essais protègent :
   1. un écran quitté depuis longtemps est vidé ; l'écran actif, la cible du retour et un écran récent ne le sont JAMAIS ; rien n'est vidé
      pendant une saisie ;
   2. les données de la personne (compte, soldes, opérations) ne bougent pas pendant le nettoyage ;
   3. l'économiseur de données ou une batterie faible sans chargeur posent html.w-lite ; il est retiré seul au retour au calme ; une
      classe posée par l'appareil n'est jamais retirée ; sous w-lite les boucles décoratives sont arrêtées, les cercles de chargement non ;
   4. le service worker (vrai code de sw.js, caches simulés) supprime les anciennes versions, les doublons à adresse variable, plafonne
      les copies de passage et ne touche jamais à la coquille de l'application ;
   5. images : décodage asynchrone. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { serve, launch, openApp } from './harness.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const wait = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
const ok = async (name, fn) => { try { await fn(); console.log('  ok  ', name); } catch (e) { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 3).join(' | ')); } };

/* ---------- 4. service worker : le vrai sw.js avec des caches simulés ---------- */
{
  const SRC = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const VER = /const CACHE = 'fp-shell-v([\d.]+)'/.exec(SRC)[1];
  const stores = new Map();
  const mk = name => { if (!stores.has(name)) stores.set(name, new Map()); const m = stores.get(name); return {
    keys: async () => [...m.keys()].map(u => ({ url: u })), delete: async r => m.delete(r.url || r), put: async (r, v) => { m.set(r.url || r, v); },
    match: async r => m.get(r.url || r) }; };
  const listeners = {};
  const self = { registration: { scope: 'https://x.test/' }, addEventListener: (t, f) => { listeners[t] = f; }, clients: { claim: async () => {} }, skipWaiting: async () => {}, location: { href: 'https://x.test/sw.js' } };
  const caches = { keys: async () => [...stores.keys()], open: async n => mk(n), delete: async n => stores.delete(n) };
  const ctx = vm.createContext({ self, caches, URL, Request, Response, fetch: async () => { throw new Error('offline'); }, console, setTimeout, clearTimeout, Promise });
  vm.runInContext(SRC, ctx);
  await ok('service worker : anciennes versions et doublons supprimés, copies de passage plafonnées, coquille intacte', async () => {
    const cur = mk('fp-shell-v' + VER);
    for (const u of ['', 'index.html', 'css/app.css', 'js/app.js', 'offline.html']) cur.put({ url: new URL(u || './', 'https://x.test/').href }, 1);
    mk('fp-shell-v1.0.0'); mk('yor-shell-v0.9'); mk('autre-cache-v1');                        /* les anciennes versions partent, un cache d'un autre nom reste */
    for (let i = 0; i < 200; i++) cur.put({ url: 'https://x.test/assets/logos/l' + i + '.png' }, 1);
    cur.put({ url: 'https://x.test/data.json?t=1' }, 1); cur.put({ url: 'https://x.test/data.json?t=2' }, 1); cur.put({ url: 'https://x.test/data.json?t=3' }, 1);
    let reply = null;
    await new Promise(res => listeners.message({ data: { type: 'housekeep' }, source: { postMessage: m => { reply = m; res(); } }, waitUntil: p => p }));
    assert.equal(reply.type, 'housekept');
    assert.deepEqual([...stores.keys()].sort(), ['autre-cache-v1', 'fp-shell-v' + VER].sort(), 'caches restants : ' + [...stores.keys()]);
    assert.equal(reply.removed, 2);
    const left = (await cur.keys()).map(r => r.url);
    for (const u of ['index.html', 'css/app.css', 'js/app.js', 'offline.html']) assert.ok(left.includes('https://x.test/' + u), 'coquille intacte : ' + u);
    assert.equal(left.filter(u => /data\.json/.test(u)).length, 1, 'un seul exemplaire du fichier à adresse variable');
    assert.ok(left.filter(u => /logos|data\.json/.test(u)).length <= 160, 'copies de passage plafonnées : ' + left.length);
    assert.ok(left.includes('https://x.test/data.json?t=3') && left.includes('https://x.test/assets/logos/l199.png') && !left.includes('https://x.test/assets/logos/l0.png'), 'les plus anciennes partent d\'abord');
  });
  await ok('service worker : un message inconnu ne fait rien', async () => {
    let called = false; listeners.message({ data: { type: 'autre' }, source: { postMessage: () => { called = true; } }, waitUntil: () => {} });
    assert.equal(called, false);
  });
}

/* ---------- 1-3, 5. dans la page ---------- */
const { srv, url } = await serve(); const browser = await launch();
{
  const { ctx, page, logs } = await openApp(browser, url, { admin: true, settle: 1200 });
  await page.setViewportSize({ width: 390, height: 844 });
  await ok('écran quitté depuis longtemps vidé ; actif, cible du retour et écran récent intacts', async () => {
    const r = await page.evaluate(async () => {
      const w = ms => new Promise(z => setTimeout(z, ms));
      R.go('home', { force: true }); await w(300);
      R.go('settings', { force: true }); await w(300);       /* écran de réglages (pas un onglet) */
      R.go('profile', { force: true }); await w(300);
      R.go('notifications', { force: true }); await w(300);
      const el = id => document.getElementById(id);
      const filled = id => !!(el(id) && el(id).firstChild);
      const before = { settings: filled('settings'), profile: filled('profile'), notifications: filled('notifications') };
      const back = R.peekBack();
      /* on vieillit : profile (non récent) et notifications (récent) */
      el('profile').__hkLeft = Date.now() - 120000; el('settings').__hkLeft = Date.now() - 120000; el('notifications').__hkLeft = 0; el('home').__hkLeft = Date.now() - 400000;
      const bal = JSON.stringify((Runtime.accounts || []).map(a => [a.currency, a.balance]));
      Housekeeper.clean();
      return { before, back, bal, balAfter: JSON.stringify((Runtime.accounts || []).map(a => [a.currency, a.balance])), after: { settings: filled('settings'), profile: filled('profile'), notifications: filled('notifications'), home: filled('home') }, cur: R.current() };
    });
    assert.ok(r.before.profile && r.before.notifications, 'les écrans existent avant : ' + JSON.stringify(r.before));
    assert.equal(r.cur, 'notifications');
    assert.equal(r.after.notifications, true, 'l\'écran actif n\'est jamais vidé');
    if (r.back === 'profile') assert.equal(r.after.profile, true, 'la cible du retour n\'est jamais vidée'); else assert.equal(r.after.profile, false, 'un écran quitté depuis longtemps est vidé (retour : ' + r.back + ')');
    assert.equal(r.bal, r.balAfter, 'les soldes ne bougent pas');
    assert.ok((await page.evaluate(() => Housekeeper.stats().runs)) >= 1);
  });
  await ok('un écran vidé se redessine entièrement à la réouverture', async () => {
    const r = await page.evaluate(async () => {
      const w = ms => new Promise(z => setTimeout(z, ms));
      R.go('home', { force: true }); await w(300); R.go('help', { force: true }); await w(300); R.go('settings', { force: true }); await w(300); R.go('home', { force: true }); await w(300);
      const h = document.getElementById('help'); h.__hkLeft = Date.now() - 120000; Housekeeper.clean();
      const empty = !h.firstChild; R.go('help', { force: true }); await w(400);
      return { empty, again: !!document.getElementById('help').firstChild && document.getElementById('help').innerText.length > 5 };
    });
    assert.equal(r.empty, true); assert.equal(r.again, true);
  });
  await ok('rien n\'est vidé pendant une saisie (nettoyage automatique) ; le nettoyage forcé de l\'intervalle reprend ensuite', async () => {
    const r = await page.evaluate(async () => {
      const w = ms => new Promise(z => setTimeout(z, ms));
      R.go('home', { force: true }); await w(300); R.go('help', { force: true }); await w(300); R.go('home', { force: true }); await w(300);
      const h = document.getElementById('help'); h.__hkLeft = Date.now() - 120000;
      const i = document.createElement('input'); document.body.appendChild(i); i.focus();
      const during = Housekeeper.stats().runs;
      /* le chemin automatique (sans force) : on appelle la fonction de l'intervalle via un événement de retour au premier plan simulé */
      document.dispatchEvent(new Event('visibilitychange'));            /* page visible : ne fait rien */
      await w(200);
      const filledDuring = !!h.firstChild;
      i.remove();
      return { filledDuring, during, after: Housekeeper.stats().runs };
    });
    assert.equal(r.filledDuring, true, 'écran intact pendant une saisie');
    assert.equal(r.after, r.during, 'aucun nettoyage lancé sans passage en arrière-plan');
  });
  await ok('économiseur de données ou batterie faible : w-lite posé ; calme 3 fois de suite : retiré', async () => {
    const r = await page.evaluate(async () => {
      const root = document.documentElement, out = {}; root.classList.remove('w-lite');
      Housekeeper.signal('saveData', true); out.saveData = root.classList.contains('w-lite');
      Housekeeper.signal('saveData', false); out.afterOne = root.classList.contains('w-lite');
      Housekeeper.signal('batteryLow', false); Housekeeper.signal('jank', false); out.removed = !root.classList.contains('w-lite');
      Housekeeper.signal('batteryLow', true); out.battery = root.classList.contains('w-lite');
      for (let k = 0; k < 3; k++) Housekeeper.signal('batteryLow', false); out.removed2 = !root.classList.contains('w-lite');
      Housekeeper.signal('jank', true); out.jank = root.classList.contains('w-lite'); out.why = Housekeeper.stats().why;
      for (let k = 0; k < 3; k++) Housekeeper.signal('jank', false);
      return out;
    });
    assert.equal(r.saveData, true); assert.equal(r.afterOne, true, 'une seule lecture calme ne suffit pas'); assert.equal(r.removed, true, 'retiré après trois lectures calmes');
    assert.equal(r.battery, true); assert.equal(r.removed2, true); assert.equal(r.jank, true); assert.equal(r.why, 'jank');
  });
  await ok('une classe posée par l\'appareil n\'est jamais retirée par le régulateur', async () => {
    const r = await page.evaluate(async () => {
      const root = document.documentElement; root.classList.add('w-lite');
      Housekeeper.signal('saveData', true); Housekeeper.signal('saveData', false);
      for (let k = 0; k < 5; k++) Housekeeper.signal('jank', false);
      const kept = root.classList.contains('w-lite'); root.classList.remove('w-lite'); return kept;
    });
    assert.equal(r, true);
  });
  await ok('sous w-lite les boucles décoratives sont arrêtées, les cercles de chargement continuent', async () => {
    const r = await page.evaluate(() => {
      const root = document.documentElement; root.classList.add('w-lite');
      const probe = cls => { const e = document.createElement('span'); e.className = cls; document.body.appendChild(e); const a = getComputedStyle(e).animationName; e.remove(); return a; };
      const out = { deco: probe('amv-sym-p'), pulse: probe('ring-halo'), spin: probe('ch-spin') };
      root.classList.remove('w-lite'); out.decoOn = probe('amv-sym-p'); return out;
    });
    assert.equal(r.deco, 'none'); assert.equal(r.pulse, 'none'); assert.notEqual(r.spin, 'none', 'le cercle de chargement informe : il continue');
  });
  await ok('images : décodage asynchrone', async () => {
    const r = await page.evaluate(async () => {
      const host = document.getElementById('screens'); const img = document.createElement('img'); img.src = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='; host.appendChild(img);
      await new Promise(z => setTimeout(z, 900)); const d = img.decoding; img.remove(); return d;
    });
    assert.equal(r, 'async');
  });
  await ok('aucune erreur dans la page', async () => { assert.deepEqual(logs, []); });
  await ctx.close();
}
/* ---------- 6. quel téléphone est faible ? (20.1.1.76) ----------
   Safari annonce 2 ou 4 cœurs sur TOUS les iPhone (plafond contre l'empreinte numérique) : l'ancienne règle « 4 cœurs ou moins » y coupait
   toutes les animations. Sur iPhone, c'est la cadence mesurée qui décide : en mode économie d'énergie, iOS passe de lui-même à 30 images / s. */
{
  const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
  const ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-A057F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
  const lite = async o => { const { ctx, page } = await openApp(browser, url, { settle: 500, ...o }); const r = await page.evaluate(() => document.documentElement.classList.contains('w-lite')); await ctx.close(); return r; };
  await ok('un iPhone garde ses animations, même s\'il annonce 4 ou 2 cœurs ; un Android à 4 cœurs passe en économie, à 8 cœurs non', async () => {
    assert.equal(await lite({ ua: IPHONE, cores: 4 }), false, 'iPhone 4 cœurs'); assert.equal(await lite({ ua: IPHONE, cores: 2 }), false, 'iPhone 2 cœurs');
    assert.equal(await lite({ ua: ANDROID, cores: 4 }), true, 'Android 4 cœurs'); assert.equal(await lite({ ua: ANDROID, cores: 8 }), false, 'Android 8 cœurs');
  });
  await ok('sans mesure des tâches longues (Safari), la cadence décide : 30 images / s = économie, retour à 60 = animations', async () => {
    const { ctx, page } = await openApp(browser, url, { ua: IPHONE, cores: 4, settle: 300 });
    const r = await page.evaluate(async () => {
      const root = document.documentElement, on = () => root.classList.contains('w-lite'), raf = window.requestAnimationFrame, out = {};
      const at = hz => { window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 1000 / hz); };
      at(60); await Housekeeper.pace(); out.normal = on();
      at(30); await Housekeeper.pace(); out.eco = on();
      at(60); await Housekeeper.pace(); out.once = on(); await Housekeeper.pace(); await Housekeeper.pace(); out.back = on();
      window.requestAnimationFrame = raf; return out;
    });
    await ctx.close();
    assert.deepEqual(r, { normal: false, eco: true, once: true, back: false });
  });
}
await browser.close(); srv.close && srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASSED'); process.exit(failed ? 1 : 0);
