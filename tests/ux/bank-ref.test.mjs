/* 20.1.1.108 — rien à saisir : ni pour les SMS, ni pour le reçu PDF d'un transfert de l'administrateur (ce qu'il enregistre est confirmé). Faux Supabase, vrai navigateur. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(), browser = await launch(), wait = ms => new Promise(r => setTimeout(r, ms)); let failed = 0;
const NAME = 'RIYA' + '#'.repeat(32) + 'ARDI', REF = '199275195989578';
const T = async (n, o, f) => { const { ctx, page, logs } = await openApp(browser, url, Object.assign({ settle: 700, admin: true, lang: 'fr', width: 402, height: 874 }, o)); try { await f(page, ctx); assert.deepEqual(logs, [], 'journal'); console.log('  ok  ', n); } catch (e) { failed++; console.log('  FAIL', n, '\n      ', String(e.message).split('\n').slice(0, 9).join(' | ')); } await ctx.close(); };
const send = async (page, o = {}) => {
  await page.evaluate(a => { const c = a.bank ? { account: 'OM810180000001299123456', name: a.n, fullName: a.n, country: 'OM' } : { number: '96879340117', name: a.n, fullName: a.n, country: 'OM' }; ContactsEngine.add(c); const s = AdminTransfer.state; s.f = { country: 'OM', svc: 'om-number', phone: '79340117', name: a.n }; s.step = 'amt'; R.go('admin-transfer', { force: true }); }, { n: NAME, bank: false });
  await wait(500); await page.fill('#at-amt', o.amt || '100');
  await page.focus('#at-go'); await page.keyboard.press('Enter');
  await page.waitForSelector('#admin-transfer-done.active .at-om-rows', { timeout: 12000 }); await wait(1000);
};
const D = '#admin-transfer-done ', err = page => page.innerText(D + '.br-e'), refs = page => page.evaluate(() => window.__refCalls || []);
await Promise.all([
  T('rien à saisir : ni au montant ni à la fin ; le transfert part et l\'état des SMS s\'affiche seul', {}, async page => {
    await send(page); assert.equal(await page.evaluate(() => window.__transferCalls[0].p_tid), null);
    assert.equal(await page.locator(D + '.br-in').count(), 0, 'aucun champ'); await page.waitForSelector(D + '.br-st .delivered', { timeout: 8000 });
    const t = await page.innerText('#admin-transfer-done'); assert.match(t, /SMS au destinataire\s+Remis\s+\d\d:\d\d/); assert.match(t, /SMS à vous\s+Accepté par le réseau/); assert.equal((await refs(page)).length, 0);
    await page.click(D + '[data-at="receipt"]'); await page.waitForSelector('#receipt.active #rcx'); await wait(700); assert.equal(await page.evaluate(() => !!ReceiptView.pdfOf('tx-at1')), true, 'PDF sans rien saisir'); assert.equal(await page.locator('#receipt .br-in').count(), 0, 'aucun champ sous le reçu');
  }),
  T('virement bancaire : PDF permis aussi, aucun champ et aucun SMS', {}, async page => {
    await send(page, { bank: true }); await page.click(D + '[data-at="receipt"]'); await page.waitForSelector('#receipt.active #rcx'); await wait(700);
    assert.equal(await page.evaluate(() => !!ReceiptView.pdfOf('tx-at1')), true, 'PDF permis'); assert.equal(await page.locator('#receipt .br-in').count(), 0, 'aucun champ'); assert.equal((await refs(page)).length, 0);
  }),
  ...[['ar', 402, 874, 'light'], ['ar', 440, 956, 'dark'], ['fr', 440, 956, 'light'], ['en', 402, 874, 'dark']].map(([lang, width, height, theme]) => T('tient en entier, ' + lang + ' ' + width + ' × ' + height, { lang, width, height, theme }, async (page, ctx) => {
    await (await ctx.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62, bottom: 34, left: 0, right: 0 } }); await send(page);
    const see = () => page.evaluate(() => { const s = document.querySelector('.screen.active'), q = x => { const e = s.querySelector(x), b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom)]; }, out = [...s.querySelectorAll('.br *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.left < 0 || b.right > innerWidth); }).length, cut = [...s.querySelectorAll('.br label,.br .br-go,.br-l span,.br-l b')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent); return { br: q('.br'), done: q('.at-om-done'), low: Math.max(...[...s.querySelectorAll('.at-om-links button')].map(b => Math.round(b.getBoundingClientRect().bottom))), scroll: s.scrollHeight - s.clientHeight, out, cut }; });
    const good = (x, w) => { assert.ok(x.low <= height - 34 && x.scroll <= 1 && x.out === 0 && !x.cut.length && x.done[0] - x.br[1] >= 8, w + ' ' + JSON.stringify(x)); }; await page.waitForSelector(D + '.br-st .delivered', { timeout: 8000 }); await wait(500); good(await see(), 'état des SMS');
  }))
]);
await browser.close(); srv.close(); console.log(failed ? failed + ' échec(s)' : 'tout passe'); process.exit(failed ? 1 : 0);
