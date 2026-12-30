/* 20.1.1.109 — le lecteur de QR (demande du propriétaire, 30/12/2026). La caméra est un dessin : un vrai QR, décodé par la vraie bibliothèque dans un vrai navigateur. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(), browser = await launch(), wait = ms => new Promise(r => setTimeout(r, ms)); let failed = 0;
const fake = async (page, text, deny) => page.evaluate(async ([text, deny]) => {
  if (!window.qrcode) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/js/vendor/qrcode.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  window.__stops = 0;
  navigator.mediaDevices.getUserMedia = async () => {
    if (deny) throw new DOMException('no', 'NotAllowedError');
    const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(), c = document.createElement('canvas'), u = 6; c.width = c.height = (n + 8) * u; const x = c.getContext('2d');
    const draw = () => { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000'; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect((k + 4) * u, (r + 4) * u, u, u); };
    draw(); const t = setInterval(draw, 100), st = c.captureStream(10); st.getTracks().forEach(tr => { const stop = tr.stop.bind(tr); tr.stop = () => { window.__stops++; clearInterval(t); stop(); }; }); return st;
  };
}, [text, !!deny]);
const T = async (n, o, f) => { const { ctx, page, logs } = await openApp(browser, url, Object.assign({ settle: 700, lang: 'fr', width: 390, height: 844, touch: true }, o)); try { await f(page); assert.deepEqual(logs, [], 'journal'); console.log('  ok  ', n); } catch (e) { failed++; console.log('  FAIL', n, '\n      ', e.message.slice(0, 300)); } await ctx.close(); };
const open = async page => { await page.click('.screen.active [data-scan=""]'); await page.waitForSelector('.qs', { timeout: 5000 }); };
const route = page => page.evaluate(() => R.current());

await Promise.all([
  T('accueil : le QR d’un reçu ouvre ce reçu, et la caméra s’arrête', {}, async page => {
    const ref = await page.evaluate(() => Runtime.transactions[0].reference); await fake(page, 'https://y.amvora.workers.dev/#/receipt/' + ref); await page.click('.screen.active [data-scan=""]');
    await page.waitForSelector('#receipt.active', { timeout: 15000 }); assert.equal(await page.locator('.qs').count(), 0); assert.ok(await page.evaluate(() => window.__stops) >= 1, 'caméra arrêtée');
  }),
  T('un site étranger n’est jamais ouvert : le texte est montré, à copier', {}, async page => {
    await fake(page, 'https://exemple.invalid/#/receipt/OMT00000001'); await open(page); await page.waitForSelector('.qs-out', { timeout: 15000 });
    assert.ok((await page.innerText('.qs-out')).includes('exemple.invalid')); assert.equal(await route(page), 'home'); assert.equal(await page.locator('.qs [data-qs=copy]').count(), 1);
    await page.click('.qs [data-qs=close]'); assert.equal(await page.locator('.qs').count(), 0);
  }),
  T('retrait crypto : le QR d’une adresse remplit le champ, sans rien envoyer', {}, async page => {
    await page.evaluate(() => R.go('withdraw-crypto')); await page.waitForSelector('#withdraw-crypto.active #wc-addr', { timeout: 8000 });
    await fake(page, 'tron:TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE?amount=5'); await page.click('.screen.active [data-scan="wc-addr"]');
    await page.waitForFunction(() => document.querySelector('#wc-addr').value === 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE', null, { timeout: 15000 }); assert.equal(await route(page), 'withdraw-crypto'); assert.equal(await page.locator('.qs').count(), 0);
  }),
  T('caméra refusée : c’est dit, et on referme', { lang: 'ar' }, async page => {
    await fake(page, 'x', true); await open(page); await page.waitForFunction(() => /الكاميرا/.test((document.querySelector('.qs') || {}).innerText || '')); await page.click('.qs [data-qs=close]'); assert.equal(await page.locator('.qs').count(), 0);
  }),
  T('administrateur : même bouton à l’accueil, sans débordement à 320 px', { admin: true, width: 320, height: 640 }, async page => {
    assert.equal(await page.locator('.screen.active [data-scan=""]').count(), 1);
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('.screen.active [data-scan=""], .screen.active .ah-ib')].every(b => { const r = b.getBoundingClientRect(); return r.right <= innerWidth && r.left >= 0 && r.width >= 36; })));
  })
]);
await browser.close(); srv.close(); console.log(failed ? failed + ' échec(s)' : 'tout passe'); process.exit(failed ? 1 : 0);
