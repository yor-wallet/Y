/* Mise à jour de l'application déjà installée (20.9.10) — avec un VRAI service worker (le banc d'essai habituel le bloque).
   Demande du propriétaire (06/12) : « il y a un bug de chargement, il se recharge à chaque fois ».
   Cause trouvée en 20.9.9 : `AppUpdate` rechargeait la page dès que le NOUVEAU service worker prenait la main, même quand la page
   venait d'être chargée depuis le réseau, donc déjà à jour : à chaque première ouverture après une mise en ligne, l'accueil
   s'affichait puis la page se rechargeait (retour au code) quelques instants après la saisie du code.

   Ce que ces essais protègent :
   1. une ouverture à froid pendant qu'un nouveau service worker s'installe ne recharge JAMAIS la page (elle est déjà à jour) ;
   2. une page restée ouverte avec une ancienne version se recharge UNE fois à son retour au premier plan, puis plus jamais ;
   3. si le serveur annonce une version que la page ne peut pas atteindre, un seul rechargement automatique (jamais de boucle) ;
   4. rien ne se recharge pendant qu'on tape dans un champ ; la mise à jour attend le prochain écran sûr.
   Le « serveur » ici sert le dépôt tel quel, en changeant seulement le numéro de version de `js/app.js` et de `sw.js`
   (un déploiement simulé) ; le service worker, les caches et le routeur sont les vrais. */
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { context as phone } from './device.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MOCK = fs.readFileSync(path.join(ROOT, 'tests/ux/mock-supabase.js'), 'utf8');
const REAL = /version\s*:\s*'([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'js/data/reference-data.js'), 'utf8'))[1];
const SW_SRC = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const APP_SRC = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
assert.ok(SW_SRC.includes("'fp-shell-v" + REAL + "'"), 'sw.js doit porter la version courante');
assert.ok(APP_SRC.includes('version:"' + REAL + '"'), 'js/app.js doit porter la version courante (relancer node tools/build.mjs)');

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon', '.webp': 'image/webp' };
/* ce que le « serveur » annonce : la version écrite dans la page (js/app.js) et celle du service worker (sw.js) */
const deploy = { page: REAL, sw: REAL, signedOut: false };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  if (/^\/js\/vendor\/supabase-[\d.]+\/supabase\.js$/.test(p)) {          /* le faux client Supabase, servi par le serveur lui-même : le service worker voit la même chose que la page */
    res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' });
    res.end('window.__FX=' + JSON.stringify({ theme: 'dark', lang: 'fr', admin: true, signedOut: deploy.signedOut }) + ';' + MOCK); return;
  }
  if (p === '/sw.js') { res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-cache, no-store, must-revalidate' }); res.end(SW_SRC.replace("'fp-shell-v" + REAL + "'", "'fp-shell-v" + deploy.sw + "'")); return; }
  if (p === '/js/app.js') { res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'public, max-age=0, must-revalidate' }); res.end(APP_SRC.replace('version:"' + REAL + '"', 'version:"' + deploy.page + '"')); return; }
  let f = path.join(ROOT, p);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); res.end('nf'); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + srv.address().port + '/';
const browser = await chromium.launch({ args: ['--no-sandbox'] });
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));

async function context() {
  const ctx = await phone(browser, { viewport: { width: 390, height: 844 }, serviceWorkers: 'allow', locale: 'fr-FR' });
  await ctx.route(u => !u.href.startsWith(base), route => {
    const u = route.request().url();
    if (/binance/.test(u)) return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '[]' });
    return route.abort();
  });
  try { await ctx.routeWebSocket(/binance\.vision/, ws => ws.close()); } catch (e) { /* rien */ }
  await ctx.addInitScript(() => { try { localStorage.setItem('fp_lang_test', 'fr'); localStorage.setItem('yor_device_lang', 'fr'); localStorage.setItem('amv_onb_done', '1'); localStorage.setItem('fp_theme', 'dark'); localStorage.setItem('yor_onboarded', '1'); window.__FP_SPLASH_MIN = 50; window.__noAmvShell = 1; } catch (e) { /* rien */ } });
  return ctx;
}
/* une page dont on compte les chargements complets (un rechargement = un chargement de plus ; un changement d'écran n'en compte pas) */
async function open(ctx, { unlock = true } = {}) {
  const page = await ctx.newPage();
  const seen = { loads: 0, errors: [] };
  page.on('load', () => { seen.loads++; });
  page.on('pageerror', e => seen.errors.push(e.message));
  await page.goto(base + '#/login');
  if (deploy.signedOut) await page.waitForFunction(() => typeof R !== 'undefined' && R.current() === 'login', null, { timeout: 15000 });
  else if (unlock) {
    await page.waitForSelector('.yl', { timeout: 15000 }); await wait(300);
    /* 20.1.1.49 : l'ouverture demande le mot de passe du compte */
    if (await page.$('.yl #yl-pw')) { await page.fill('#yl-pw', 'Bon-Mot-2026'); await page.keyboard.press('Enter'); }
    else for (const k of '482913') await page.keyboard.press(k);
    await page.waitForSelector('#home.active', { timeout: 15000 });
  }
  return { page, seen };
}
const cacheNames = page => page.evaluate(() => caches.keys());
const waitCache = async (page, name, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if ((await cacheNames(page)).includes(name)) return true; } catch (e) { /* page en cours de rechargement */ } await wait(200); } return false; };
/* le service worker en place est ACTIVÉ (installation finie, plus rien en attente) : tant qu'un autre s'installe, le navigateur ne cherche pas de mise à jour */
const swActive = page => page.evaluate(async () => { const r = await navigator.serviceWorker.ready; for (let i = 0; i < 150 && !(r.active && r.active.state === 'activated' && !r.installing && !r.waiting); i++) await new Promise(x => setTimeout(x, 100)); return r.active ? r.active.state : null; });
/* ce que le navigateur fait de lui-même à l'ouverture : chercher un nouveau sw.js (demandé ici pour que l'essai ne dépende pas de son délai) */
const checkSw = page => page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r && r.update()).then(() => true)).catch(() => false);
const visibility = (page, hidden) => page.evaluate(h => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
  document.dispatchEvent(new Event('visibilitychange'));
}, hidden);
const comeBack = async page => { await visibility(page, true); await wait(150); await visibility(page, false); };

console.log('\n[mise à jour de l’application installée — vrai service worker, version courante ' + REAL + ']');

await ok('ouverture à froid pendant qu’un nouveau service worker s’installe : la page, déjà à jour, ne se recharge jamais', async () => {
  const ctx = await context();
  deploy.page = REAL; deploy.sw = 'ancienne-1'; deploy.signedOut = false;
  const first = await open(ctx);                                           /* l'ancien service worker est installé et prend la main */
  assert.ok(await waitCache(first.page, 'fp-shell-vancienne-1'), 'ancien service worker installé');
  assert.equal(await swActive(first.page), 'activated', 'l’ancien service worker est activé');
  await first.page.close();
  deploy.sw = REAL;                                                        /* mise en ligne : la page et le service worker portent la version courante */
  const { page, seen } = await open(ctx);                                  /* l'application se rouvre : page chargée du réseau, ancien service worker aux commandes */
  await checkSw(page);
  assert.ok(await waitCache(page, 'fp-shell-v' + REAL), 'le nouveau service worker a pris la main (sinon l’essai ne prouve rien)');
  assert.equal(await page.evaluate(() => navigator.serviceWorker.controller !== null), true);
  await wait(5000);                                                        /* de quoi laisser un rechargement tardif arriver (il se faisait ~400 ms après l'écran d'accueil) */
  assert.equal(seen.loads, 1, 'la page s’est rechargée ' + (seen.loads - 1) + ' fois toute seule');
  assert.deepEqual(seen.errors, []);
  await ctx.close();
});

await ok('page restée ouverte avec l’ancienne version : UN rechargement à son retour au premier plan, puis plus jamais', async () => {
  const ctx = await context();
  deploy.page = REAL; deploy.sw = REAL; deploy.signedOut = false;
  const { page, seen } = await open(ctx);
  assert.ok(await waitCache(page, 'fp-shell-v' + REAL));
  const NEW = REAL + '.1';
  deploy.page = NEW; deploy.sw = NEW;                                      /* une nouvelle version est mise en ligne pendant que l'application reste en mémoire */
  await comeBack(page);
  const t0 = Date.now(); while (seen.loads < 2 && Date.now() - t0 < 12000) await wait(200);
  assert.equal(seen.loads, 2, 'la page ancienne devait se recharger une fois');
  await page.waitForSelector('.yl, #home.active', { timeout: 15000 });
  assert.equal(await page.evaluate(() => CONFIG.APP.version), NEW, 'la page rechargée est la nouvelle version');
  for (let i = 0; i < 6; i++) { await comeBack(page); await wait(1000); }
  assert.equal(seen.loads, 2, 'rechargée ' + (seen.loads - 2) + ' fois de trop');
  await ctx.close();
});

await ok('le serveur annonce une version que la page n’atteint pas : un seul rechargement automatique, jamais de boucle', async () => {
  const ctx = await context();
  deploy.page = REAL; deploy.sw = REAL; deploy.signedOut = true;          /* écran de connexion : aucun code à saisir */
  const { page, seen } = await open(ctx);
  deploy.sw = REAL + '.9';                                                 /* déploiement incohérent : seul le service worker a changé, la page reste celle d'avant */
  for (let i = 0; i < 8; i++) { try { await comeBack(page); } catch (e) { /* page en cours de rechargement */ } await wait(1500); }
  assert.ok(seen.loads <= 2, 'rechargée ' + (seen.loads - 1) + ' fois (au plus une)');
  await ctx.close();
});

await ok('rien ne se recharge pendant qu’on tape dans un champ ; la mise à jour attend le prochain écran', async () => {
  const ctx = await context();
  deploy.page = REAL; deploy.sw = REAL; deploy.signedOut = true;
  const { page, seen } = await open(ctx);
  const NEW = REAL + '.2';
  deploy.page = NEW; deploy.sw = NEW;
  await page.locator('input[type=email]').first().focus();
  await comeBack(page);
  await page.locator('input[type=email]').first().focus();
  await wait(4000);
  assert.equal(seen.loads, 1, 'rechargée pendant la saisie');
  await page.evaluate(() => { document.activeElement && document.activeElement.blur(); R.go('login', { force: true }); });
  const t0 = Date.now(); while (seen.loads < 2 && Date.now() - t0 < 10000) await wait(200);
  assert.equal(seen.loads, 2, 'la mise à jour en attente devait s’appliquer au prochain écran');
  await ctx.close();
});

await browser.close(); srv.close();
if (failed) { console.log('\n' + failed + ' FAILED'); process.exit(1); }
console.log('\nall passed');
