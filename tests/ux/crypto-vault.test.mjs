/* Amvora 20.1.1.31 — COFFRE CRYPTO (demande du propriétaire, 09/12/2026 : « cacher des crypto dans un coffre et les récupérer »).
   Garanties : l'entrée est sur l'écran Portefeuille ; mettre au coffre baisse le solde disponible et remplit le coffre ; reprendre
   rend le montant ; un montant trop grand est refusé AVANT l'envoi ; une réponse perdue garde la même clé (un seul mouvement) ;
   arabe : sens inversé ; aucune ombre (2D à plat) ; petit écran sans défilement horizontal. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 5).join('\n       ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const avail = (page, sym) => page.evaluate(async s => { await AuthEngine.hydrateRuntime(); return Runtime.wallets.filter(w => w.asset === s)[0].availableBalance; }, sym);
const vaultOf = page => page.evaluate(async () => (await sb.rpc('crypto_vault_list')).data);
const open = async page => { await page.evaluate(() => R.go('vault', { force: true })); await page.waitForSelector('#cv-amount', { state: 'attached', timeout: 8000 }); await wait(300); };
async function run(opts, fn) { const { ctx, page } = await openApp(browser, url, Object.assign({ lang: 'en', settle: 900 }, opts || {})); try { await fn(page); } finally { await ctx.close(); } }

await ok('l’écran Portefeuille a l’entrée du coffre, qui ouvre le coffre', () => run({}, async page => {
  await page.evaluate(() => R.go('wallet', { force: true })); await page.waitForSelector('.cv-entry', { state: 'attached', timeout: 8000 });
  await page.click('.cv-entry'); await page.waitForSelector('#cv-amount', { state: 'attached', timeout: 8000 });
  assert.equal(await page.evaluate(() => R.current()), 'vault');
}));
await ok('mettre au coffre : le disponible baisse, le coffre se remplit, puis reprendre rend le montant', () => run({}, async page => {
  await open(page);
  const before = await avail(page, 'USDT');
  await page.selectOption('#cv-asset', 'USDT|tron'); await page.fill('#cv-amount', '100'); await page.click('#cv-go'); await wait(900);
  assert.equal(await avail(page, 'USDT'), before - 100);
  const v = await vaultOf(page); assert.equal(v.items.length, 1); assert.equal(v.items[0].amount, 100);
  assert.ok(await page.locator('.cv-item').count() === 1, 'la ligne du coffre doit s’afficher');
  await page.click('[data-cv-take]'); await wait(300);
  await page.fill('#cv-amount', '40'); await page.click('#cv-go'); await wait(900);
  assert.equal(await avail(page, 'USDT'), before - 60);
  assert.equal((await vaultOf(page)).items[0].amount, 60);
}));
await ok('un montant trop grand est refusé avant l’envoi (aucun appel)', () => run({}, async page => {
  await open(page);
  await page.selectOption('#cv-asset', 'USDT|tron'); await page.fill('#cv-amount', '9999'); await page.click('#cv-go'); await wait(500);
  assert.equal(await page.evaluate(() => (window.__cvCalls || []).length), 0);
}));
await ok('réponse perdue : la même clé est renvoyée, un seul mouvement', () => run({}, async page => {
  await open(page);
  const before = await avail(page, 'USDT');
  await page.selectOption('#cv-asset', 'USDT|tron'); await page.fill('#cv-amount', '10');
  await page.evaluate(() => { window.__cvLose = true; });
  await page.click('#cv-go'); await wait(700);
  await page.click('#cv-go'); await wait(900);
  const calls = await page.evaluate(() => window.__cvCalls || []);
  assert.equal(calls.length, 2); assert.equal(calls[0].p_idempotency_key, calls[1].p_idempotency_key);
  assert.equal(await avail(page, 'USDT'), before - 10);
}));
await ok('20.1.1.76 — textes à l’écart des bords, cartes séparées', () => run({}, async page => {
  await open(page);
  const r = await page.evaluate(() => { const css = e => getComputedStyle(e), q = s => document.querySelector('#vault ' + s);
    const cards = [...document.querySelectorAll('#cv-body > section')].map(e => e.getBoundingClientRect());
    const tx = e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
    const seg = [...document.querySelectorAll('.cv-seg button')].map(b => { const t = tx(b), k = b.getBoundingClientRect(); return Math.abs((t.left + t.right) / 2 - (k.left + k.right) / 2); });
    const mx = q('.cv-max'), mt = tx(mx), mb = mx.getBoundingClientRect();
    return { sel: parseFloat(css(q('#cv-asset')).paddingInlineStart), amt: parseFloat(css(q('#cv-amount')).paddingInlineStart), gaps: cards.slice(1).map((c, i) => Math.round(c.top - cards[i].bottom)),
      seg, max: Math.abs((mt.left + mt.right) / 2 - (mb.left + mb.right) / 2), h: [q('#cv-asset'), q('#cv-amount'), mx].map(e => Math.round(e.getBoundingClientRect().height)) }; });
  assert.ok(r.sel >= 14 && r.amt >= 14, 'texte collé au bord du champ : ' + r.sel + ' / ' + r.amt);
  assert.ok(r.gaps.every(g => g >= 12), 'cartes collées : ' + r.gaps); assert.ok(r.seg.every(d => d < 1.5), 'onglets non centrés : ' + r.seg.map(x => x.toFixed(1)));
  assert.ok(r.max < 1.5, '« Max » non centré : ' + r.max.toFixed(1)); assert.ok(r.h.every(h => h >= 44), 'champs trop bas : ' + r.h);
}));
await ok('arabe : sens inversé et textes traduits ; aucune ombre ; pas de défilement horizontal à 360 px', () => run({ lang: 'ar', width: 360, height: 740 }, async page => {
  await open(page);
  assert.equal(await page.evaluate(() => document.documentElement.dir), 'rtl');
  assert.equal(await page.locator('.cv-seg button').first().innerText(), await page.evaluate(() => TR.ar['cv.in']));
  const sh = await page.evaluate(() => [...document.querySelectorAll('#vault *')].filter(e => { const v = getComputedStyle(e).boxShadow; /* 20.1.1.75 : seule la tranche pleine de l’échelle de relief (0 Npx, sans flou) est permise */ return v !== 'none' && !/^rgba?\([^)]*\) 0px [0-4]px 0px 0px/.test(v); }).length);
  assert.equal(sh, 0, 'ombres trouvées');
  const w = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })); assert.ok(w.sw <= w.iw, 'défilement horizontal');
}));
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' échec(s)' : 'all passed'); process.exit(failed ? 1 : 0);
