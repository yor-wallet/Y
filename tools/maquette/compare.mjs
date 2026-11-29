// Board vs app, element by element. usage: node compare.mjs <screen 1-6> <lang> [outdir]
import { serve, launch, openApp } from '../../tests/ux/harness.mjs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
import fs from 'node:fs';
const BOARD = path.join(HERE, 'board', 'index.html');
const N = Number(process.argv[2] || 2), lang = process.argv[3] || 'ar', out = process.argv[4] || path.join(os.tmpdir(), 'dyt-maquette-out');
fs.mkdirSync(out, { recursive: true });
const FONTS = fs.readFileSync(path.join(ROOT, 'css/dyt-fonts.css'), 'utf8').replace(/url\('\/assets/g, "url('file://" + ROOT + "/assets");
// elements compared, in order, per screen (board class → app class mq-<class>, same index)
const KEYS = {
  1: ['.body > .row', '.logo', '.mini-lang', '.cta2', '.cta2 .btn', '.eyebrow', '.eyebrow .dot', '.eyebrow span', '.h1', '.lead', '.mascot', '.mascot .art', '.float', '.float span', '.float .ok', '.stats3', '.stats3 div', '.stats3 strong', '.stats3 span'],
  2: ['.topnav', '.topnav .iconbtn', '.topnav .logo', '.h2', '.lead', '.label', '.field', '.check', '.check .box', '.link', '.btn-primary', '.divider', '.secure', '.field svg'],
  3: ['.topnav', '.topnav .iconbtn', '.topnav .small', '.steps', '.steps i', '.h2', '.lead', '.label', '.field', '.strength', '.strength i', '.small', '.check', '.check .box', '.btn-primary', '.secure'],
  4: ['.body > .row', '.iconbtn', '.small', '.card', '.balance .amt', '.chip', '.actions', '.actions div', '.actions span.ic', '.sec-h', '.sec-h h3', '.link', '.asset', '.coin', '.asset .n b', '.asset .v b', '.asset .v span', '.tabbar', '.tabbar div'],
  5: ['.topnav', '.topnav .iconbtn', '.topnav b', '.card', '.swapbox .top', '.swapbox .mid', '.big', '.token', '.token .coin', '.swapmid span', '.timer', '.ring', '.quote', '.quote div', '.btn-primary'],
  6: ['.topnav', '.topnav .iconbtn', '.topnav b', '.receipt', '.receipt .head', '.okbig', '.chip', '.receipt .amt', '.receipt .small', '.tear', '.rows', '.rows div', '.cta2', '.cta2 .btn'],
};
const PROPS = ['fontSize', 'fontWeight', 'lineHeight', 'fontFamily', 'color', 'backgroundColor', 'borderTopWidth', 'borderTopColor', 'borderRadius', 'letterSpacing', 'fontVariantNumeric', 'fontFeatureSettings', 'textTransform', 'textAlign', 'opacity', 'boxShadow', 'fontKerning', 'fontVariantLigatures', 'fontStretch', 'wordSpacing', 'textRendering', 'fontSynthesisWeight', 'fontOpticalSizing', 'whiteSpace', 'direction'];
function measure(root, keys, map, props){
  const R0 = root.getBoundingClientRect();
  const res = {};
  for (const k of keys){
    const sel = map(k); const els = [...root.querySelectorAll(sel)].filter(e => e.getClientRects().length);
    res[k] = els.slice(0, 6).map(e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e);
      const o = { x: +(r.x - R0.x).toFixed(1), y: +(r.y - R0.y).toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) };
      for (const p of props) o[p] = p === 'fontFamily' ? c[p].split(',')[0].replace(/["']/g, '').trim() : c[p];
      return o; });
  }
  return res;
}
const b = await launch();
// ---- board
const mc = await b.newContext({ viewport: { width: 1500, height: 2400 }, deviceScaleFactor: 1 });
const mp = await mc.newPage();
await mp.route(/^https?:/, r => r.abort());
await mp.goto('file://' + BOARD + '?lang=' + lang);
await mp.addStyleTag({ content: FONTS });
await mp.evaluate(l => { const b2 = document.querySelector('.switch button[data-l="' + l + '"]') || [...document.querySelectorAll('.switch button')].find(x => (x.getAttribute('data-lang') || x.dataset.l || x.textContent).toLowerCase().includes(l === 'ar' ? 'عرب' : l === 'fr' ? 'fran' : 'engl')); if (b2) b2.click(); }, lang);
await mp.evaluate(() => document.fonts.ready); await mp.waitForTimeout(600);
const phone = mp.locator('.phone').nth(N - 1);
const pb = await phone.boundingBox();
const bodyTop = pb.y + 44;
await mp.screenshot({ path: out + '/board-' + N + '-' + lang + '.png', clip: { x: pb.x, y: bodyTop, width: 360, height: 690 } });
const board = await phone.evaluate((ph, a) => { const [keys, props, fn] = a; const m = new Function('return ' + fn)(); const root = ph.querySelector('.body');
  const R0 = { x: ph.getBoundingClientRect().x, y: ph.getBoundingClientRect().y + 44 };
  const fix = {}; for (const k of keys){ fix[k] = [...ph.querySelectorAll(k)].filter(e => e.getClientRects().length).slice(0, 6).map(e => { const q = e.getBoundingClientRect(), c = getComputedStyle(e);
    const o = { x: +(q.x - R0.x).toFixed(1), y: +(q.y - R0.y).toFixed(1), w: +q.width.toFixed(1), h: +q.height.toFixed(1) };
    for (const p of props) o[p] = p === 'fontFamily' ? c[p].split(',')[0].replace(/["']/g, '').trim() : c[p]; return o; }); }
  return fix; }, [KEYS[N], PROPS, measure.toString()]);
await mc.close();
// ---- app
const { srv, url } = await serve();
const screen = { 1: 'mq-site', 2: 'login', 3: 'signup', 4: 'home', 5: 'exchange', 6: 'receipt' }[N];
let ctx, page, logs;
if (N === 1){ ctx = await b.newContext({ viewport: { width: 360, height: 690 }, deviceScaleFactor: 1, serviceWorkers: 'block' }); page = await ctx.newPage(); await page.route(/binance/, r => r.abort());
  await page.goto(url + 'welcome/index.html?intro=0&lang=' + lang); await page.waitForTimeout(1500); }
else ({ ctx, page, logs } = await openApp(b, url, { theme: 'dark', lang, signedOut: N <= 3, settle: 700, width: 360, height: 690 }));
if (N === 4) await page.evaluate(() => { Runtime.hideBalance = false; });
if (N === 6) await page.evaluate(() => { const tx = { id: 'tx-board', reference: 'DYT-24A7-91C3', kind: 'CRYPTO_SWAP', type: 'CRYPTO_SWAP', direction: 'OUT', status: 'SUCCESS', asset: 'USDT', currency: 'OMR', amount: 250, fee: 0, vat: 0, total: 250,
  createdAt: Date.UTC(2026, 10, 28, 10, 30), swap: { from_asset: 'USDT', from_amount: 250, to_asset: 'BTC', to_amount: 0.004194, price: 1 / 59598.22 } };
  Runtime.transactions.unshift(tx); Runtime.receipts.push({ id: 'rc-board', transactionId: tx.id, status: tx.status, direction: tx.direction, kind: tx.kind, amount: 250, currency: 'OMR', fee: 0, total: 250, reference: tx.reference, createdAt: tx.createdAt, asset: 'USDT' }); });
if (N > 1){ await page.evaluate(s => R.go(s, { force: true }), screen); await page.waitForTimeout(1400); }
if (N === 3) { await page.fill('#su-pass', 'Abcdefgh1!'); await page.evaluate(() => { document.getElementById('su-terms').checked = true; }); }
if (N === 2) { await page.check('#au-remember').catch(() => {}); }
await page.evaluate(n => { const f = n === 2 ? document.getElementById('au-email') : n === 3 ? document.getElementById('su-pass') : null; if (f) f.focus({ preventScroll: true }); }, N); await page.waitForTimeout(300);
await page.evaluate(() => { document.querySelectorAll('*').forEach(e => { if (e.scrollTop) e.scrollTop = 0; }); window.scrollTo(0, 0); }); await page.waitForTimeout(150);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: out + '/app-' + N + '-' + lang + '.png' });
const app = await page.evaluate(a => { const [keys, props, fn, scr] = a; const m = new Function('return ' + fn)();
  const root = document.querySelector('#' + scr + ' .mq'); if (!root) return null;
  const map = k => k.replace(/\.([a-zA-Z][\w-]*)/g, (x, c) => ['up', 'down', 'on', 'focus', 'empty', 'ltr', 'flip'].includes(c) ? x : '.mq-' + c);
  const fix = {}; for (const k of keys){ fix[k] = [...document.querySelectorAll('#' + scr + ' .mq ' + map(k).replace(/^\.mq-body > /, '.mq-body > ') + ', #bottom-nav' + (k.startsWith('.tabbar') ? '' : ':not(*)'))]; }
  const out2 = {};
  for (const k of keys){
    let els;
    if (k === '.tabbar') els = [document.querySelector('#bottom-nav')];
    else if (k === '.tabbar div') els = [...document.querySelectorAll('#bottom-nav .nav-item')];
    else els = [...document.querySelectorAll('#' + scr + ' .mq ' + map(k))];
    els = els.filter(e => e && e.getClientRects().length).slice(0, 6);
    out2[k] = els.map(e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); const o = { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) };
      for (const p of props) o[p] = p === 'fontFamily' ? c[p].split(',')[0].replace(/["']/g, '').trim() : c[p]; return o; });
  }
  return out2; }, [KEYS[N], PROPS, measure.toString(), screen]);
await ctx.close(); srv.close(); await b.close();
if (!app){ console.log('app: no .mq root on', screen); process.exit(0); }
let bad = 0;
for (const k of KEYS[N]){
  const A = board[k] || [], B = app[k] || [];
  if (A.length !== B.length) { console.log(`${k}: count board ${A.length} app ${B.length}`); }
  for (let i = 0; i < Math.min(A.length, B.length); i++){
    const a = A[i], c = B[i], d = [];
    for (const p of ['x', 'y', 'w', 'h']) if (Math.abs(a[p] - c[p]) > 0.6) d.push(`${p} ${a[p]}→${c[p]}`);
    for (const p of PROPS) if (String(a[p]) !== String(c[p])) d.push(`${p} ${a[p]}→${c[p]}`);
    if (d.length){ bad++; console.log(`${k}[${i}] ` + d.join(' | ')); }
  }
}
console.log(bad ? bad + ' différence(s)' : 'IDENTIQUE (positions, tailles, styles)');
if (logs && logs.length) console.log('logs', logs.slice(0, 3));
