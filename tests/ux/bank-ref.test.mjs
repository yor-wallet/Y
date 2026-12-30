/* 20.1.1.106 — la référence de la banque donnée après un transfert de l'administrateur : le SMS repart, le PDF s'ouvre ; jamais une référence fabriquée,
   jamais le numéro d'Amvora à sa place, jamais « remis » sans l'accusé du réseau. Faux Supabase, vrai navigateur. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(), browser = await launch(), wait = ms => new Promise(r => setTimeout(r, ms)); let failed = 0;
const NAME = 'RIYA' + '#'.repeat(32) + 'ARDI', REF = '199275195989578';
const T = async (n, o, f) => { const { ctx, page, logs } = await openApp(browser, url, Object.assign({ settle: 700, admin: true, lang: 'fr', width: 402, height: 874 }, o)); try { await f(page, ctx); assert.deepEqual(logs, [], 'journal'); console.log('  ok  ', n); } catch (e) { failed++; console.log('  FAIL', n, '\n      ', String(e.message).split('\n').slice(0, 9).join(' | ')); } await ctx.close(); };
const send = async (page, o = {}) => {
  await page.evaluate(a => { const c = a.bank ? { account: 'OM810180000001299123456', name: a.n, fullName: a.n, country: 'OM' } : { number: '96879340117', name: a.n, fullName: a.n, country: 'OM' }; ContactsEngine.add(c); const s = AdminTransfer.state; s.f = { country: 'OM', svc: 'om-number', phone: '79340117', name: a.n }; s.step = 'amt'; R.go('admin-transfer', { force: true }); }, { n: NAME, bank: false });
  await wait(500); await page.fill('#at-amt', o.amt || '100'); if (o.tid) await page.fill('#at-tid', o.tid);
  await page.focus('#at-go'); await page.keyboard.press('Enter');
  if (o.stay) return; await page.waitForSelector('#admin-transfer-done.active .at-om-rows', { timeout: 12000 }); await wait(1000);
};
const D = '#admin-transfer-done ', err = page => page.innerText(D + '.br-e'), refs = page => page.evaluate(() => window.__refCalls || []);
await Promise.all([
  T('sans référence : le champ est là, rien n\'est parti ; faux numéros refusés avec leur raison ; la vraie est enregistrée une fois et l\'état des SMS s\'affiche', {}, async page => {
    await send(page); assert.equal(await page.evaluate(() => window.__transferCalls[0].p_tid), null);
    assert.equal(await page.locator(D + '.br-st').count(), 0, 'aucun état de SMS sans référence'); assert.ok(!(await page.innerText('#admin-transfer-done')).match(/Remis|Accepté/));
    assert.equal(await page.inputValue('#br-i-done'), '', 'aucune référence proposée');
    for (const [v, m] of [['', /incorrecte/], ['1234', /incorrecte/], ['abcdefgh', /incorrecte/], ['0000000', /incorrecte/], ['OMT01997001', /numéro Amvora/]]) { await page.fill('#br-i-done', v); await page.click(D + '.br-go'); assert.match(await err(page), m, v); }
    assert.equal((await refs(page)).length, 0, 'rien envoyé au serveur');
    await page.fill('#br-i-done', ' ١٩٩275 1959 89578 '); assert.equal(await page.inputValue('#br-i-done'), REF, 'chiffres arabes et espaces remis en ordre'); assert.equal(await err(page), '', 'le message s\'efface');
    await page.press('#br-i-done', 'Enter'); await page.waitForSelector(D + '.br-st .delivered', { timeout: 6000 });
    assert.deepEqual(await refs(page), [{ p_tx: 'tx-at1', p_tid: REF }]); const t = await page.innerText('#admin-transfer-done');
    assert.match(t, new RegExp('Référence de la banque\\s+' + REF)); assert.match(t, /SMS au destinataire\s+Remis\s+\d\d:\d\d/); assert.match(t, /SMS à vous\s+Accepté par le réseau/); assert.equal(await page.locator('#br-i-done').count(), 0, 'plus de champ');
  }),
  T('le reçu : champ sous le reçu de l\'administrateur, puis PDF permis ; rien pour les autres opérations', {}, async page => {
    await send(page); await page.click(D + '[data-at="receipt"]'); await page.waitForSelector('#receipt.active #br-i-rc', { timeout: 8000 });
    const pdf = () => page.evaluate(() => !!ReceiptView.pdfOf('tx-at1')); assert.equal(await pdf(), false, 'pas de PDF sans référence');
    await page.fill('#br-i-rc', REF); await wait(900); await page.click('#receipt .br-go'); await page.waitForSelector('#receipt .br-st .delivered', { timeout: 8000 }); assert.equal(await pdf(), true, 'PDF permis'); assert.equal(await page.locator('#receipt .br-in').count(), 0);
    assert.deepEqual(await page.evaluate(async () => { const out = []; for (const x of Runtime.transactions.filter(q => q.id !== 'tx-at1').slice(0, 6)) { R.go('home', { force: true }); await new Promise(f => setTimeout(f, 250)); openTxReceipt(x.id); for (let k = 0; k < 30 && !((document.querySelector('#rcx') || {}).shadowRoot || {}).childElementCount; k++) await new Promise(f => setTimeout(f, 100)); await new Promise(f => setTimeout(f, 250)); if (R.current() !== 'receipt') out.push('pas de reçu ' + x.id); if ((document.querySelector('#rcx-ref') || {}).innerHTML) out.push(x.id + ' ' + x.kind + ' ' + x.flow + ' ' + R.current() + ' ' + document.querySelector('#rcx-ref').innerText); } return out; }), [], 'aucun champ ailleurs');
  }),
  T('réponse perdue : le même envoi est repris, le serveur n\'enregistre qu\'une fois', { fx: { refLost: true } }, async page => {
    await send(page); await page.fill('#br-i-done', REF); await page.click(D + '.br-go'); await page.waitForFunction(() => /Réessayez/.test(document.querySelector('#admin-transfer-done .br-e').textContent), null, { timeout: 5000 });
    assert.equal(await page.locator(D + '.br-st').count(), 0, 'rien n\'est dit enregistré'); await page.click(D + '.br-go'); await page.waitForSelector(D + '.br-st', { timeout: 5000 }); assert.deepEqual((await refs(page)).map(x => x.p_tid), [REF, REF]);
  }),
  T('page du montant : le numéro d\'Amvora n\'est pas une référence ; la vraie part avec le transfert et l\'état des SMS s\'affiche', {}, async page => {
    await send(page, { tid: 'OMT01997001', stay: true }); await page.waitForFunction(() => /numéro Amvora/.test(document.getElementById('at-e-tid').textContent), null, { timeout: 5000 }); assert.equal(await page.evaluate(() => (window.__transferCalls || []).length), 0);
    await page.fill('#at-tid', REF); await wait(400); await page.focus('#at-go'); await page.keyboard.press('Enter'); await page.waitForSelector(D + '.br-st .delivered', { timeout: 14000 }); assert.equal(await page.evaluate(() => window.__transferCalls[0].p_tid), REF); assert.equal(await page.locator('#br-i-done').count(), 0); assert.equal((await refs(page)).length, 0);
  }),
  ...[['ar', 402, 874, 'light'], ['ar', 440, 956, 'dark'], ['fr', 440, 956, 'light'], ['en', 402, 874, 'dark']].map(([lang, width, height, theme]) => T('tient en entier, ' + lang + ' ' + width + ' × ' + height, { lang, width, height, theme }, async (page, ctx) => {
    await (await ctx.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62, bottom: 34, left: 0, right: 0 } }); await send(page);
    const see = () => page.evaluate(() => { const s = document.querySelector('.screen.active'), q = x => { const e = s.querySelector(x), b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom)]; }, out = [...s.querySelectorAll('.br *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.left < 0 || b.right > innerWidth); }).length, cut = [...s.querySelectorAll('.br label,.br .br-go,.br-l span,.br-l b')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent); return { br: q('.br'), done: q('.at-om-done'), low: Math.max(...[...s.querySelectorAll('.at-om-links button')].map(b => Math.round(b.getBoundingClientRect().bottom))), scroll: s.scrollHeight - s.clientHeight, out, cut }; });
    const good = (x, w) => { assert.ok(x.low <= height - 34 && x.scroll <= 1 && x.out === 0 && !x.cut.length && x.done[0] - x.br[1] >= 8, w + ' ' + JSON.stringify(x)); }; good(await see(), 'champ');
    const go = await page.locator(D + '.br-go').boundingBox(); assert.ok(go.height >= 44 && go.width >= 44, 'bouton touchable'); await page.fill('#br-i-done', REF); await page.click(D + '.br-go'); await page.waitForSelector(D + '.br-st .delivered', { timeout: 6000 }); await wait(500); good(await see(), 'état des SMS');
  }))
]);
await browser.close(); srv.close(); console.log(failed ? failed + ' échec(s)' : 'tout passe'); process.exit(failed ? 1 : 0);
