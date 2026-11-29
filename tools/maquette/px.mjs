// Full-screen pixel comparison: board phone (below its 44px status bar, 360×716 incl. the 26px home-indicator zone) vs the app/site in a
// 360×716 viewport with a 26px bottom safe area (CDP). usage: node px.mjs <1-6> <lang>
import { serve, launch, openApp } from '../../tests/ux/harness.mjs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const BOARD = path.join(HERE, 'board', 'index.html');
const N = Number(process.argv[2] || 2), lang = process.argv[3] || 'ar', out = process.argv[4] || path.join(os.tmpdir(), 'dyt-maquette-out');
fs.mkdirSync(out, { recursive: true });
const FONTS = fs.readFileSync(path.join(ROOT, 'css/dyt-fonts.css'), 'utf8').replace(/url\('\/assets/g, "url('file://" + ROOT + "/assets");
const b = await launch();
// ---- board
const mc = await b.newContext({ viewport: { width: 1500, height: 2400 }, deviceScaleFactor: 1 });
const mp = await mc.newPage();
await mp.route(/^https?:/, r => r.abort());
await mp.goto('file://' + BOARD + '?lang=' + lang);
await mp.addStyleTag({ content: FONTS + '.home-ind::after,.specimen{visibility:hidden!important}' });
await mp.evaluate(l => { const bs = [...document.querySelectorAll('.switch button')]; const b2 = bs.find(x => (x.dataset.l || x.dataset.lang || '') === l) || bs.find(x => x.textContent.trim().toLowerCase().startsWith(l === 'ar' ? 'ع' : l)); if (b2) b2.click(); }, lang);
await mp.evaluate(() => document.fonts.ready); await mp.waitForTimeout(700);
await mp.evaluate(n => { const ph = document.querySelectorAll('.phone')[n]; ph.style.cssText += ';position:fixed!important;left:20px!important;top:20px!important;margin:0!important;z-index:9999!important;transform:none!important'; }, N - 1);
await mp.waitForTimeout(200);
const pb = await mp.locator('.phone').nth(N - 1).boundingBox();
await mp.screenshot({ path: out + '/pxb-' + N + '-' + lang + '.png', clip: { x: pb.x, y: pb.y + 44, width: 360, height: 716 } });
await mc.close();
// ---- app / site
const { srv, url } = await serve();
let ctx, page;
if (N === 1){
  ctx = await b.newContext({ viewport: { width: 360, height: 716 }, deviceScaleFactor: 1, serviceWorkers: 'block', locale: lang === 'ar' ? 'ar-OM' : lang === 'fr' ? 'fr-FR' : 'en-GB' });
  page = await ctx.newPage(); await page.route(/binance\.vision|binance\.com/, r => r.abort());
  const c = await ctx.newCDPSession(page); await c.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 26, left: 0, right: 0 } });
  await page.goto(url + 'welcome/index.html?intro=0&lang=' + lang); await page.waitForTimeout(1500);
} else {
  ({ ctx, page } = await openApp(b, url, { theme: 'dark', lang, signedOut: N <= 3, settle: 700, width: 360, height: 716 }));
  const c = await ctx.newCDPSession(page); await c.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 26, left: 0, right: 0 } });
  if (N === 4) await page.evaluate(() => { Runtime.hideBalance = false; });
  if (N === 6) await page.evaluate(() => { const tx = { id: 'tx-board', reference: 'DYT-24A7-91C3', kind: 'CRYPTO_SWAP', type: 'CRYPTO_SWAP', direction: 'OUT', status: 'SUCCESS', asset: 'USDT', currency: 'OMR', amount: 250, fee: 0, vat: 0, total: 250,
    createdAt: Date.UTC(2026, 10, 28, 10, 30), swap: { from_asset: 'USDT', from_amount: 250, to_asset: 'BTC', to_amount: 0.004194, price: 1 / 59598.22 } };
    Runtime.transactions.unshift(tx); Runtime.receipts.push({ id: 'rc-board', transactionId: tx.id, status: tx.status, direction: tx.direction, kind: tx.kind, amount: 250, currency: 'OMR', fee: 0, total: 250, reference: tx.reference, createdAt: tx.createdAt, asset: 'USDT' }); });
  const scr = { 2: 'login', 3: 'signup', 4: 'home', 5: 'exchange', 6: 'receipt' }[N];
  await page.evaluate(s => R.go(s, { force: true }), scr); await page.waitForTimeout(1400);
  if (N === 4) await page.evaluate(l => { /* the board's sample values, to compare the layout with the same text (the coins keep their official logos) */
    const nm = document.querySelector('#home .mq-body > .mq-row b'); if (nm) nm.textContent = l === 'ar' ? 'سجاد' : 'Sajad';
    const V = [['$2,384.10', '−0.54%', 'down'], ['$1,158.58', '−0.76%', 'down'], ['$810.00', '0.00%', ''], ['$208.00', '+0.41%', 'up']];
    [...document.querySelectorAll('#home .mq-asset')].slice(0, 4).forEach((r, i) => { const b2 = r.querySelector('.mq-v b'), sp = r.querySelector('.mq-v span'); if (b2) b2.textContent = V[i][0];
      if (sp){ sp.textContent = V[i][1]; sp.className = 'mq-num' + (V[i][2] ? ' ' + V[i][2] : ''); sp.style.cssText = V[i][2] ? '' : 'color:var(--muted)!important'; } }); }, lang);
  if (N === 5) await page.evaluate(() => { const a = document.getElementById('sw-amt'); if (a){ a.value = '250.00'; a.dispatchEvent(new Event('input', { bubbles: true })); } });
  if (N === 3) { await page.fill('#su-first', lang === 'ar' ? 'سجاد' : 'Sajad'); await page.fill('#su-last', lang === 'ar' ? 'العجمي' : 'Ajmi').catch(() => {}); await page.fill('#su-email', 'sajad@exemple.com').catch(() => {}); await page.fill('#su-pass', 'Abcdefghij12'); await page.evaluate(() => { document.getElementById('su-terms').checked = true; }); }
  if (N === 2) { await page.check('#au-remember').catch(() => {}); await page.fill('#au-email', 'sajad@exemple.com'); await page.fill('#au-pass', 'Abcdefgh12'); }
  await page.evaluate(n => { const f = n === 2 ? document.getElementById('au-email') : n === 3 ? document.getElementById('su-pass') : null; if (f) f.focus({ preventScroll: true }); }, N); await page.waitForTimeout(300);
  await page.evaluate(() => { document.querySelectorAll('*').forEach(e => { if (e.scrollTop) e.scrollTop = 0; }); window.scrollTo(0, 0); }); await page.waitForTimeout(150);
}
await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(300);
await page.screenshot({ path: out + '/pxa-' + N + '-' + lang + '.png', animations: 'disabled' });
await ctx.close(); srv.close(); await b.close();
console.log(execFileSync('python3', ['-I', path.join(HERE, 'pxdiff.py'), out + '/pxb-' + N + '-' + lang + '.png', out + '/pxa-' + N + '-' + lang + '.png', out + '/pxd-' + N + '-' + lang + '.png']).toString());
