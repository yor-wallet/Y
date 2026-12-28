/* 20.1.1.79 — portefeuilles externes : sortie seulement vers le portefeuille d'un membre, attente d'un portefeuille neuf, code à
   l'enregistrement, règles affichées = règles du serveur, maximum par retrait. Aucune blockchain publique dans l'application. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const b = await launch('--window-size=500,1100');
let bad = 0; const ok = async (n, f) => { try { await f(); console.log('  ok  ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join(' | ')); } };
const wait = ms => new Promise(r => setTimeout(r, ms));
const go = async (p, id, w = 600) => { await p.evaluate(i => R.go(i, { force: true }), id); await wait(w); };
const pin = async p => { await p.waitForSelector('.ps #ps-dots', { timeout: 8000 }); await wait(300); for (const k of '482913') await p.keyboard.press(k); };
const calls = (p, n) => p.evaluate(x => (window.__rpcLog || []).filter(c => c.name === x), n);
const A = { mine: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', other: 'TJRabPrwbZy45sbavfcjinPJC18kjpRTv8', young: 'TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeBf', none: 'TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7' };
const past = new Date(Date.now() - 864e5).toISOString(), next = new Date(Date.now() + 5 * 36e5).toISOString();
const ext = [{ id: 'xw1', mine: true, network: 'tron', address: A.mine, label: 'Ledger', opens_at: past }, { id: 'xw2', mine: false, network: 'tron', address: A.other, label: 'x', opens_at: past }, { id: 'xw3', mine: true, network: 'tron', address: A.young, label: 'Trust <b>', opens_at: next }];
const form = async (p, addr) => { await p.evaluate(a => { const f = OMXWithdraw.state.form.c; Object.assign(f, { asset: 'USDT', net: 'tron', addr: '', amount: '', who: null }); R.go('withdraw-crypto', { force: true }); }); await p.waitForSelector('#withdraw-crypto #wc-addr'); await wait(500); await p.fill('#wc-addr', addr); await wait(700); await p.fill('#wc-amt', '5'); };
const base = { theme: 'light', width: 390, fx: { ext } };
{
  const { ctx, page, logs } = await openApp(b, url, { ...base, lang: 'fr' }); page.setDefaultTimeout(8000);
  await ok('adresse d’un inconnu : dite, et la demande ne part pas', async () => { await form(page, A.none); assert.match(await page.innerText('#wc-who'), /aucun membre Amvora/); await page.click('#wc-next'); await wait(500); assert.equal(await page.evaluate(() => R.current()), 'withdraw-crypto'); });
  await ok('« C’est le mien » ouvre l’enregistrement déjà rempli', async () => { await page.click('#wc-who [data-xw-reg]'); await wait(600); assert.equal(await page.inputValue('#xw-addr'), A.none); });
  await ok('portefeuille neuf : l’heure d’ouverture est dite, la demande ne part pas', async () => { await form(page, A.young); assert.match(await page.innerText('#wc-who'), /sera prêt le/); await page.click('#wc-next'); await wait(500); assert.equal(await page.evaluate(() => R.current()), 'withdraw-crypto'); });
  await ok('portefeuille d’un autre membre : accepté, sans dire à qui il est', async () => { await form(page, A.other); assert.equal((await page.innerText('#wc-who')).trim(), 'Membre Amvora vérifié'); await page.click('#wc-next'); await wait(700); assert.equal(await page.evaluate(() => R.current()), 'withdraw-confirm'); });
  await ok('mes portefeuilles prêts se choisissent d’un toucher ; pas ceux qui attendent', async () => { await form(page, ''); await go(page, 'withdraw-crypto'); const n = await page.locator('[data-xw-pick]').allInnerTexts(); assert.deepEqual(n.map(x => x.trim()), ['Ledger']); await page.click('[data-xw-pick]'); await wait(700); assert.equal(await page.inputValue('#wc-addr'), A.mine); });
  await ok('enregistrer : contrôles, code exigé, puis en attente dans la liste', async () => {
    await page.evaluate(() => ExtWallets.add()); await wait(600); await page.click('#xw-save'); assert.ok(await page.innerText('#xw-e-net')); await page.click('[data-xw-net="tron"]'); await wait(400);
    await page.fill('#xw-addr', '0x12'); await page.click('#xw-save'); assert.ok(await page.innerText('#xw-e-addr')); assert.ok(await page.innerText('#xw-e-name')); assert.equal((await calls(page, 'ext_wallet_add')).length, 0); await wait(1200);   /* l'application ignore un second toucher trop rapide */
    await page.fill('#xw-addr', A.none); await page.fill('#xw-name', 'Coffre'); await page.click('#xw-save'); await pin(page); await page.waitForSelector('#ext-wallets .xw-row', { timeout: 6000 }); await wait(500);
    const c = await calls(page, 'ext_wallet_add'); assert.equal(c.length, 1); assert.ok(c[0].args.p_pin_grant); assert.match(await page.locator('#ext-wallets .xw-row').first().innerText(), /Coffre[\s\S]*Prêt le/); });
  await ok('un nom n’est jamais lu comme du code', async () => { assert.equal(await page.locator('#ext-wallets .xw-row b b').count(), 0); });
  await ok('retirer demande confirmation, puis le portefeuille disparaît', async () => { const n = await page.locator('.xw-row').count(); await page.locator('[data-xw-rm]').first().click(); await page.click('.wd-ask [data-ask="yes"]'); await wait(900); assert.equal(await page.locator('.xw-row').count(), n - 1); });
  await ok('les règles affichées sont celles du serveur', async () => { assert.match(await page.innerText('.xw-rules'), /attend 24 heures/); });
  await ok('aucune erreur de page', async () => assert.deepEqual(logs.filter(l => /PAGEERROR|CSP/.test(l)), []));
  await ctx.close();
}
{
  const { ctx, page } = await openApp(b, url, { ...base, lang: 'fr', admin: true, fx: { exitMax: 3 } });
  await ok('au-dessus du maximum : dit avant l’envoi, avec la valeur', async () => { await page.evaluate(() => OMXWithdraw.load()); await wait(500); await form(page, A.mine); await page.click('#wc-next'); await wait(400); assert.match(await page.innerText('#wc-e-amt'), /maximum.*3 USDT/); assert.equal(await page.evaluate(() => R.current()), 'withdraw-crypto'); });
  await ok('le propriétaire libre de ses règles ne lit que ce qui le concerne', async () => { await go(page, 'ext-wallets', 1200); const x = await page.innerText('.xw-rules'); assert.doesNotMatch(x, /membre Amvora|heures/); assert.match(x, /votre code/); });
  await ctx.close();
}
await Promise.all([['fr', 'light'], ['ar', 'dark'], ['en', 'dark']].map(([lang, theme]) => ok('320 px ' + lang + ' : rien ne déborde, touches de 44 px', async () => {
  const { ctx, page } = await openApp(b, url, { ...base, lang, theme, width: 320, height: 700 }); const out = [];
  for (const s of ['ext-wallets', 'ext-wallet-add']) { await go(page, s, 900); out.push(...await page.evaluate(id => [...document.querySelectorAll('#' + id + ' :is(.xw,.xw-rules) *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1); }).map(e => id + ' déborde ' + e.className).concat([...document.querySelectorAll('#' + id + ' .xw-b')].filter(e => { const r = e.getBoundingClientRect(); return r.height < 44; }).map(e => id + ' petit ' + e.className)), s)); }
  await go(page, 'ext-wallets'); if (lang === 'ar') { const f = await page.$eval('.xw-a', e => getComputedStyle(e).fontFamily); assert.doesNotMatch(f, /Amvora AR/, 'adresse en chiffres arabes'); } await ctx.close(); assert.deepEqual(out, []);
})));
await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
