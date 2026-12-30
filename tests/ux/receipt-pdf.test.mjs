/* 20.1.1.105 — le reçu PDF (demandes du propriétaire du 30/12/2026 : modèle dessiné dans Adobe, partageable, généré chaque fois ; puis « version mobile, une autre apparence, chiffres plus petits »).
   1. ÉCRITURE : formes arabes identiques à HarfBuzz (receipt-shaping.json), sens de lecture, fichier valide (adresses de chaque objet vérifiées),
      modèle d'Adobe intact, rien qui sorte de l'appareil. FORMAT : la largeur d'un téléphone, un écran de haut, rien qui se touche, page arabe en miroir, motif propre à chaque reçu.
   2. RÈGLES : un PDF seulement pour une opération confirmée par le serveur ; un transfert vers une banque ou un numéro seulement avec la référence de la banque ; jamais pour un solde saisi à la main.
   3. BOUTONS : « Partager » ouvre le menu du téléphone avec le fichier, « Télécharger » l'enregistre ; en cas d'échec, l'image et le résumé d'avant.
   4. LE SITE (/exchange/) : le même reçu, avec les mêmes règles, dans la fenêtre d'une opération ; un retrait bancaire payé n'apparaît qu'une fois. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { serve, launch, openApp } from './harness.mjs';
import { serve as serveSite, openSite } from './exchange-bench.mjs';
const { srv, url: base } = await serve(), url = base.replace(/\/$/, ''); const browser = await launch();
let failed = 0; const ONLY = process.env.ONLY || '';
const ok = (name, fn) => ONLY && !name.includes(ONLY) ? null : fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 6).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms)), NOW = Date.UTC(2026, 11, 30, 10, 5, 0);
const META = JSON.parse(fs.readFileSync('assets/receipt/amvora-recu.json', 'utf8')), BASE = fs.readFileSync('assets/receipt/amvora-recu.pdf'), SHAPES = JSON.parse(fs.readFileSync('tests/ux/receipt-shaping.json', 'utf8'));

/* le texte écrit par l'appareil : dernier flux de la page, glyphes -> lettres (table du modèle) ; l'arabe est rendu dans l'ordre visuel */
const back = Object.fromEntries(['R', 'B', 'r', 'b'].map(k => { const m = {}; for (const [c, g] of Object.entries(META.fonts[k].map)) m[g] = c; for (const [c, f] of Object.entries(META.fonts[k].forms || {})) f.forEach(g => { if (g) m[g] = c; }); for (const [a, b, g] of META.fonts[k].lig || []) m[g] = m[b] + m[a]; for (let n = 0; n < 3; n++) for (const q of META.fonts[k].calt || []) for (const [a, b] of q[1]) if (m[a]) m[b] = m[a]; return [k, m]; }));
const FONT = { FR: 'R', FB: 'B', FA: 'r', FC: 'b' };
function read(buf){
  const s = buf.toString('latin1'), at = Number(/startxref\s+(\d+)\s+%%EOF\s*$/.exec(s)[1]), table = s.slice(at), refs = [...table.matchAll(/^(\d+) 1\n(\d{10}) 00000 n $/gm)].map(m => [Number(m[1]), Number(m[2])]);
  const obj = n => { const o = refs.find(r => r[0] === n)[1]; return s.slice(o, s.indexOf('endobj', o)); };
  const id = Number(/\/Contents\[\d+ 0 R (\d+) 0 R\]/.exec(obj(META.page))[1]), head = obj(id), o = refs.find(r => r[0] === id)[1], from = s.indexOf('stream\n', o) + 7, len = Number(/\/Length (\d+)/.exec(head)[1]);
  const raw = buf.subarray(from, from + len), body = (/FlateDecode/.test(head.slice(0, 200)) ? zlib.inflateSync(raw) : raw).toString('latin1');
  const lines = [...body.matchAll(/BT .*? ET/g)].map(m => [...m[0].matchAll(/\/(F[RBAC]) [\d.]+ Tf<([0-9a-f]*)>/g)].map(q => q[2].match(/.{4}/g).map(h => back[FONT[q[1]]][parseInt(h, 16)] || '?').join('')).join(''));
  /* chaque texte posé : place, taille et largeur réelles (les lettres du modèle ont leur chasse dans la table) ; les traits de séparation et le motif */
  const page = obj(META.page), box = /MediaBox\[([\d.\- ]+)\]/.exec(page)[1].split(' ').map(Number), top = box[3];
  const put = [...body.matchAll(/BT ([\d. ]+) rg 1 0 0 1 (-?[\d.]+) (-?[\d.]+) Tm (.*?) ET/g)].map((m, i) => { let w = 0, size = 0; for (const q of m[4].matchAll(/\/(F[RBAC]) ([\d.]+) Tf<([0-9a-f]*)>/g)) { size = Math.max(size, q[1] === 'FA' || q[1] === 'FC' ? q[2] / 1.06 : Number(q[2])); q[3].match(/.{4}/g).forEach(h => { w += META.fonts[FONT[q[1]]].adv[parseInt(h, 16)] / 1000 * q[2]; }); } return { t: lines[i], x: Number(m[2]), y: top - Number(m[3]), w, size }; });
  const rules = [...body.matchAll(/RG \.5 w ([\d.]+) ([\d.]+) m ([\d.]+) /g)].map(m => ({ a: Number(m[1]), y: top - Number(m[2]), b: Number(m[3]) }));
  return { s, at, refs, lines, text: lines.join('\n'), page, body, put, rules, w: box[2] - box[0], h: box[3] - box[1], way: body.slice(body.indexOf('q .45 w'), body.indexOf('\nQ\n')) };
}
const flip = s => [...s].reverse().join('');                      /* un texte arabe seul, dans l'ordre visuel */

/* trois parties indépendantes, en même temps */
async function ecriture(){
  const page = await browser.newPage(), asked = [], errs = []; page.on('request', r => asked.push(r.url())); page.on('pageerror', e => errs.push(e.message));
  await page.goto(url + '/offline.html'); await page.addScriptTag({ url: '/js/vendor/qrcode.js' }); await page.addScriptTag({ url: '/js/receipt-flow.js' }); await page.addScriptTag({ url: '/js/receipt-pdf.js' });
  const make = (d, o = {}) => page.evaluate(async ([d, o]) => { const u = await AmvReceiptPdf.build(d, o); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); }, [d, Object.assign({ lang: 'en', link: 'https://y.amvora.workers.dev/#/receipt/' + d.ref, now: NOW + 60000 }, o)]).then(b => Buffer.from(b, 'base64'));
  await ok('arabe : chaque mot prend les mêmes formes que HarfBuzz, dans les deux graisses', async () => {
    const bad = await page.evaluate(async S => { const o = []; for (const k of ['r', 'b']) for (const [w, g] of Object.entries(S[k])) { const m = await AmvReceiptPdf.shape(w, k === 'b'); if (JSON.stringify(m) !== JSON.stringify(g)) o.push(w); } return o; }, SHAPES);
    assert.deepEqual(bad, []); assert.ok(Object.keys(SHAPES.r).length > 130);
  });
  await ok('sens de lecture : nombres, latin et arabe mêlés', async () => {
    const v = (s, r) => page.evaluate(([s, r]) => AmvReceiptPdf.visual(s, r), [s, r]);
    assert.equal(await v('Bank Muscat', false), 'Bank Muscat'); assert.equal(await v('حساب Amvora', true), 'Amvora ' + flip('حساب')); assert.equal(await v('رقم 100.000 ريال', true), flip('ريال') + ' 100.000 ' + flip('رقم'));
    assert.equal(await v('(بنك)', true), '(' + flip('بنك') + ')'); assert.equal(await v('+968 7263 6044', false), '+968 7263 6044');
  });
  const D = { type: 'transfer', status: 'confirmed', amount: 1250.5, asset: 'OMR', decimals: 3, fee: 0, ref: 'OMT00000002', times: [NOW, NOW, NOW], sender: '+968 7000 0001', name: 'محمد أحمد', number: '+968 9000 0002', service: 'Bank Muscat', proof: '199275195989578123', proofKind: 'bank' };
  await ok('fichier : le modèle d’Adobe reste intact, chaque objet ajouté est à l’adresse annoncée, code cliquable, titre', async () => {
    const b = await make(D), r = read(b); if (process.env.OUT) fs.writeFileSync(process.env.OUT + '/essai.pdf', b);
    assert.ok(b.subarray(0, BASE.length).equals(BASE), 'le modèle est le début du fichier'); assert.ok(b.length - BASE.length < 24000, 'ajout de ' + (b.length - BASE.length) + ' octets');
    assert.equal(r.refs.length, 3); r.refs.forEach(([n, o]) => assert.ok(r.s.startsWith(n + ' 0 obj', o), 'objet ' + n)); assert.match(r.s.slice(r.at), new RegExp('/Prev ' + META.xref + '/ID\\[<' + META.id + '>'));
    assert.ok(r.page.includes('/URI(https://y.amvora.workers.dev/#/receipt/OMT00000002)')); assert.ok(r.s.includes('/Title<FEFF'));
  });
  await ok('contenu : numéro, montant en chiffres, les deux numéros, référence de la banque, délai — en arabe et en anglais, puis en français ; ni montant en lettres, ni adresse du site, ni phrase sur la facture fiscale', async () => {
    const e = read(await make(D)), f = read(await make(D, { lang: 'fr' }));
    for (const w of ['OMT00000002', '1,250.500', 'OMR', '30/12/2026  14:05 (GMT+4)', '+968 7000 0001', '+968 9000 0002', 'Bank Muscat', '199275195989578123', flip('إيصال معاملة'), flip('محمد أحمد'), flip('مرجع البنك')]) { assert.ok(e.text.includes(w), 'en : ' + w); assert.ok(f.text.includes(w), 'fr : ' + w); }
    for (const w of ['Transaction receipt', 'Money transfer', 'Bank reference', 'The bank may take time to credit the amount']) assert.ok(e.text.includes(w), w);
    for (const w of ['Reçu de transaction', 'Transfert d’argent', 'Référence de la banque', 'La banque peut mettre du temps']) assert.ok(f.text.includes(w), w);
    assert.doesNotMatch(e.text + f.text, /[Aa]dministrat|undefined|NaN|null|\?/); assert.doesNotMatch(e.text + f.text, new RegExp('workers|https?:|tax invoice|facture fiscale|hundred|cinquante|rials|' + flip('ضريبية') + '|' + flip('ريال')));
  });
  await ok('identité de l’entreprise : rien d’inventé (ni registre, ni TVA, ni licence, ni cachet) tant que le propriétaire ne l’a pas donnée', async () => {
    const c = await page.evaluate(() => AmvReceiptPdf.company), t = read(await make(D)).text;
    for (const [k, w] of [['cr', 'C.R. No.'], ['vat', 'VAT No.'], ['licence', 'Licence']]) if (!c[k]) assert.ok(!t.includes(w), w);
  });
  /* deux textes posés sur la même bande ne se recouvrent jamais ; un trait ne traverse pas un texte */
  const tidy = (r, who) => {
    const P = r.put.filter(p => p.w > 0); for (const p of P) { assert.ok(p.x >= 23.9 && p.x + p.w <= r.w - 23.9, who + ' : « ' + p.t + ' » de ' + p.x.toFixed(1) + ' à ' + (p.x + p.w).toFixed(1)); assert.ok(p.y > 20 && p.y < r.h - 8, who + ' : hauteur de « ' + p.t + ' »'); assert.ok(p.size >= 5, who + ' : « ' + p.t + ' » illisible'); }
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = P[i], b = P[j], v = Math.min(a.y + a.size * .2, b.y + b.size * .2) - Math.max(a.y - a.size * .72, b.y - b.size * .72), h = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x); assert.ok(!(v > .6 && h > .4), who + ' : « ' + a.t + ' » touche « ' + b.t + ' »'); }
    for (const l of r.rules) for (const p of P) assert.ok(l.y > p.y + p.size * .22 || l.y < p.y - p.size * .74, who + ' : un trait traverse « ' + p.t + ' »');
  };
  await ok('code vers la vérification en ligne (/r/…) : le bon lien, ses mots dans les trois langues, rien ne se touche', async () => {
    const link = 'https://y.amvora.workers.dev/r/a1b2c3d4e5f60718', o = { link, check: true };
    for (const [lang, w] of [['fr', ['Vérifier en ligne', 'Scannez ou touchez le code']], ['en', ['Verify online', 'Scan or tap the code']], ['ar', ['Verify online']]]) { const r = read(await make(D, Object.assign({ lang }, o))); assert.ok(r.page.includes('/URI(' + link + ')'), lang); for (const x of w.concat(flip('تحقق عبر الإنترنت'), flip('امسح الرمز أو المسه'))) assert.ok(r.text.includes(x), lang + ' : ' + x); tidy(r, 'lien ' + lang); }
    assert.ok(!read(await make(D)).text.includes('Verify online'), 'sans ce lien, le texte d’avant');
  });
  await ok('chaque type d’opération, dans les trois langues : pas de ligne vide, rien ne dépasse, rien ne se touche, une page de téléphone', async () => {
    const H = '5a1e9c7b3f0d2e8a4c6b1f9e7d3a5c2b8e0f4a6d1c3b5e7f9a2d4c6e8b0a1f3e', A = '0x' + '8f3C9a1b5e2D7c40'.repeat(2) + 'A61f9B2e';
    const S = [{ type: 'withdraw_crypto', amount: 120.25, asset: 'USDT', decimals: 2, fee: 1, feeAsset: 'USDT', account: 'FRD-ABC123', network: 'Ethereum (ERC-20)', to: A, hash: H }, { type: 'withdraw_bank', amount: 200, asset: 'OMR', decimals: 3, account: 'FRD-ABC123', beneficiary: 'ESSAI EXEMPLE', bank: 'Sohar International', iban: 'OM81 •••• •••• 4821', proof: 'BM998120', proofKind: 'bank' },
      { type: 'swap', amount: 0.02512345, asset: 'BTC', decimals: 5, pay: { amount: 2384.1, asset: 'USDT', decimals: 2 }, price: 94908.12, priceAsset: 'USDT', priceBase: 'BTC', fee: 0, feeAsset: 'USDT', account: 'FRD-ABC123' }, { type: 'send', amount: 0.35, asset: 'ETH', decimals: 4, account: 'FRD-ABC123', recipient: { name: 'ESS###EXEMPLE', id: 'FRD-XYZ789' } },
      { type: 'credit', amount: 40, asset: 'USDT', decimals: 2, account: 'FRD-ABC123', source: 'ESS###EXEMPLE' }, { type: 'topup', amount: 5, asset: 'OMR', decimals: 3, operator: 'Omantel', number: '+968 9000 0002', name: 'RIYA' + '#'.repeat(32) + 'ARDI', proof: '840322602199231001', proofKind: 'tid' },
      { type: 'bill', amount: 21.735, asset: 'OMR', decimals: 3, operator: 'Awasr', number: '400000030384', proof: 'OMB00000012', proofKind: 'bill' }, { type: 'gift', amount: 10, asset: 'OMR', decimals: 3, operator: 'Likecard', card: 'iTunes 10' }];
    S.push(D, Object.assign({}, D, { fee: 1.5, feeAsset: 'OMR', total: 1252, name: 'A' + '#'.repeat(42) + 'Z', service: 'National Bank of Oman, Muscat Grand Mall Branch' }));
    for (const d of S) for (const lang of ['en', 'fr', 'ar']) {
      const r = read(await make(Object.assign({ ref: 'OMT00000009', status: 'confirmed', times: [NOW - 7200e3, NOW, NOW] }, d, { times: [NOW - 7200e3, NOW, NOW] }), { lang })), who = d.type + ' ' + lang;
      assert.doesNotMatch(r.text, /undefined|NaN|null|\?/, who); tidy(r, who); assert.equal(r.w, 390, who); assert.ok(r.h > 480 && r.h < 844, who + ' : ' + r.h + ' de haut');
      if (d.hash) assert.ok(r.lines.join('').includes(H.slice(0, 20)) && r.lines.some(l => l.endsWith(H.slice(-12))), 'empreinte entière');
      if (d.type === 'topup') assert.ok(r.text.includes('(TID)') || r.text.includes('TID')); if (d.asset !== 'OMR') assert.ok(!/baisa|rial/.test(r.text), d.type);
    }
  });
  await ok('chiffres plus petits que sur l’ancien reçu : le montant fait 19 points au plus (33 avant), les faits 11 ; un très grand montant rétrécit au lieu de déborder', async () => {
    const r = read(await make(D)), big = r.put.find(p => p.t === '1,250.500'); assert.ok(big.size <= 19 && big.size >= 16, 'montant : ' + big.size); assert.ok(r.put.filter(p => p !== big).every(p => p.size <= 12), 'le reste : ' + Math.max(...r.put.filter(p => p !== big).map(p => p.size)));
    const g = read(await make({ type: 'send', status: 'confirmed', amount: 123456789012.345, asset: 'USDT', decimals: 3, ref: 'OMT00000012', times: [NOW, NOW, NOW], account: 'YOR-ABC123', recipient: { name: 'ESS###EXEMPLE', id: 'YOR-XYZ789' } }, { lang: 'fr' })); tidy(g, 'grand montant'); assert.ok(g.put.find(p => p.t === '123,456,789,012.345').size < 18);
  });
  await ok('page arabe : le miroir des deux autres (départ à droite, arrivée à gauche), la marque ne bouge pas', async () => {
    const e = read(await make(D)), a = read(await make(D, { lang: 'ar' })), at = (r, t) => r.put.find(p => p.t === t), mid = p => p.x + p.w / 2;
    assert.ok(mid(at(e, '+968 7000 0001')) < 195 && mid(at(e, '+968 9000 0002')) > 195, 'anglais'); assert.ok(mid(at(a, '+968 7000 0001')) > 195 && mid(at(a, '+968 9000 0002')) < 195, 'arabe');
    assert.ok(mid(at(a, '1,250.500')) > 195 && mid(at(e, '1,250.500')) < 195); assert.equal(at(a, flip('إيصال معاملة')).size, 12); assert.ok(a.h === e.h);
  });
  await ok('le motif : le même pour une référence, un autre pour une autre, et il va d’un bout à l’autre', async () => {
    const one = read(await make(D)), two = read(await make(D, { lang: 'fr' })), other = read(await make(Object.assign({}, D, { ref: 'OMT00000003' })));
    assert.ok(one.way.length > 20000); assert.equal(one.way, two.way); assert.notEqual(one.way, other.way); assert.equal((one.way.match(/ m /g) || []).length, 40);
    const ends = [...one.way.matchAll(/RG ([\d.]+) ([\d.]+) m/g)].map(m => m[1] + ' ' + m[2]); assert.equal(new Set(ends).size, 1, 'toutes les lignes partent du même point');
  });
  await ok('un nom dans une autre écriture (bengali) est dessiné, jamais remplacé par des points d’interrogation', async () => {
    const b = await make({ type: 'send', amount: 5, asset: 'USDT', decimals: 2, ref: 'OMT00000010', times: [NOW, NOW, NOW], recipient: { name: 'মোহাম্মদ রহমান', id: 'FRD-XYZ789' } }), r = read(b);
    assert.ok(/\/P1 Do/.test(r.body)); assert.equal(r.refs.length, 5); assert.ok(r.s.includes('/Subtype/Image/Width 1/Height 1')); assert.doesNotMatch(r.text, /\?/);
  });
  await ok('rien ne sort de l’appareil : seuls le modèle et sa table sont lus, sur le même site', async () => {
    const out = asked.filter(u => !u.startsWith(url + '/') && !/^(data|blob|about):/.test(u)); assert.deepEqual(out, []); assert.deepEqual(errs, []);
    assert.equal(asked.filter(u => u.includes('/assets/receipt/amvora-recu.pdf')).length, 1, 'le modèle est lu une seule fois');
  });
  await ok('lecteur indépendant (pdftotext, s’il est installé) : le texte se copie dans le bon ordre', async () => {
    let t; const tmp = (process.env.TMPDIR || '/tmp') + '/recu-' + process.pid + '.pdf';
    try { execFileSync('pdftotext', ['-v'], { stdio: 'ignore' }); } catch { console.log('       (pdftotext absent : non fait)'); return; }
    fs.writeFileSync(tmp, await make(D)); try { t = execFileSync('pdftotext', ['-layout', tmp, '-']).toString(); } finally { fs.rmSync(tmp, { force: true }); }
    for (const w of ['إيصال معاملة', 'مرجع البنك', 'محمد أحمد', '199275195989578123', '1,250.500']) assert.ok(t.includes(w), w);
  });
  await page.close();
}

/* ouvrir le reçu d'une opération, comme depuis la liste */
const opener = page => async tx => { await page.evaluate(x => { Runtime.transactions = [x].concat((Runtime.transactions || []).filter(y => y.id !== x.id)); ReceiptView.forget(); }, tx); await page.evaluate(id => openTxReceipt(id).then(() => R.go('receipt', { force: true })), tx.id); await page.waitForFunction(r => { const h = document.querySelector('#rcx'); return h && h.dataset.ref === r && h.shadowRoot && h.shadowRoot.querySelector('.rc-btn.primary'); }, tx.reference, { timeout: 12000 }); await wait(1100); };
const saver = page => async () => { const d = page.waitForEvent('download', { timeout: 9000 }); await page.locator('#rcx .rc-btn.primary').click(); const f = await d; return { name: f.suggestedFilename(), buf: fs.readFileSync(await f.path()) }; };
const T = o => Object.assign({ status: 'SUCCESS', direction: 'OUT', currency: 'OMR', fee: 0, vat: 0, createdAt: NOW, total: o.amount }, o);
const TR = (id, tid) => T({ id, reference: 'OMT0000' + id.slice(-4), kind: 'FIAT_EXTERNAL', type: 'TRANSFER', flow: 'ADMIN_DIRECT', amount: 100, tid, recipientName: 'ESS###EXEMPLE', beneficiary: { name: 'ESS###EXEMPLE', phone: '96890000002', networkName: 'Bank Muscat' } });

async function application(){
  const { ctx, page, logs } = await openApp(browser, base, { lang: 'fr', admin: true });
  const open = opener(page), save = saver(page);
  const toastTxt = () => page.evaluate(() => { const t = document.querySelector('#rcx').shadowRoot.querySelector('.rc-toast'); return t && t.classList.contains('show') ? t.textContent : ''; });
  await ok('transfert avec la référence de la banque : « Télécharger » donne le PDF, avec les deux numéros et la référence', async () => {
    await open(TR('tx-p1001', '199275195989578')); const f = await save(); assert.equal(f.name, 'Amvora-OMT00001001.pdf');
    const r = read(f.buf); for (const w of ['OMT00001001', '100.000', '199275195989578', '+968 9000 0002', 'Référence de la banque', 'ESS###EXEMPLE', 'Bank Muscat']) assert.ok(r.text.includes(w), w);
    await wait(250); assert.match(await toastTxt(), /Reçu PDF enregistré/);
    assert.equal(await page.evaluate(() => { const h = document.querySelector('#rcx').shadowRoot; return h.textContent.includes('199275195989578'); }), false, 'le reçu à l’écran ne change pas');
  });
  await ok('« Partager » : le menu du téléphone reçoit le fichier PDF, pendant le toucher', async () => {
    await page.evaluate(() => { window.__sh = []; Object.defineProperty(navigator, 'canShare', { value: d => !!(d && d.files), configurable: true }); Object.defineProperty(navigator, 'share', { value: async d => { window.__sh.push({ n: d.files && d.files[0].name, t: d.files && d.files[0].type, s: d.files && d.files[0].size, a: navigator.userActivation.isActive, txt: d.text || '' }); }, configurable: true }); });
    await page.locator('#rcx .rc-actions .rc-btn:not(.primary)').click(); await wait(500);
    const s = await page.evaluate(() => window.__sh); assert.equal(s.length, 1); assert.equal(s[0].n, 'Amvora-OMT00001001.pdf'); assert.equal(s[0].t, 'application/pdf'); assert.ok(s[0].s > 100000); assert.equal(s[0].a, true, 'dans le toucher'); assert.equal(s[0].txt, '');
  });
  await ok('partage fermé par la personne : rien n’est téléchargé à sa place', async () => {
    let dl = 0; const on = () => { dl++; }; page.on('download', on); await page.evaluate(() => { Object.defineProperty(navigator, 'share', { value: () => Promise.reject(new DOMException('x', 'AbortError')), configurable: true }); });
    await page.locator('#rcx .rc-actions .rc-btn:not(.primary)').click(); await wait(700); page.off('download', on); assert.equal(dl, 0);
  });
  await ok('transfert sans référence de banque (ou avec un numéro bidon) : le PDF sort (20.1.1.108), sans jamais écrire une référence de banque inventée', async () => {
    for (const [id, tid] of [['tx-p1002', undefined], ['tx-p1003', '11111111'], ['tx-p1004', '1234']]) { await open(TR(id, tid)); const f = await save(); assert.equal(f.name, 'Amvora-OMT0000' + id.slice(-4) + '.pdf');
      const x = read(f.buf).text; assert.ok(x.includes('OMT0000' + id.slice(-4)) && !x.includes('Référence de la banque') && !(tid && x.includes(tid)), id); }
  });
  await ok('jamais de PDF pour un solde saisi à la main, une opération en cours ou refusée, un ancien transfert sans preuve', async () => {
    const got = await page.evaluate(NOW => { const b = { status: 'SUCCESS', direction: 'IN', currency: 'OMR', amount: 300, total: 300, fee: 0, createdAt: NOW, reference: 'OMA-1', id: 'q' }, no = x => { const r = Object.assign({}, b, x), d = rcPdfData(rcOperation(r, r), r); return d && !d.why ? r.kind + '/' + r.status : ''; };
      return [no({ kind: 'ADMIN_DEPOSIT' }), no({ kind: 'ADMIN_DEPOSIT', asset: 'USDT' }), no({ kind: 'SIGNUP_BONUS' }), no({ kind: 'CREDIT_GRANT' }), no({ kind: 'EARN_YIELD' }), no({ kind: 'INVEST_PAYOUT' }), no({ kind: 'FIAT_TRANSFER' }), no({ kind: 'VAULT_OUT' }), no({ kind: 'FIAT_EXTERNAL', direction: 'OUT', flow: 'OLD', beneficiary: { name: 'X', phone: '96890000002' } }),
        no({ kind: 'CRYPTO_TRANSFER', asset: 'USDT', status: 'PENDING' }), no({ kind: 'CRYPTO_TRANSFER', asset: 'USDT', status: 'REJECTED' }), no({ kind: 'BANK_WITHDRAWAL', direction: 'OUT' }), no({ kind: 'CRYPTO_WITHDRAWAL', direction: 'OUT', asset: 'USDT' }), no({ kind: 'FIAT_EXTERNAL', direction: 'OUT', flow: 'SERVICE', serviceKind: 'MOBILE_MONEY', serviceName: 'Wave', phone: '96890000002' })].filter(Boolean); }, NOW);
    assert.deepEqual(got, []);
  });
  await ok('un PDF pour : envoi et réception crypto, échange, retraits payés, crédit, facture, service avec référence', async () => {
    const got = await page.evaluate(NOW => { const b = { status: 'SUCCESS', direction: 'OUT', currency: 'OMR', amount: 30, total: 30, fee: 0, createdAt: NOW, reference: 'OMA-1', id: 'q' }, yes = x => { const r = Object.assign({}, b, x), d = rcPdfData(rcOperation(r, r), r); return d && !d.why ? [d.type, d.proofKind || '', d.proof || d.hash || ''].join(':') : 'NON ' + r.kind; };
      return [yes({ kind: 'CRYPTO_TRANSFER', asset: 'USDT', beneficiary: { name: 'A###B', yorId: 'YOR-1' } }), yes({ kind: 'CRYPTO_TRANSFER', asset: 'USDT', direction: 'IN' }), yes({ kind: 'CRYPTO_SWAP', asset: 'USDT', swap: { from_asset: 'USDT', from_amount: 30, to_asset: 'BTC', to_amount: 0.0003, price: 0.00001 } }), yes({ kind: 'BANK_WITHDRAWAL', bank: 'Bank Muscat', bank_ref: 'BM998120' }),
        yes({ kind: 'CRYPTO_WITHDRAWAL', asset: 'USDT', network: 'tron', tx_hash: 'abc123' }), yes({ kind: 'CREDIT_TOPUP', topup: { operatorName: 'Omantel', phone: '96890000002', tid: '88120045671' } }), yes({ kind: 'FIAT_EXTERNAL', flow: 'ADMIN_BILL', billReference: 'OMB-12', operator: 'AWASR' }), yes({ kind: 'FIAT_EXTERNAL', flow: 'SERVICE', serviceKind: 'MOBILE_MONEY', serviceName: 'Wave', phone: '96890000002', extRef: 'WV-1234' })]; }, NOW);
    assert.deepEqual(got, ['send::', 'credit::', 'swap::', 'withdraw_bank:bank:BM998120', 'withdraw_crypto::abc123', 'topup:tid:88120045671', 'bill:bill:OMB-12', 'transfer:provider:WV-1234']);
  });
  await ok('aucune erreur de page', async () => { assert.deepEqual(logs.filter(l => !/receipt|ERR_FAILED|Failed to load/.test(l)), []); });
  await ctx.close();
}

/* 20.1.1.106 — le lien de vérification donné par le serveur : dans le PDF, sur le reçu à l'écran et dans le site */
async function lien(){
  const CODE = 'a1b2c3d4e5f60718', URL1 = 'https://y.amvora.workers.dev/r/' + CODE, { ctx, page, logs } = await openApp(browser, base, { lang: 'fr', admin: true, fx: { rlink: CODE } });
  await ok('lien de vérification : le PDF et le QR à l’écran ouvrent la page publique, au toucher aussi', async () => {
    await page.evaluate(() => { window.__o = []; window.open = (...a) => { window.__o.push(a); return null; }; });
    await opener(page)(TR('tx-p1021', '199275195989578')); await page.waitForFunction(() => { const q = document.querySelector('#rcx').shadowRoot.querySelector('.rc-qr'); return q && q.getAttribute('role') === 'link'; }, null, { timeout: 6000 });
    const r = read((await saver(page)()).buf); assert.ok(r.page.includes('/URI(' + URL1 + ')'), 'adresse dans le PDF'); assert.ok(r.text.includes('Vérifier en ligne') && r.text.includes('Scannez ou touchez le code'));
    await page.locator('#rcx .rc-qr').click(); assert.deepEqual(await page.evaluate(() => window.__o), [[URL1, '_blank', 'noopener']]);
    assert.match(await page.evaluate(() => document.querySelector('#rcx').shadowRoot.querySelector('.rc-seal').textContent), /vérifier cette opération en ligne/);
  });
  await ok('lien refusé par le serveur : le reçu garde son ancien code, sans un mot de trop', async () => {
    await page.evaluate(() => { window.__FX.rlink = null; }); await page.evaluate(() => R.go('home')); await wait(500); await opener(page)(TR('tx-p1022', '199275195989579')); await wait(900);
    assert.equal(await page.evaluate(() => document.querySelector('#rcx').shadowRoot.querySelector('.rc-qr').getAttribute('role')), 'img'); const r = read((await saver(page)()).buf); assert.ok(r.page.includes('/URI(https://y.amvora.workers.dev/#/receipt/OMT00001022)')); assert.ok(!r.text.includes('Vérifier en ligne'));
    assert.deepEqual(logs.filter(l => !/receipt|ERR_FAILED|Failed to load/.test(l)), []);
  });
  await ctx.close();
  const w = await serveSite(), s = await openSite(browser, w.url, '/exchange/my/history/', { signedIn: true, lang: 'fr', w: 390, h: 844, touch: true, fx: { tx: ROWS, wd: WD, txAt: new Date(NOW).toISOString(), rlink: CODE }, receipts: { [CODE]: { confirmed: true, ref: 'OMT00002001', type: 'transfer', amount: 100, asset: 'OMR', fee: 0, at: NOW, done: NOW, from: ['Amvora'], to: ['ESS###EXEMPLE'], service: 'Bank Muscat', proof: '199275195989578', proof_kind: 'bank' } } });
  await ok('site : « Vérifier en ligne » ouvre la page publique du reçu, dans la même fenêtre', async () => {
    const p = s.page; p.setDefaultTimeout(9000); await p.waitForSelector('#hl tbody tr'); await p.locator('#hl tr[data-op="' + ROWS[0].id + '"]').click(); await p.locator('[role=dialog] [data-rc=check]').click();
    await p.waitForSelector('.rcv[data-st="ok"]'); assert.match(p.url(), new RegExp('/exchange/receipt/#' + CODE + '$')); assert.equal(await p.locator('[role=dialog]').count(), 0); assert.match(await p.innerText('.rcv'), /OMT00002001/); assert.deepEqual(s.errors, []);
  });
  await s.close(); w.srv.close();
}

async function secours(){
  const { ctx, page } = await openApp(browser, base, { lang: 'fr', admin: true });
  await ok('modèle introuvable : les deux boutons gardent l’image et le résumé', async () => {
    await page.route('**/assets/receipt/**', r => r.abort());
    await opener(page)(TR('tx-p1005', '199275195989578')); assert.equal((await saver(page)()).name, 'recu-OMT00001005.png');
    await page.evaluate(() => { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); window.__c = ''; navigator.clipboard.writeText = t => { window.__c = t; return Promise.resolve(); }; }); await wait(1900);
    await page.locator('#rcx .rc-actions .rc-btn:not(.primary)').click(); await wait(500); assert.match(await page.evaluate(() => window.__c), /OMT00001005/);
  });
  await ctx.close();
}

/* le site : les mêmes lignes du serveur, la même décision et le même texte que l'application */
const ROW = (n, kind, direction, asset, amount, meta, more) => Object.assign({ id: 'aaaaaaaa-0000-4000-8000-0000000000' + String(n).padStart(2, '0'), reference: 'OMT000020' + String(n).padStart(2, '0'), kind, direction, asset, amount, fee: 0, vat: 0, total: amount, status: 'CONFIRMED', network: null, note: null, counterparty_name: null, counterparty_yor_id: null, created_at: new Date(NOW - n * 90e3).toISOString(), meta: meta || {} }, more || {});
const ROWS = [ROW(1, 'FIAT_EXTERNAL', 'OUT', 'OMR', 100, { flow: 'ADMIN_DIRECT', tid: '199275195989578', recipientName: 'ESS###EXEMPLE', phone: '96890000002', bankName: 'Bank Muscat' }), ROW(2, 'FIAT_EXTERNAL', 'OUT', 'OMR', 100, { flow: 'ADMIN_DIRECT', channel: 'NUMBER', recipientName: 'ESS###EXEMPLE', phone: '96890000002', bankName: 'Bank Muscat' }),
  ROW(3, 'CRYPTO_TRANSFER', 'OUT', 'USDT', 10, { confirm: 'AUTO' }, { network: 'Amvora', counterparty_yor_id: 'YOR-ZZ1122', counterparty_name: 'Salim Al Harthy' }), ROW(4, 'CRYPTO_SEND', 'OUT', 'USDT', 30, { flow: 'CRYPTO_WITHDRAWAL', address: 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE', networkFee: 1, tx_hash: '5a1e9c7b3f0d2e8a4c6b1f9e7d3a5c2b8e0f4a6d1c3b5e7f9a2d4c6e8b0a1f3e' }, { network: 'tron', fee: 1 }),
  ROW(5, 'BANK_WITHDRAWAL', 'OUT', 'OMR', 200, { withdrawal: 'wd-1', bank: 'Bank Muscat', bank_ref: 'BM998120' }), ROW(6, 'CREDIT_TOPUP', 'OUT', 'OMR', 5, { topup: { operatorName: 'Omantel', phone: '96890000002', tid: '840322602199231001' } }), ROW(7, 'FIAT_EXTERNAL', 'OUT', 'OMR', 21.735, { flow: 'ADMIN_BILL', billReference: 'OMB00000012', operator: 'AWASR', accountRef: '400000030384' }),
  ROW(8, 'ADMIN_DEPOSIT', 'IN', 'OMR', 300), ROW(9, 'SIGNUP_BONUS', 'IN', 'OMR', 1), ROW(10, 'CRYPTO_TRANSFER', 'IN', 'USDT', 40, {}, { network: 'Amvora', counterparty_yor_id: 'YOR-ZZ1122', counterparty_name: 'Salim Al Harthy' }), ROW(11, 'CRYPTO_TRANSFER', 'OUT', 'USDT', 11, {}, { status: 'PENDING' }),
  ROW(12, 'CRYPTO_SWAP', 'OUT', 'USDT', 100, { from_asset: 'USDT', from_amount: 100, to_asset: 'BTC', to_amount: 0.00103, price: 0.0000103, swap: { from_asset: 'USDT', from_amount: 100, to_asset: 'BTC', to_amount: 0.00103, price: 0.0000103 } }), ROW(13, 'FIAT_EXTERNAL', 'OUT', 'OMR', 15, { flow: 'SERVICE', serviceKind: 'MOBILE_MONEY', serviceName: 'Wave', phone: '96890000002' }), ROW(14, 'ADMIN_DEPOSIT', 'IN', 'ETH', 0.02),
  ROW(15, 'FIAT_EXTERNAL', 'OUT', 'OMR', 50, { flow: 'ADMIN_DIRECT', channel: 'BANK', recipientName: 'ESS###EXEMPLE', accountMask: 'OM81 •••• 3456', bankName: 'Bank Muscat' })];
const WD = [{ id: 'wd-1', reference: 'WD-00000001', amount: 200, holder: 'ESSAI EXEMPLE', bank_code: 'BMUS', bank_name: 'Bank Muscat', account_number: '0123456789014821', iban: 'OM810180000001299123456', status: 'PAID', admin_note: null, paid_ref: 'BM998120', created_at: new Date(NOW - 9 * 3600e3).toISOString(), paid_at: new Date(NOW - 3 * 3600e3).toISOString() }];
const PDFS = [1, 2, 3, 4, 5, 6, 7, 10, 12, 15];                 /* les opérations qui ont un reçu PDF ; 2 et 15 : transferts de l'administrateur sans référence de banque (20.1.1.108 : ce qu'il enregistre est confirmé) */
async function site(){
  const w = await serveSite(), s = await openSite(browser, w.url, '/exchange/my/history/', { signedIn: true, lang: 'fr', w: 390, h: 844, touch: true, fx: { tx: ROWS, wd: WD, txAt: new Date(NOW).toISOString() } }), { page } = s; page.setDefaultTimeout(9000);
  await page.waitForSelector('#hl tbody tr'); const shot = n => process.env.SHOTS ? page.screenshot({ path: process.env.SHOTS + '/' + n + '.png' }) : null;
  const win = async n => { if (await page.locator('[role=dialog]').count()) await out(); await page.locator('#hl tr[data-op="' + ROWS[n - 1].id + '"]').click(); await page.waitForSelector('[role=dialog] .op'); await wait(120); }, out = async () => { await page.keyboard.press('Escape'); await page.waitForSelector('[role=dialog]', { state: 'detached' }); };
  const save = async () => { const d = page.waitForEvent('download'); await page.locator('[role=dialog] [data-rc=save]').click(); const f = await d; return { name: f.suggestedFilename(), r: read(fs.readFileSync(await f.path())) }; };
  await ok('site : un retrait bancaire payé n’apparaît qu’une fois, avec sa banque', async () => {
    assert.equal(await page.locator('#hl tbody tr').count(), ROWS.length); const t = (await page.locator('#hl tr[data-op="' + ROWS[4].id + '"]').innerText()).replace(/\s+/g, ' '); assert.match(t, /Retrait bancaire/); assert.equal((await page.innerText('#hl')).includes('WD-00000001'), false);
  });
  await ok('site : les boutons du PDF là où l’application en donne un, rien pour un solde saisi à la main ni une opération en cours', async () => {
    const got = []; for (let n = 1; n <= ROWS.length; n++){ await win(n); if (await page.locator('[role=dialog] [data-rc]').count() === 3) got.push(n); const why = await page.locator('[role=dialog] .rcn').allInnerTexts(); assert.deepEqual(why, [], 'opération ' + n); await out(); }
    assert.deepEqual(got, PDFS);
  });
  await ok('site : le PDF s’enregistre, avec la référence de la banque, le numéro du destinataire et l’heure de confirmation du serveur', async () => {
    await win(1); await wait(300); await shot('site-fr'); const f = await save(); assert.equal(f.name, 'Amvora-OMT00002001.pdf');
    for (const x of ['OMT00002001', '100.000', '199275195989578', '+968 9000 0002', 'Référence de la banque', 'Bank Muscat', '30/12/2026  14:03 (GMT+4)', 'Confirmé le', '30/12/2026  14:05 (GMT+4)']) assert.ok(f.r.text.includes(x), x);
    await page.waitForFunction(() => /Reçu PDF enregistré/.test(document.body.innerText)); await out();
  });
  await ok('site : « Partager » donne le fichier au menu du téléphone, pendant le toucher', async () => {
    await page.evaluate(() => { window.__sh = []; Object.defineProperty(navigator, 'canShare', { value: d => !!(d && d.files), configurable: true }); Object.defineProperty(navigator, 'share', { value: async d => { window.__sh.push([d.files[0].name, d.files[0].type, d.files[0].size > 1e5, navigator.userActivation.isActive]); }, configurable: true }); });
    await win(5); await wait(700); await page.locator('[role=dialog] [data-rc=share]').click(); await wait(500); assert.deepEqual(await page.evaluate(() => window.__sh), [['Amvora-OMT00002005.pdf', 'application/pdf', true, true]]); await out();
  });
  const site = {}; for (const n of [2, 3, 4, 5, 6, 7, 10, 12, 15]){ await win(n); await wait(200); site[n] = (await save()).r.text; await out(); }
  await ok('site : aucune erreur, aucun appel hors du site (politique de sécurité comprise)', async () => { assert.deepEqual(s.errors, []); });
  await s.close(); w.srv.close(); return site;
}
/* les mêmes lignes lues par l'application, écrites avec le même modèle */
async function pareil(){
  const { ctx, page } = await openApp(browser, base, { lang: 'fr' });
  const mine = await page.evaluate(async ([rows, NOW]) => {
    const rpc = sb.rpc.bind(sb); sb.rpc = (n, a) => n === 'my_transactions' ? Promise.resolve({ data: rows, error: null }) : rpc(n, a);
    const list = await UserDataEngine.readTransactions('x'); if (!window.AmvReceiptPdf) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/js/receipt-flow.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); }).then(() => new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/js/receipt-pdf.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); }));
    const o = {}; for (let i = 0; i < rows.length; i++){ const d = rcPdfData(rcOperation(list[i], list[i]), list[i]); if (!d) continue; if (d.why){ o[i + 1] = d.why; continue; } const u = await AmvReceiptPdf.build(d, { lang: 'fr', link: 'x', now: NOW }); let s = ''; for (let k = 0; k < u.length; k += 8192) s += String.fromCharCode.apply(null, u.subarray(k, k + 8192)); o[i + 1] = btoa(s); }
    return o;
  }, [ROWS, NOW]);
  await ctx.close(); return Object.fromEntries(Object.entries(mine).map(([n, v]) => [n, v.length < 9 ? v : read(Buffer.from(v, 'base64')).text]));
}

const [, , , , fromSite, fromApp] = await Promise.all([ecriture(), application(), secours(), lien(), site(), ONLY && !/site/.test(ONLY) ? {} : pareil()]);
await ok('l’application et le site décident pareil et écrivent la même chose (type, montant, preuve, numéro)', async () => {
  assert.deepEqual(Object.keys(fromApp).map(Number), PDFS); assert.ok(fromSite[2].includes('OMT00002002') && !fromSite[2].includes('Référence de la banque'), 'numéro : la référence Amvora, aucune référence de banque inventée');
  const facts = t => { const l = t.split('\n'), i = l.findIndex(x => /^Émis/.test(x)); return l.filter((_, k) => k !== i && k !== i + 1); };      /* sans la ligne « émis le », qui suit l'horloge */
  for (const n of Object.keys(fromSite)){ const a = facts(fromApp[n]), b = facts(fromSite[n]), plus = b.filter(l => !a.includes(l)); assert.deepEqual(a.filter(l => !b.includes(l)), [], 'opération ' + n); assert.deepEqual(plus, (n === '5' ? ['ESSAI EXEMPLE', 'OM81 •••• •••• 3456'] : []).concat(['Confirmé le', flip('تاريخ التأكيد'), '30/12/2026  14:05 (GMT+4)']), 'opération ' + n); }
});
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' échec(s)' : '\ntout passe'); process.exit(failed ? 1 : 0);
