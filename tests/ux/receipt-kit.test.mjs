/* DYT 19.3.0 — le reçu du kit du propriétaire (brand/dyt-kit), branché sur les vraies données.
   1. FIDÉLITÉ : le composant de l'application (shadow root + css/dyt-receipt.css + js/screens/dyt-receipt.js) est comparé PIXEL PAR PIXEL à la démo ORIGINALE du kit
      (brand/dyt-kit/receipt/*, page propre de même largeur) : 5 types, 4 statuts, FR / EN / AR, sombre et clair — même taille, presque aucun pixel différent.
      Écarts voulus (demande du propriétaire) : 19.3.1 le bloc « Suivi » (frise Soumis / En cours / Confirmé) n'existe plus ; 19.3.2 la pastille d'état, la note sous le ticket et la ligne « Référence » non plus
      (et le bouton de copie du TID) ; 19.3.3 la ligne « Sécurité — Code à 6 chiffres vérifié » et la mention « par le serveur · valide 30 s » sous le prix fixé.
      La référence perd exactement les mêmes éléments, rien d'autre.
   2. DONNÉES : statut = celui du serveur (jamais « Confirmé » avant lui), aucune ligne inventée, nom enregistré + numéro, motif de refus lu dans les notifications,
      lien / QR « #/receipt/<réf> » qui ouvre le bon reçu (ou « introuvable »), pas de rejeu de l'animation, retraits, image PNG téléchargée. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 5).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const KIT = 'brand/dyt-kit/receipt/';
const BG = { dark: '#090B09', light: '#EEF1E8' };
/* the text of the receipt (it lives in a shadow root) */
const txt = page => page.evaluate(() => { const h = document.querySelector('#rcx'); const r = h && h.shadowRoot && h.shadowRoot.getElementById('rc-root'); return r ? r.innerText : ''; });
const html = page => page.evaluate(() => { const h = document.querySelector('#rcx'); const r = h && h.shadowRoot && h.shadowRoot.getElementById('rc-root'); return r ? r.innerHTML : ''; });
/* since 19.3.2 the reference is not written in the list any more: the receipt that is open is told by the label of its QR (« QR <réf> ») */
const qrRef = page => page.evaluate(() => { const h = document.querySelector('#rcx'); const q = h && h.shadowRoot && h.shadowRoot.querySelector('.rc-qr'); return q ? q.getAttribute('aria-label') : ''; });
async function diffPng(page, a, b){
  return page.evaluate(async ([x, y]) => {
    const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + s; });
    const [A, B] = await Promise.all([load(x), load(y)]);
    if (A.width !== B.width || A.height !== B.height) return { size: [A.width, A.height, B.width, B.height] };
    const px = i => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; };
    const da = px(A), db = px(B); let n = 0;
    for (let k = 0; k < da.length; k += 4) if (Math.max(Math.abs(da[k] - db[k]), Math.abs(da[k + 1] - db[k + 1]), Math.abs(da[k + 2] - db[k + 2])) > 24) n++;
    return { n, total: da.length / 4 };
  }, [a.toString('base64'), b.toString('base64')]);
}
/* the ORIGINAL kit files in a clean page (served by the same server so the very same fonts load) */
/* 20.1.1.50 — le propriétaire a demandé le reçu aux couleurs, à l'apparence et aux dimensions de l'application : la référence est le kit ORIGINAL
   + la même couche css/amvora-receipt.css + les mêmes jetons (--n-*, --om-f) lus sur la page de l'application, et les mêmes polices. */
const FONTS = (fs.readFileSync('css/app.css', 'utf8').match(/@font-face\{[^}]*\}/g) || []).join('');
async function appVars(page){ return page.evaluate(() => { const cs = getComputedStyle(document.documentElement), o = {}; for (const k of ['--n-bg','--n-s1','--n-s2','--n-t1','--n-t2','--n-t3','--n-line','--n-line2','--n-ink','--n-ink2','--n-gain','--n-loss','--n-soft','--om-f']) o[k] = cs.getPropertyValue(k).trim(); return o; }); }
async function refPage(theme, vars){
  const c = await browser.newContext({ viewport: { width: 390, height: 1500 }, deviceScaleFactor: 1 }), p = await c.newPage();
  const body = '<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/css/dyt-fonts.css"><style>' + FONTS + fs.readFileSync(KIT + 'dyt-receipt.css', 'utf8').replace(/@font-face\{[^}]*\}/g, '') + fs.readFileSync('css/amvora-receipt.css', 'utf8') +
    ':root{' + Object.entries(vars || {}).filter(([, v]) => v).map(([k, v]) => k + ':' + v).join(';') + '}' +
    '</style></head><body style="margin:0;background:' + ((vars && vars['--n-bg']) || BG[theme]) + '"><div style="padding:16px"><div id="rc"></div></div></body></html>';
  await p.route(url + '__ref.html', r => r.fulfill({ contentType: 'text/html', body })); await p.goto(url + '__ref.html');
  await p.addScriptTag({ content: fs.readFileSync(KIT + 'vendor/qrcode.js', 'utf8') }); /* 20.1.1.1 — le nom devient AMVORA (propriétaire, 06/12/2026) : le fichier du kit reste intact ; la référence est renommée EN MÉMOIRE,
     comme l'application (les références de démonstration « DYT-XX-… » ne changent pas). */
  await p.addScriptTag({ content: fs.readFileSync(KIT + 'dyt-receipt.js', 'utf8').replace(/\bDYT\b(?!-[A-Z0-9]{2})/g, 'Amvora') });
  return { c, p };
}
const MATRIX = {
  'fr/dark': [['swap', 'confirmed'], ['deposit', 'confirmed'], ['send', 'confirmed'], ['withdraw_bank', 'confirmed'], ['withdraw_crypto', 'confirmed'], ['swap', 'submitted'], ['swap', 'pending'], ['swap', 'failed'], ['deposit', 'failed'], ['withdraw_bank', 'pending']],
  'en/dark': [['swap', 'confirmed'], ['send', 'pending']],
  'ar/dark': [['swap', 'confirmed'], ['send', 'confirmed'], ['withdraw_crypto', 'confirmed']],
  'fr/light': [['swap', 'confirmed'], ['deposit', 'confirmed'], ['withdraw_crypto', 'failed']],
  'ar/light': [['withdraw_bank', 'confirmed']]
};
console.log('\n[fidélité au kit — pixel par pixel]');
for (const key of Object.keys(MATRIX)) {
  const [lang, theme] = key.split('/');
  const { ctx, page, logs } = await openApp(browser, url, { lang, theme, settle: 600, width: 390, height: 1500 });
  const { c: rc, p: rp } = await refPage(theme, await appVars(page));
  for (const [type, status] of MATRIX[key]) {
    await ok(`${key} · ${type} · ${status}`, async () => {
      await rp.evaluate(([t, st, l, th]) => {
        DYTReceipt.mount(document.getElementById('rc'), Object.assign({}, DYTReceipt.samples[t], { status: st }), { lang: l, theme: th, animate: false });
        const root = document.getElementById('rc'), tk = root.querySelector('.rc-track'); tk.previousElementSibling.remove(); tk.remove();      /* 19.3.1: the owner dropped the « Suivi » block … */
        root.querySelector('.rc-chip').remove(); root.querySelector('.rc-legal').remove();                                                           /* … 19.3.2: the state pill and the note under the ticket … */
        const ref = DYTReceipt.samples[t].ref; [...root.querySelectorAll('.rc-row')].filter(r => { const b = r.querySelector('.rc-copy'); return b && b.dataset.copy === ref; }).forEach(r => r.remove());   /* … and the « Référence » row … */
        const K = DYTReceipt.i18n[l].k;                                                                                                              /* … 19.3.3: the « Sécurité » row and the note under the fixed price: the reference loses the same elements, nothing else */
        [...root.querySelectorAll('.rc-row')].filter(r => r.querySelector('dt').textContent === K.security).forEach(r => r.remove());
        root.querySelectorAll('.rc-row dd small').forEach(sm => { if (sm.textContent === K.priceNote) sm.remove(); });
      }, [type, status, lang, theme]);
      await page.evaluate(([t, st, l]) => {
        const REASON = { deposit: { fr: 'Actif envoyé sur un réseau non pris en charge', en: 'Asset sent on an unsupported network', ar: 'تم الإرسال عبر شبكة غير مدعومة' }, other: { fr: 'Solde insuffisant lors de la vérification', en: 'Insufficient balance at check time', ar: 'رصيد غير كافٍ عند التحقق' } };
        const d = Object.assign({}, DYTReceipt.samples[t], { status: st }, st === 'failed' ? { reason: (REASON[t] || REASON.other)[l] } : {}), map = { confirmed: 'COMPLETED', pending: 'PENDING', failed: 'REJECTED', submitted: 'PENDING' };
        ReceiptView.openOperation({ id: 'k', transactionId: 'k', reference: d.ref, status: map[st], __status: st, createdAt: d.times[0], direction: d.direction === 'in' ? 'IN' : 'OUT', __op: d });
      }, [type, status, lang]);
      await page.waitForSelector('#rcx .rc-ticket', { timeout: 8000 });
      await page.evaluate(() => R.go('receipt', { force: true })); await page.waitForSelector('#rcx .rc-ticket');      /* (already on the receipt screen: the drawing above is the first one) */
      await page.evaluate(() => R.go('receipt', { force: true }));                       /* the next drawing is not animated: the final state at once */
      await page.waitForSelector('#rcx .rc-ticket'); await page.evaluate(() => document.fonts.ready); await wait(350);
      assert.equal(await page.evaluate(() => document.querySelector('#rcx').shadowRoot.getElementById('rc-root').classList.contains('is-anim')), false, 'no replay on a re-render');
      const app = await (await page.$('#rcx #rc-root')).screenshot();
      /* 20.1.1.77 : une icône par ligne (demande du propriétaire, 24/12/2026) : la référence reçoit les mêmes, rien d'autre */
      const ics = await page.evaluate(() => [...document.querySelector('#rcx').shadowRoot.querySelectorAll('.rc-row')].map(r => r.querySelector('.rc-ic').outerHTML));
      await rp.evaluate(l => document.querySelectorAll('#rc .rc-row dt').forEach((d, i) => d.insertAdjacentHTML('afterbegin', l[i] || '')), ics);
      await rp.evaluate(() => document.fonts.ready); await wait(250);
      const ref = await (await rp.$('#rc')).screenshot();
      const d = await diffPng(page, ref, app);
      assert.ok(!d.size, 'same size, got ' + JSON.stringify(d.size));
      assert.ok(d.n / d.total < 0.003, `${d.n} of ${d.total} pixels differ (anti-aliasing only: < 0.3 %)`);
    });
  }
  await ok(`${key} · pas d'erreur de page`, async () => assert.deepEqual(logs, []));
  await ctx.close(); await rc.close();
}

console.log('\n[données réelles — français]');
{
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'fr', theme: 'dark', settle: 900, width: 390, height: 1500, admin: true });
  const open = async (tx, snap) => {
    await page.evaluate(([t, s]) => {
      Runtime.transactions = Runtime.transactions.filter(x => x.id !== t.id); Runtime.transactions.unshift(t);
      Runtime.receipts.push(Object.assign({ id: 'rc-' + t.id, transactionId: t.id, status: t.status, direction: t.direction, kind: t.kind, amount: t.amount, currency: t.currency || 'OMR', fee: t.fee || 0, total: t.total || t.amount, reference: t.reference, createdAt: t.createdAt, asset: t.asset || null, beneficiary: t.beneficiary || null }, s || {}));
      ReceiptView.forget(); history.replaceState(null, '', '#/receipt'); R.go('receipt', { force: true });
    }, [tx, snap]);
    await page.waitForSelector('#rcx .rc-ticket', { timeout: 8000 }); await wait(2400);
  };
  const NOW = Date.now();
  await ok('échange confirmé : titre, montant signé, paire, prix du serveur, frais gratuits, code, QR, heure de confirmation lue au serveur', async () => {
    await open({ id: 'tx-sw1', reference: 'OMS-1001', kind: 'CRYPTO_SWAP', type: 'CRYPTO_SWAP', direction: 'OUT', status: 'SUCCESS', currency: 'OMR', amount: 250, fee: 0, vat: 0, total: 250, asset: 'USDT', createdAt: NOW - 3600e3,
      swap: { from_asset: 'USDT', from_amount: 250, to_asset: 'BTC', to_amount: 0.00262, price: 0.00001048, usd_value: 250, to_network: 'bitcoin' } });
    const t = await txt(page);
    assert.match(t, /Échange confirmé/); assert.match(t, /\+0,00262\s*BTC/); assert.match(t, /Vous payez\s+250,00 USDT/); assert.match(t, /Vous recevez\s+0,00262 BTC/);
    assert.match(t, /1 BTC = 95\D?4\d\d,\d\d USDT/, t); assert.match(t, /Gratuit/); assert.match(t, /Prix fixé\s+1 BTC/); assert.doesNotMatch(t, /Vérifié par le serveur|Rien n’est|volatiles|Référence/, 'no state pill, no note under the ticket, no « Référence » row (owner, 19.3.2)'); assert.doesNotMatch(t, /Sécurité|Code à 6 chiffres|valide 30 s/, 'no « Sécurité » row, no note under the fixed price (owner, 19.3.3)'); assert.match(t, /≈\s*250,00\s*\$/);
    assert.ok((await html(page)).includes('<svg viewBox="0 0 '), 'the QR is drawn');
    assert.doesNotMatch(t, /Suivi|Soumis/, 'no « Suivi » block (owner, 19.3.1)'); assert.ok(!(await html(page)).includes('rc-track'), 'no tracking line in the markup');
    assert.match(await page.evaluate(() => document.querySelector('#rcx').shadowRoot.querySelector('.rc-body .rc-section').textContent), /Détails/, 'the ticket body starts with « Détails »');
  });
  await ok('en cours : jamais « Confirmé » avant le serveur ; pastille de vérification', async () => {
    await open({ id: 'tx-sw2', reference: 'OMS-1002', kind: 'CRYPTO_SWAP', type: 'CRYPTO_SWAP', direction: 'OUT', status: 'PENDING', currency: 'OMR', amount: 100, fee: 0, vat: 0, total: 100, asset: 'USDT', createdAt: NOW - 60e3,
      swap: { from_asset: 'USDT', from_amount: 100, to_asset: 'ETH', to_amount: 0.0285, price: 0.000285, usd_value: 100 } });
    const t = await txt(page);
    assert.match(t, /Échange en cours/); assert.doesNotMatch(t, /Échange confirmé|Vérifié par le serveur|Vérification avant crédit/);
    assert.equal(await page.evaluate(() => document.querySelector('#rcx').shadowRoot.getElementById('rc-root').dataset.status), 'pending');
    assert.doesNotMatch(t, /Confirmé/, 'the word « Confirmé » does not appear before the server says so');
    assert.doesNotMatch(t, /administrat|admin/i, 'the person never reads who decides');
  });
  await ok('refusé : motif lu dans les notifications du serveur ; sans motif, aucune ligne « Motif » (rien d’inventé)', async () => {
    const tx = { id: 'tx-sw3', reference: 'OMS-1003', kind: 'CRYPTO_SWAP', type: 'CRYPTO_SWAP', direction: 'OUT', status: 'REJECTED', currency: 'OMR', amount: 50, fee: 0, vat: 0, total: 50, asset: 'USDT', createdAt: NOW - 120e3, swap: { from_asset: 'USDT', from_amount: 50, to_asset: 'BTC', to_amount: 0.0005, price: 0.00001, usd_value: 50 } };
    await open(tx);
    let t = await txt(page); assert.match(t, /Échange refusé/); assert.doesNotMatch(t, /Motif/, 'no invented reason');
    await page.evaluate(() => { Runtime.notifications = [{ id: 'n1', type: 'TX_REJECTED', transactionId: 'tx-sw3', data: { reason: 'Prix expiré' } }]; R.go('receipt', { force: true }); }); await wait(900);
    t = await txt(page); assert.match(t, /Motif\s+Prix expiré/);
  });
  await ok('transfert de crédit : opérateur, numéro, nom exact enregistré (qui passe à la ligne), TID', async () => {
    const NAME = 'RIYA' + '#'.repeat(32) + 'ARDI';
    await page.evaluate(async n => { const u = (await sb.auth.getUser()).data.user; window.__tables.user_items.push({ user_id: u.id, collection: 'contacts', item_id: 'CT-R1', data: { id: 'CT-R1', name: n, fullName: n, digits: '79340117', number: '79340117', country: 'OM' } }); await AuthEngine.hydrateRuntime(); }, NAME);
    await open({ id: 'tx-tp1', reference: 'OMT-2001', kind: 'CREDIT_TOPUP', type: 'CREDIT_TOPUP', direction: 'OUT', status: 'SUCCESS', currency: 'OMR', amount: 10, fee: 0, vat: 0, total: 10, createdAt: NOW - 600e3,
      beneficiary: { name: 'Vodafone · 96879340117' }, topupPhone: '96879340117', topup: { operatorName: 'Vodafone', phone: '96879340117', tid: '840322602199231001' } });
    const t = await txt(page);
    assert.match(t, /Crédit transféré/); assert.match(t, /Opérateur\s+Vodafone/); assert.match(t, /Numéro\s+\+968 7934 0117/); assert.ok(t.includes(NAME), 'the exact name'); assert.match(t, /TID\s+840322602199231001/);
    assert.equal(await page.evaluate(() => document.querySelector('#rcx').shadowRoot.querySelectorAll('.rc-copy, .rc-chip, .rc-legal').length), 0, 'no copy button on the TID, no state pill, no note under the ticket (owner, 19.3.2)'); assert.doesNotMatch(t, /Référence/);
    assert.match(t, /−10,000\s*OMR/); assert.doesNotMatch(t, /\$/, 'no dollar equivalent on a rial receipt (owner, 20.1.1.50)');
    assert.equal(await page.evaluate(() => { const r = document.querySelector('#rcx').shadowRoot.getElementById('rc-root'); return [...r.querySelectorAll('.rc-row')].every(d => d.scrollWidth <= d.clientWidth + 1); }), true, 'no row overflows');
  });
  await ok('fonds reçus (crédit de l’administrateur) : montant vert signé « + », source, aucune valeur inventée', async () => {
    await open({ id: 'tx-cr1', reference: 'OMA-3001', kind: 'ADMIN_DEPOSIT', type: 'ADMIN_DEPOSIT', direction: 'IN', status: 'SUCCESS', currency: 'OMR', amount: 300, fee: 0, vat: 0, total: 300, asset: undefined, createdAt: NOW - 900e3, beneficiary: { name: 'Live X Digitale' } });
    const t = await txt(page);
    assert.match(t, /Fonds reçus/); assert.match(t, /\+300,000\s*OMR/); assert.match(t, /Source\s+Live X Digitale/); assert.doesNotMatch(t, /Réseau|Hash|Adresse/);
    assert.ok((await html(page)).includes('sign-in'), 'incoming amount in green');
  });
  await ok('anciens transferts d’argent : bénéficiaire, numéro, service ; envoi crypto entre utilisateurs : destinataire + code', async () => {
    await open({ id: 'tx-fx1', reference: 'OMF-4001', kind: 'FIAT_EXTERNAL', type: 'TRANSFER', direction: 'OUT', status: 'SUCCESS', currency: 'OMR', amount: 12.5, fee: 0, vat: 0, total: 12.5, createdAt: NOW - 3600e3 * 30, beneficiary: { name: 'Salim Al Harthy', phone: '+96899112233', networkName: 'Orange Money' } });
    let t = await txt(page);
    assert.match(t, /Transfert effectué/); assert.match(t, /Bénéficiaire\s+Salim Al Harthy/); assert.match(t, /Numéro\s+\+968 9911 2233/); assert.match(t, /Service\s+Orange Money/);
    await open({ id: 'tx-cs1', reference: 'OMC-5001', kind: 'CRYPTO_TRANSFER', type: 'CRYPTO_SEND', direction: 'OUT', status: 'SUCCESS', currency: 'OMR', amount: 40, fee: 0, vat: 0, total: 40, asset: 'USDT', createdAt: NOW - 1800e3, beneficiary: { name: 'Youssef A.', yorId: 'YOR-482107' } });
    t = await txt(page);
    assert.match(t, /Envoi confirmé/); assert.match(t, /Destinataire\s+Youssef A\./); assert.match(t, /FRD-482107/); assert.doesNotMatch(t, /Sécurité|Code à 6 chiffres/); assert.match(t, /−40,00\s*USDT/);
  });
  await ok('référence demandée (lien, QR, bouton du mail) : ouvre CE reçu même si un autre a été ouvert ; une référence inconnue : « Reçu introuvable » ; l’adresse suit le reçu', async () => {
    await open({ id: 'tx-a', reference: 'OMA-6001', kind: 'ADMIN_DEPOSIT', type: 'ADMIN_DEPOSIT', direction: 'IN', status: 'SUCCESS', currency: 'OMR', amount: 1, fee: 0, vat: 0, total: 1, createdAt: NOW, beneficiary: { name: 'Live X Digitale' } });
    assert.equal(await page.evaluate(() => location.hash), '#/receipt/OMA-6001');
    await page.evaluate(() => ReceiptView.openRef('FRD-TX100001'));
    await page.waitForFunction(() => { const h = document.querySelector('#rcx'), q = h && h.shadowRoot && h.shadowRoot.querySelector('.rc-qr'); return !!q && /FRD-TX100001/.test(q.getAttribute('aria-label')); }, null, { timeout: 8000 });
    assert.doesNotMatch(await qrRef(page), /OMA-6001/); assert.equal(await page.evaluate(() => location.hash), '#/receipt/FRD-TX100001');
    await page.evaluate(() => ReceiptView.openRef('OMX-INCONNU-1'));
    await page.waitForFunction(() => /Reçu introuvable/.test((document.getElementById('rcx-gone') || { innerText: '' }).innerText), null, { timeout: 8000 });
    assert.equal(await page.locator('#rcx-gone [data-rcx="home"]').count(), 1); assert.equal(await txt(page), '');
  });
  await ok('animation : une fois à l’ouverture (classe is-anim), jamais rejouée par un nouveau dessin ; le statut qui change en direct la rejoue', async () => {
    const anim = () => page.evaluate(() => document.querySelector('#rcx').shadowRoot.getElementById('rc-root').classList.contains('is-anim'));
    await open({ id: 'tx-an1', reference: 'OMA-7001', kind: 'ADMIN_DEPOSIT', type: 'ADMIN_DEPOSIT', direction: 'IN', status: 'PENDING', currency: 'OMR', amount: 5, fee: 0, vat: 0, total: 5, createdAt: NOW, beneficiary: { name: 'Live X Digitale' } });
    await page.evaluate(() => { history.replaceState(null, '', '#/receipt'); R.go('home', { reset: true }); R.go('receipt'); }); await wait(900);
    assert.equal(await anim(), true, 'first opening animates');
    await page.evaluate(() => R.go('receipt', { force: true })); await wait(700);
    assert.equal(await anim(), false, 'a re-render does not replay');
    await page.evaluate(() => { const t = Runtime.transactions.find(x => x.id === 'tx-an1'); t.status = 'SUCCESS'; R.go('receipt', { force: true }); }); await wait(900);
    assert.equal(await anim(), true, 'the status changed: badge and sparks play again');
    assert.match(await txt(page), /Fonds reçus/);
  });
  await ok('Télécharger : image PNG « recu-<réf>.png » ; Partager : sans partage natif, le résumé est copié', async () => {
    await open({ id: 'tx-dl1', reference: 'OMA-8001', kind: 'ADMIN_DEPOSIT', type: 'ADMIN_DEPOSIT', direction: 'IN', status: 'SUCCESS', currency: 'OMR', amount: 7, fee: 0, vat: 0, total: 7, createdAt: NOW, beneficiary: { name: 'Live X Digitale' } });
    const dl = page.waitForEvent('download', { timeout: 8000 });
    await page.locator('#rcx .rc-btn.primary').click();
    const d = await dl; assert.equal(d.suggestedFilename(), 'recu-OMA-8001.png');
    const png = fs.readFileSync(await d.path()); assert.equal(png.readUInt32BE(16), 1080, 'width 1080');
    await page.evaluate(() => { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); window.__copied = ''; navigator.clipboard.writeText = t => { window.__copied = t; return Promise.resolve(); }; });
    await page.locator('#rcx .rc-actions .rc-btn:not(.primary)').click(); await wait(300);
    assert.match(await page.evaluate(() => window.__copied), /Amvora — Fonds reçus\n\+7,000 OMR\nRéférence : OMA-8001/);
  });
  await ok('le bouton retour ramène à l’accueil ; pas d’erreur de page', async () => {
    await page.locator('#rcx .rc-top .rc-icon-btn').first().click(); await wait(700);
    assert.equal(await page.evaluate(() => R.current()), 'home'); assert.deepEqual(logs, []);
  });
  await ctx.close();
}

console.log('\n[lien / QR à l’ouverture de l’application]');
{
  const { ctx, page, logs } = await openApp(browser, url, { hash: '#/receipt/' + encodeURIComponent('FRD-TX100003'), lang: 'fr', theme: 'dark', settle: 1200, width: 390, height: 1500 });
  await ok('l’adresse du QR ouvre directement le reçu de cette opération, rempli par le serveur', async () => {
    await page.waitForSelector('#rcx .rc-ticket', { timeout: 12000 }); await wait(500);
    assert.equal(await page.evaluate(() => R.current()), 'receipt');
    const t = await txt(page); assert.match(await qrRef(page), /FRD-TX100003/); assert.match(t, /Transfert effectué|Transfert en cours/); assert.match(t, /Sal###rthy|Mar###ushi|Noo###wati|Ham###yabi|Kha###wahi|Fat###indi/);
    assert.ok((await page.evaluate(() => location.hash)).endsWith('FRD-TX100003'));
  });
  await ok('pas d’erreur de page', async () => assert.deepEqual(logs, []));
  await ctx.close();
}
{
  const { ctx, page } = await openApp(browser, url, { hash: '#/receipt/' + encodeURIComponent('OMX-AUTRE-COMPTE'), lang: 'en', theme: 'dark', settle: 1200, width: 390, height: 1000 });
  await ok('une référence qui n’est pas dans ce compte : « Receipt not found » et un bouton pour revenir à l’accueil (le serveur ne répond que pour les opérations de la personne)', async () => {
    await page.waitForFunction(() => /Receipt not found/.test((document.getElementById('rcx-gone') || { innerText: '' }).innerText), null, { timeout: 12000 }); await wait(800);
    await page.click('#rcx-gone [data-rcx="home"]'); await wait(600); assert.equal(await page.evaluate(() => R.current()), 'home');
  });
  await ctx.close();
}

console.log('\n[retraits — le reçu s’ouvre depuis le suivi]');
{
  const { ctx, page, logs } = await openApp(browser, url, { lang: 'en', theme: 'dark', settle: 900, width: 390, height: 1500 });
  await ok('retrait crypto confirmé : réseau, adresse, frais, total, hash ; « Retour » revient au suivi', async () => {
    await page.evaluate(() => { OMXWithdraw.state.crypto = { enabled: true, networks: [], balances: {}, items: [{ id: 'w1', reference: 'OMW-9001', asset: 'USDT', network: 'tron', address: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', memo: null, amount: 40, fee: 1, status: 'COMPLETED',
        tx_hash: 'a'.repeat(64), admin_note: null, transaction_id: 'tx-w1', created_at: new Date(Date.now() - 7200e3).toISOString(), processing_at: new Date(Date.now() - 3600e3).toISOString(), completed_at: new Date(Date.now() - 1800e3).toISOString() }] };
      OMXWithdraw.state.bank = { items: [], banks: [], enabled: true }; OMXWithdraw.state.at = Date.now(); OMXWithdraw.open('crypto', 'w1'); });
    await page.waitForSelector('#withdraw-track [data-wd="receipt"]', { timeout: 8000 }); await wait(500);
    await page.click('#withdraw-track [data-wd="receipt"]'); await page.waitForSelector('#rcx .rc-ticket', { timeout: 8000 }); await wait(2300);
    const t = await txt(page);
    assert.match(t, /Withdrawal sent/); assert.match(t, /−40\.00\s*USDT/); assert.match(t, /Network\s+TRON/); assert.match(t, /To address\s+TR7NHq…jLj6t|TR7NHq…Lj6t/); assert.match(t, /Total debited\s+41\.00 USDT/); assert.match(t, /Transaction hash\s+0?x?aaaaaa…aaaa/);
    assert.doesNotMatch(t, /Verified by the DYT server|Verified by the Amvora server|Reference|Security|6-digit code/);
    await page.locator('#rcx .rc-top .rc-icon-btn').first().click(); await wait(700);
    assert.equal(await page.evaluate(() => R.current()), 'withdraw-track');
  });
  await ok('retrait bancaire annulé : « Annulé », motif du serveur, IBAN masqué (4 premiers et 4 derniers signes)', async () => {
    await page.evaluate(() => R.go('home', { reset: true })); await wait(500);
    await page.evaluate(() => { OMXWithdraw.state.bank = { enabled: true, available: 0, min: 10, banks: [{ code: 'BMCT', en: 'Bank Muscat', fr: 'Bank Muscat', ar: 'بنك مسقط' }], items: [{ id: 'b1', reference: 'OMB-9101', amount: 150, holder: 'Amira Al Said', bank_code: 'BMCT', bank_name: 'Bank Muscat', account_number: '0123456789', iban: 'OM810270000000000004821',
        status: 'CANCELLED', admin_note: null, paid_ref: null, created_at: new Date(Date.now() - 7200e3).toISOString(), decided_at: null, paid_at: null }] }; OMXWithdraw.open('bank', 'b1'); });
    await page.waitForSelector('#withdraw-track [data-wd="receipt"]'); await page.click('#withdraw-track [data-wd="receipt"]'); await page.waitForSelector('#rcx .rc-ticket'); await wait(2300);
    const t = await txt(page);
    assert.match(t, /Cancelled/); assert.match(t, /Reason\s+Cancelled — the amount was returned to your balance/); assert.match(t, /OM81 •••• •••• 4821/); assert.doesNotMatch(t, /0270000000000004821|0123456789/); assert.match(t, /Beneficiary\s+Amira Al Said/); assert.doesNotMatch(t, /Nothing was debited/);
  });
  await ok('pas d’erreur de page', async () => assert.deepEqual(logs, []));
  await ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall ok'); process.exit(failed ? 1 : 0);
