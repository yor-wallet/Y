/* 20.1.1.42 — administrateur : bouton « Transférer vers le compte OMR » (accueil crypto et écran Échanger).
   Un toucher ouvre un récapitulatif (une ligne par réseau, total en OMR, parité officielle) : rien n'est envoyé. « Convertir » envoie
   admin_crypto_to_omr UNE fois (clé d'idempotence ; code PIN d'abord au-dessus de 500 USD), puis les soldes affichés changent et le bouton
   disparaît. Une erreur du serveur ne change rien et la demande peut être refaite avec une nouvelle clé. Une personne ordinaire ne voit pas le bouton.
   L'échange apparaît dans l'Activité et son reçu s'ouvre (meta.swap complet, vers l'OMR). Seul l'USDT est converti : les autres cryptos sont signalées. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const calls = page => page.evaluate(() => window.__c2oCalls || []);
const omr = page => page.evaluate(() => (a => Number(a.availableBalance ?? a.available_balance))(Runtime.accounts.find(a => a.currency === 'OMR')));
const usdt = page => page.evaluate(() => Runtime.wallets.filter(w => w.asset === 'USDT').reduce((n, w) => n + Number(w.availableBalance ?? w.available_balance ?? 0), 0));
const toasts = page => page.evaluate(() => [...document.querySelectorAll('#toasts .toast')].map(x => x.className + ':' + x.textContent).join(' | '));
const pin = async page => { await wait(700); for (const k of '482913') await page.keyboard.press(k); };
const sheet = page => page.locator('#ov-root [data-c2o-sheet]');
const BTN = '.screen.active [data-to-omr]';
const openSheet = async page => { await page.click(BTN); await page.waitForSelector('#ov-root [data-c2o-sheet]', { timeout: 4000 }); await wait(500); };
const conv = (usd) => Math.floor(usd / 2.6008 * 1000) / 1000;                       /* ce que le serveur convertit : arrondi vers le bas au baisa */

{
  console.log('\n[administrateur, 250 USDT sur TRON]');
  const { ctx, page, logs } = await openApp(browser, url, { start: 'crypto', lang: 'fr', settle: 900, admin: true });
  await ok('accueil crypto : le bouton « Transférer vers le compte OMR » donne le montant exact', async () => {
    assert.equal(await page.locator('#crypto [data-to-omr]').count(), 1);
    const t = await page.locator('#crypto [data-to-omr]').innerText();
    assert.match(t, /Transférer vers le compte OMR/); assert.match(t, /96\.124\s*OMR/); assert.match(t, /250\.00\s*USDT/);
  });
  await ok('un toucher ouvre le récapitulatif (réseau, USDT, OMR, parité, autres cryptos) : rien n’est envoyé', async () => {
    await openSheet(page);
    const t = await sheet(page).innerText();
    assert.match(t, /TRON/); assert.match(t, /250\.00/); assert.match(t, /96\.124/); assert.match(t, /2\.6008/);
    assert.match(t, /BTC/, 'les autres cryptos détenues (BTC) sont signalées comme non converties');
    assert.equal(await page.locator('#ov-root .ac-line').count(), 1);
    assert.equal((await calls(page)).length, 0);
  });
  await ok('Annuler : la feuille se ferme, rien n’est envoyé', async () => {
    await page.click('#ov-root [data-c2o-cancel]'); await wait(700);
    assert.equal(await sheet(page).count(), 0); assert.equal((await calls(page)).length, 0);
  });
  await ok('Convertir : une seule demande, sans PIN (≤ 500 USD), soldes à jour, bouton disparu, message de réussite', async () => {
    await openSheet(page); const before = await omr(page);
    await page.click('#ov-root [data-c2o-go]'); await wait(1900);
    const c = await calls(page); assert.equal(c.length, 1); assert.ok(String(c[0].p_idempotency_key).length >= 8); assert.ok(!c[0].p_pin_grant, 'pas de PIN sous 500 USD');
    assert.ok(Math.abs((await omr(page)) - (before + 96.124)) < 1e-6, 'OMR : ' + await omr(page));
    assert.ok((await usdt(page)) < 0.01, 'USDT restant : ' + await usdt(page));
    assert.equal(await page.locator('#crypto [data-to-omr]').count(), 0, 'plus rien à convertir : plus de bouton');
    assert.equal(await sheet(page).count(), 0);
    assert.match(await toasts(page), /success:.*96\.124/);
  });
  await ok('l’échange est dans l’Activité et son reçu s’ouvre : USDT → OMR', async () => {
    await page.evaluate(() => ReceiptView.openRef('YOR-TX100900')); await wait(3500);
    const txt = await page.evaluate(() => { const h = document.querySelector('#rcx'); return h && h.shadowRoot ? h.shadowRoot.textContent : ''; });
    assert.match(txt, /USDT/); assert.match(txt, /OMR/); assert.match(txt, /96[.,]124/);
  });
  await ok('aucune erreur de page', async () => { assert.deepEqual(logs, []); });
  await ctx.close();
}
{
  console.log('\n[au-dessus de 500 USD : code PIN]');
  const { ctx, page, logs } = await openApp(browser, url, { start: 'crypto', lang: 'fr', settle: 900, admin: true, usdtBal: 1000 });
  await ok('le code PIN est demandé AVANT tout envoi, puis une seule demande avec le jeton', async () => {
    const before = await omr(page);
    await openSheet(page); await page.click('#ov-root [data-c2o-go]'); await wait(900);
    assert.equal((await calls(page)).length, 0, 'rien n’est envoyé avant le PIN');
    await pin(page); await wait(2000);
    const c = await calls(page); assert.equal(c.length, 1); assert.equal(c[0].p_pin_grant, 'grant-1');
    assert.ok(Math.abs((await omr(page)) - (before + conv(1000))) < 1e-6, 'OMR : ' + await omr(page));
    assert.equal(await page.locator('#crypto [data-to-omr]').count(), 0);
  });
  await ok('aucune erreur de page', async () => { assert.deepEqual(logs, []); });
  await ctx.close();
}
{
  console.log('\n[deux réseaux]');
  const { ctx, page, logs } = await openApp(browser, url, { start: 'crypto', lang: 'fr', settle: 900, admin: true, usdtBal: 250, usdtEth: 80 });
  await ok('une ligne par réseau, le total, et un seul envoi pour tout', async () => {
    const before = await omr(page), exp = conv(250) + conv(80);
    await openSheet(page);
    assert.equal(await page.locator('#ov-root .ac-line').count(), 2);
    const t = await sheet(page).innerText(); assert.match(t, /TRON/); assert.match(t, /ETHEREUM/i); assert.ok(t.includes(exp.toFixed(3)), 'total ' + exp.toFixed(3) + ' dans : ' + t.replace(/\s+/g, ' '));
    await page.click('#ov-root [data-c2o-go]'); await wait(1900);
    assert.equal((await calls(page)).length, 1);
    assert.ok(Math.abs((await omr(page)) - (before + exp)) < 1e-6);
  });
  await ok('aucune erreur de page', async () => { assert.deepEqual(logs, []); });
  await ctx.close();
}
{
  console.log('\n[erreur du serveur]');
  const { ctx, page, logs } = await openApp(browser, url, { start: 'crypto', lang: 'fr', settle: 900, admin: true, c2oFail: 'boom_error' });
  await ok('un message d’erreur, rien ne change, la feuille reste ouverte : un toucher refait la demande avec une NOUVELLE clé', async () => {
    const o0 = await omr(page), u0 = await usdt(page);
    await openSheet(page); await page.click('#ov-root [data-c2o-go]'); await wait(1600);
    assert.equal((await calls(page)).length, 1); assert.equal(await omr(page), o0); assert.equal(await usdt(page), u0);
    assert.match(await toasts(page), /error:.*(n’a pas été faite|Aucun montant)/);
    assert.equal(await sheet(page).count(), 1, 'la feuille reste ouverte pour réessayer');
    assert.equal(await page.locator('#ov-root [data-c2o-go]').isDisabled(), false, 'le bouton n’est plus bloqué en attente');
    assert.equal(await page.locator(BTN).count(), 1, 'le bouton reste derrière');
    await page.click('#ov-root [data-c2o-go]'); await wait(1600);
    const c = await calls(page); assert.equal(c.length, 2); assert.notEqual(c[0].p_idempotency_key, c[1].p_idempotency_key, 'erreur du serveur = rien n’a été fait : nouvelle clé');
  });
  await ctx.close();
}
{
  console.log('\n[coupure du réseau : issue inconnue]');
  const { ctx, page, logs } = await openApp(browser, url, { start: 'crypto', lang: 'fr', settle: 900, admin: true, c2oFail: 'Failed to fetch' });
  await ok('message de connexion perdue, soldes inchangés, et la MÊME clé est rejouée (jamais deux conversions)', async () => {
    const o0 = await omr(page), u0 = await usdt(page);
    await openSheet(page); await page.click('#ov-root [data-c2o-go]'); await wait(1600);
    assert.match(await toasts(page), /error:.*Connexion perdue/);
    assert.equal(await omr(page), o0); assert.equal(await usdt(page), u0);
    await page.click('#ov-root [data-c2o-go]'); await wait(1600);
    const c = await calls(page); assert.equal(c.length, 2); assert.equal(c[0].p_idempotency_key, c[1].p_idempotency_key, 'l’issue du premier envoi est inconnue : même clé');
  });
  await ctx.close();
}
{
  console.log('\n[le serveur réclame le code PIN malgré l’estimation]');
  const { ctx, page, logs } = await openApp(browser, url, { start: 'crypto', lang: 'fr', settle: 900, admin: true, c2oNeedPin: true });
  await ok('première demande refusée (pin_required) → code PIN demandé → une seule reprise avec le jeton et la même clé', async () => {
    const before = await omr(page);
    await openSheet(page); await page.click('#ov-root [data-c2o-go]'); await wait(1200);
    assert.equal((await calls(page)).length, 1); assert.ok(!(await calls(page))[0].p_pin_grant);
    await pin(page); await wait(2000);
    const c = await calls(page); assert.equal(c.length, 2); assert.equal(c[1].p_pin_grant, 'grant-1'); assert.equal(c[0].p_idempotency_key, c[1].p_idempotency_key, 'pin_required n’a rien fait : même clé');
    assert.ok(Math.abs((await omr(page)) - (before + 96.124)) < 1e-6);
    assert.equal(await sheet(page).count(), 0);
  });
  await ok('aucune erreur de page', async () => { assert.deepEqual(logs, []); });
  await ctx.close();
}
{
  console.log('\n[écran Échanger]');
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'fr', settle: 900, admin: true });
  await page.evaluate(() => R.go('exchange', { force: true })); await wait(1100);
  await ok('le bouton est aussi sur l’écran Échanger, à côté de celui du sens inverse', async () => {
    assert.equal(await page.locator('#exchange [data-to-omr]').count(), 1);
    assert.equal(await page.locator('#sw-omr').count(), 1, 'le bouton OMR → USDT existe toujours');
    await openSheet(page); assert.match(await sheet(page).innerText(), /96\.124/);
    await page.click('#ov-root [data-c2o-cancel]'); await wait(600);
  });
  await ok('aucune erreur de page', async () => { assert.deepEqual(logs, []); });
  await ctx.close();
}
{
  console.log('\n[personne ordinaire, rien à convertir]');
  const a = await openApp(browser, url, { start: 'crypto', lang: 'fr', settle: 900 });
  await ok('personne ordinaire : pas de bouton (accueil crypto et Échanger)', async () => {
    assert.equal(await a.page.locator('[data-to-omr]').count(), 0);
    await a.page.evaluate(() => R.go('exchange', { force: true })); await wait(1000);
    assert.equal(await a.page.locator('[data-to-omr]').count(), 0);
  });
  await a.ctx.close();
  const b = await openApp(browser, url, { start: 'crypto', lang: 'fr', settle: 900, admin: true, usdtBal: 0.002 });
  await ok('administrateur avec moins de 0,001 OMR à convertir : pas de bouton', async () => { assert.equal(await b.page.locator('[data-to-omr]').count(), 0); });
  await b.ctx.close();
}
{
  console.log('\n[arabe]');
  const { ctx, page, logs } = await openApp(browser, url, { start: 'crypto', lang: 'ar', settle: 900, admin: true });
  await ok('arabe : bouton et récapitulatif en arabe, sans erreur', async () => {
    const t = await page.locator('#crypto [data-to-omr]').innerText(); assert.match(t, /[\u0600-\u06FF]/); assert.match(t, /OMR|ر\.ع/);
    await openSheet(page); const s = await sheet(page).innerText(); assert.match(s, /[\u0600-\u06FF]/); assert.match(s, /96\.124/);
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#ov-root [data-c2o-sheet]')).direction), 'rtl');
    await page.click('#ov-root [data-c2o-cancel]'); await wait(600);
    assert.deepEqual(logs, []);
  });
  await ctx.close();
}
{
  console.log('\n[anciens échanges de l’administrateur : lignes sans meta.swap, comme en base]');
  const { ctx, page, logs } = await openApp(browser, url, { start: 'crypto', lang: 'fr', settle: 900, admin: true });
  await page.evaluate(() => {
    const base = JSON.parse(JSON.stringify(window.__txs()[0]));
    /* OMT03830726 (06/12/2026) : fait par l'ancien admin_omr_to_usdt — meta.from / to / toAmount / toNetwork, AUCUNE meta.swap */
    window.__txs().unshift(Object.assign({}, base, { id: 'tx-legacy1', reference: 'OMT03830726', kind: 'CRYPTO_SWAP', direction: 'OUT', status: 'CONFIRMED', asset: 'OMR', network: null, amount: 3744.763, fee: 0, total: 3744.763,
      counterparty_name: null, counterparty_yor_id: null, meta: { to: 'USDT', flow: 'ADMIN_DIRECT', from: 'OMR', rate: 2.6008, confirm: 'DIRECT', toAmount: 9739.3796104, toNetwork: 'tron' } }));
    /* BMCT260000000083 (11/10/2026) : un échange très ancien dont la base n'a gardé aucun détail (meta vide) */
    window.__txs().unshift(Object.assign({}, base, { id: 'tx-legacy2', reference: 'BMCT260000000083', kind: 'CRYPTO_SWAP', direction: 'OUT', status: 'CONFIRMED', asset: 'ETH', network: null, amount: 0.40244651, fee: 0, total: 0.40244651,
      counterparty_name: null, counterparty_yor_id: null, meta: {} }));
  });
  const receipt = async ref => { await page.evaluate(async r => { await AuthEngine.hydrateRuntime(); ReceiptView.openRef(r); }, ref); await wait(3500); return page.evaluate(() => { const h = document.querySelector('#rcx'); return h && h.shadowRoot ? h.shadowRoot.textContent : ''; }); };
  await ok('ancien OMR → USDT (sans meta.swap) : le reçu s’ouvre, 3 744.763 OMR payés, 9 739.38 USDT reçus', async () => {
    const txt = await receipt('OMT03830726');
    assert.match(txt, /OMR/); assert.match(txt, /USDT/); assert.match(txt, /3[,.\s]?744[.,]763/); assert.match(txt, /9[,.\s]?739[.,]38/);
    assert.deepEqual(logs, [], 'aucune erreur de page : ' + logs.join(' | '));
  });
  await ok('échange ancien sans aucun détail (meta vide) : pas de plantage, un reçu simple s’affiche', async () => {
    await page.evaluate(() => { try { R.back(); } catch (e) {} }); await wait(800);
    const txt = await receipt('BMCT260000000083');
    assert.ok(txt.length > 20, 'reçu vide : ' + JSON.stringify(txt)); assert.match(txt, /ETH/);
    assert.deepEqual(logs, [], 'aucune erreur de page : ' + logs.join(' | '));
  });
  await ctx.close();
}
await browser.close(); srv.close();
if (failed) { console.log(`\n${failed} FAILED`); process.exit(1); }
console.log('\nall passed');
