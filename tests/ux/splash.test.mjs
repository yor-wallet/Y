/* 20.1.1.17 — écran d'ouverture selon la maquette « Amvora » du propriétaire (09/12/2026) : son logo, le proverbe « خيرُ البِرِّ عاجِلُه »,
   quatre chiffres qui roulent puis s'arrêtent sur 0 0 0 0 (affichage seulement) ; plus aucune trace de DYT ; mouvement réduit : tout est immobile. */
import assert from 'node:assert/strict';
import { serve, launch } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
for (const reduced of [false, true]){
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: reduced ? 'reduce' : 'no-preference' }); const page = await ctx.newPage();
  await page.addInitScript(() => { window.__FP_SPLASH_MIN = 60000; localStorage.setItem('yor_onboarded', '1'); });
  await page.goto(url + '/index.html'); await page.waitForTimeout(2900);
  console.log('\n[' + (reduced ? 'mouvement réduit' : 'animé') + ']');
  const r = await page.evaluate(() => { const sp = document.getElementById('splash'), img = sp.querySelector('.amsp-tile'), gl = sp.querySelector('.amsp-glyph');
    const digits = [...sp.querySelectorAll('.amsp-reel')].map(reel => { const rr = reel.getBoundingClientRect(); const b = [...reel.querySelectorAll('b')].find(x => { const q = x.getBoundingClientRect(); return Math.abs(q.top - rr.top) < 2; }); return b ? b.textContent : '?'; });
    return { logo: img && img.getAttribute('src'), loaded: !!(img && img.naturalWidth > 0 && gl && gl.naturalWidth > 0), glyph: gl && gl.getAttribute('src'), name: (sp.querySelector('.amsp-name') || {}).textContent || '', quote: (sp.querySelector('.amsp-quote') || {}).textContent || '', digits: digits.join(''), text: sp.textContent, anim: getComputedStyle(sp.querySelector('.amsp-strip')).animationName }; });
  await ok('logo du propriétaire, proverbe, quatre chiffres à 0', async () => {
    assert.equal(r.logo, 'assets/brand/amvora-app-tile.webp'); assert.equal(r.glyph, 'assets/brand/amvora-glyph.webp');   /* 20.1.1.25 : icône officielle du propriétaire */ assert.ok(r.loaded, 'logo not loaded'); assert.equal(r.name, 'AMVORA');
    assert.match(r.quote, /خيرُ البِرِّ عاجِلُه/); assert.equal(r.digits, '0000');
  });
  await ok('plus aucune trace de DYT', async () => { assert.ok(!/DYT/.test(r.text), r.text); });
  await ok(reduced ? 'mouvement réduit : aucune animation' : 'les chiffres roulent', async () => { assert.equal(r.anim === 'none', reduced, r.anim); });
  await ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall passed'); process.exit(failed ? 1 : 0);
