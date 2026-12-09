/* 20.1.1.27 — police arabe (demande du propriétaire : « des polices arabes bien faites, bold, nettes ») : tout le texte arabe visible de
   cinq écrans est dessiné par Readex Pro (assets/fonts/readex-pro-arabic-var.woff2), en vraie graisse (fichier variable : jamais de gras simulé),
   en clair et en sombre ; les titres sont au moins en 600. Mesure par Chromium lui-même (CSS.getPlatformFontsForNode). */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = async (name, fn) => { try { await fn(); console.log('  ok  ', name); } catch (e) { failed++; console.log('  FAIL', name, '\n      ', e.message.split('\n').slice(0, 3).join(' | ')); } };
for (const theme of ['dark', 'light']) {
  const { ctx, page } = await openApp(browser, url, { lang: 'ar', theme });
  const cdp = await ctx.newCDPSession(page); await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
  console.log('\n[' + theme + ']');
  for (const scr of ['home', 'account', 'exchange', 'svc', 'markets']) {
    await page.evaluate(s => R.go(s), scr); await page.waitForTimeout(900);
    const n = await page.evaluate(() => { let k = 0; const w = document.createTreeWalker(document.querySelector('.screen.active') || document.body, NodeFilter.SHOW_TEXT); let t;
      while ((t = w.nextNode()) && k < 40) { const e = t.parentElement, b = e.getBoundingClientRect(); if (/[ء-ي]/.test(t.textContent) && b.width > 0 && b.bottom > 0 && b.top < innerHeight && !e.closest('[aria-hidden="true"],svg')) e.setAttribute('data-arf', k++); } return k; });
    const fams = {}, heads = [];
    const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
    for (let i = 0; i < n; i++) {
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-arf="' + i + '"]' }); if (!nodeId) continue;
      const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
      for (const f of fonts) if (!/^(Inter|Amvora AR)/.test(f.familyName)) fams[f.familyName] = (fams[f.familyName] || 0) + f.glyphCount;
    }
    heads.push(...await page.evaluate(() => [...document.querySelectorAll('.screen.active :is(h1,h2,.mq-h2)')].filter(e => /[ء-ي]/.test(e.textContent) && e.getBoundingClientRect().width > 0).map(e => +getComputedStyle(e).fontWeight)));
    await page.evaluate(() => document.querySelectorAll('[data-arf]').forEach(e => e.removeAttribute('data-arf')));
    await ok(scr + ' : texte arabe en Readex Pro, titres ≥ 600', async () => {
      assert.ok(n >= 3, 'trop peu de texte arabe mesuré (' + n + ')');
      const other = Object.keys(fams).filter(f => !/^Readex Pro/.test(f)); assert.deepEqual(other, [], 'autre police : ' + JSON.stringify(fams));
      assert.ok(heads.every(w => w >= 600), 'titre trop maigre : ' + heads);
    });
  }
  await ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall passed'); process.exit(failed ? 1 : 0);
