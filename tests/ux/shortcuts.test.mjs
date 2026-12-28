/* 20.1.1.77 — demande du propriétaire (24/12/2026) : « ajoute les raccourcis de service sur l'écran, des graphismes beaucoup mieux ».
   - accueil de l'administrateur : huit raccourcis, chacun ouvre un VRAI écran ; crédit rapide : le logo de l'opérateur ouvre Crédit avec cet opérateur choisi ;
   - montant du transfert : carte du destinataire (nom entier sur une ligne, crayon = changer), aucun solde « après transfert » inventé ;
   - transfert envoyé et reçu : une icône par ligne ; rien ne dépasse à 320 px, en français comme en arabe ; reçu d'opérateur : logo officiel. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 5).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const NAME = 'RIYA' + '#'.repeat(32) + 'ARDI';
const ROUTES = { transfer: 'admin-transfer', bills: 'admin-bills', credit: 'topup', benef: 'beneficiaries', receive: 'deposit', bank: 'withdraw-bank', swap: 'exchange', control: 'dy-control' };
const open = o => openApp(browser, url, Object.assign({ lang: 'fr', settle: 900, width: 390, height: 844, theme: 'light', admin: true }, o));
/* éléments visibles d'un écran qui dépassent de la largeur du téléphone */
const over = (page, sel, shadow) => page.evaluate(([s, sh]) => { const root = sh ? document.querySelector('#rcx').shadowRoot.querySelector(s) : document.querySelector(s), W = innerWidth;
  return [...root.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && !e.closest('.rb,.ah-wm,.ad-tr,[aria-hidden="true"]') && (r.left < -1 || r.right > W + 1); }).map(e => e.className + ' ' + Math.round(e.getBoundingClientRect().right)).slice(0, 4); }, [sel, shadow]);

await ok('accueil : huit raccourcis, chacun ouvre son écran', async () => {
  const { ctx, page, logs } = await open();
  assert.deepEqual(await page.$$eval('#home [data-ah-sv]', l => l.map(b => b.getAttribute('data-ah-sv'))), Object.keys(ROUTES));
  for (const [k, id] of Object.entries(ROUTES)) {
    await page.evaluate(() => R.go('home', { force: true })); await page.waitForSelector('#home.active [data-ah-sv="' + k + '"]', { timeout: 5000 }); await wait(650);
    const b = await page.$eval('#home [data-ah-sv="' + k + '"]', e => ({ t: e.innerText.trim(), svg: !!e.querySelector('svg'), h: e.getBoundingClientRect().height }));
    assert.ok(b.t.length > 2 && b.svg && b.h >= 44, k + ' ' + JSON.stringify(b));
    await page.click('#home [data-ah-sv="' + k + '"]', { timeout: 5000 });
    await page.waitForFunction(i => R.current() === i, id, { timeout: 5000 }).catch(() => { throw new Error(k + ' n’ouvre pas ' + id); });
  }
  assert.deepEqual(logs, []); await ctx.close();
});
await ok('crédit rapide : le logo ouvre Crédit avec cet opérateur', async () => {
  const { ctx, page } = await open();
  for (const op of ['OMANTEL', 'VODAFONE', 'OOREDOO']) {
    await page.evaluate(() => R.go('home', { force: true })); await page.waitForSelector('#home.active [data-ah-op="' + op + '"]', { timeout: 5000 }); await wait(650);
    assert.ok(await page.$eval('#home [data-ah-op="' + op + '"] img', i => i.complete && i.naturalWidth > 0), 'logo ' + op);
    await page.click('#home [data-ah-op="' + op + '"]', { timeout: 5000 });
    await page.waitForFunction(o => R.current() === 'topup' && OMXTopup.state.f.op === o, op, { timeout: 5000 });
  }
  await ctx.close();
});
for (const o of [{ lang: 'fr', width: 390 }, { lang: 'fr', width: 320 }, { lang: 'ar', width: 320, theme: 'dark' }]) await ok('transfert de bout en bout ' + JSON.stringify(o), async () => {
  const { ctx, page, logs } = await open(o);
  assert.deepEqual(await over(page, '#home'), [], 'accueil');
  await page.evaluate(n => { OMXTransferTest(n); function OMXTransferTest(name){ ContactsEngine.add({ number: '96879340117', name, fullName: name, country: 'OM' }); const s = AdminTransfer.state; s.f = { country: 'OM', svc: 'om-bank-muscat', phone: '79340117', name }; s.f.svc = 'om-number'; s.step = 'amt'; } R.go('admin-transfer', { force: true }); }, NAME);
  await page.waitForSelector('#admin-transfer.active .at-rcp', { timeout: 5000 }); await wait(700);
  assert.equal(await page.innerText('#admin-transfer .at-hname'), NAME);
  assert.equal(await page.$eval('#admin-transfer .at-hname', e => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map(x => Math.round(x.top))).size; }), 1, 'nom sur une ligne');
  assert.equal(await page.locator('#admin-transfer .at-rcp [data-at-back]').count(), 1, 'crayon');
  assert.deepEqual(await over(page, '#admin-transfer'), [], 'montant');
  const n = await page.$eval('#admin-transfer .at-hnum', e => ({ t: e.innerText, cut: e.scrollWidth > e.clientWidth + 1 || getComputedStyle(e).textOverflow === 'ellipsis' }));
  assert.equal(n.t, '+968 7934 0117'); assert.equal(n.cut, false, 'numéro entier avant l’envoi');
  assert.equal(await page.$$eval('#admin-transfer [data-at-amt]', l => new Set(l.map(b => Math.round(b.getBoundingClientRect().top))).size), 1, 'montants rapides sur une ligne');
  assert.ok(await page.$$eval('#admin-transfer [data-at-amt]', l => Math.min(...l.map(b => b.getBoundingClientRect().width))) >= 40, 'montants rapides assez larges');
  await page.fill('#at-amt', '25.5');
  const b = await page.locator('#at-go .sc-thumb').boundingBox(), g = await page.locator('#at-go').boundingBox(), rtl = o.lang === 'ar';
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(rtl ? g.x + 8 : g.x + g.width - 8, b.y + b.height / 2, { steps: 10 }); await page.mouse.up();
  await page.waitForSelector('#admin-transfer-done.active .at-om-rows', { timeout: 9000 }); await wait(1300);
  const mk = await page.$eval('#admin-transfer-done .at-om-mark', e => { const r = e.getBoundingClientRect(); return Math.abs(r.width - r.height); }); assert.ok(mk < 1, 'coche ronde : ' + mk);
  const rows = await page.$$eval('#admin-transfer-done .at-om-rows dl > div', l => l.map(d => !!d.querySelector('.at-ic svg')));
  assert.ok(rows.length >= 3 && rows.every(Boolean), 'une icône par ligne : ' + rows);
  assert.deepEqual(await over(page, '#admin-transfer-done'), [], 'envoyé');
  await page.click('#admin-transfer-done [data-at="receipt"]'); await page.waitForSelector('#rcx .rc-row', { timeout: 6000 }); await wait(2200);
  /* image téléchargée : le numéro est dessiné de gauche à droite dans toutes les langues */
  const dirs = await page.evaluate(() => { const o = CanvasRenderingContext2D.prototype.fillText, l = []; CanvasRenderingContext2D.prototype.fillText = function (s) { if (/^\+968/.test(s)) l.push(this.direction); return o.apply(this, arguments); };
    HTMLAnchorElement.prototype.click = () => {}; document.querySelector('#rcx').shadowRoot.querySelector('[data-act="png"]').click(); CanvasRenderingContext2D.prototype.fillText = o; return l; });
  assert.deepEqual(dirs, ['ltr'], 'numéro sur l’image');
  const rc = await page.evaluate(() => [...document.querySelector('#rcx').shadowRoot.querySelectorAll('.rc-row')].map(r => !!r.querySelector('dt .rc-ic path')));
  assert.ok(rc.length >= 3 && rc.every(Boolean), 'reçu : une icône par ligne : ' + rc);
  assert.deepEqual(await over(page, '.rc-ticket', true), [], 'reçu');
  assert.deepEqual(logs, []); await ctx.close();
});
await ok('reçu de crédit : logo officiel de l’opérateur ; image téléchargeable dessinée', async () => {
  const { ctx, page } = await open();
  await page.evaluate(() => { const x = { id: 'tx-top-x', reference: 'OMT01417001', kind: 'CREDIT_TOPUP', type: 'CREDIT_TOPUP', topup: { operator: 'OMANTEL', operatorName: 'Omantel', phone: '96891234567', tid: '8403226021992310001' }, direction: 'OUT', status: 'SUCCESS', currency: 'OMR', amount: 5, total: 5, createdAt: Date.now() }; Runtime.transactions.unshift(x); ReceiptView.openOperation(x); });
  await page.waitForSelector('#rcx .rc-row', { timeout: 6000 }); await wait(2000);
  const im = await page.evaluate(() => { const i = document.querySelector('#rcx').shadowRoot.querySelector('.rc-op img'); return i && { w: i.naturalWidth, s: i.getAttribute('src') }; });
  assert.ok(im && im.w > 0 && /omantel\.svg$/.test(im.s), JSON.stringify(im));
  await ctx.close();
});
await browser.close(); srv.close();
console.log(failed ? failed + ' échec(s)' : 'tout passe'); process.exit(failed ? 1 : 0);
