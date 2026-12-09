/* 20.1.1.17 — écran d'ouverture selon la maquette « Amvora » du propriétaire (09/12/2026) : son logo, le proverbe « خيرُ البِرِّ عاجِلُه »,
   symbole en trois pièces qui s'assemblent, nom, proverbe — plus de chiffres ni de barre (20.1.1.27) ; plus aucune trace de DYT ; mouvement réduit : tout est immobile. */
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
  const r = await page.evaluate(() => { const sp = document.getElementById('splash'), img = sp.querySelector('.amv-sym'), gl = sp.querySelector('.amsp-tile');
    const digits = [...sp.querySelectorAll('.amsp-reel')].map(reel => { const rr = reel.getBoundingClientRect(); const b = [...reel.querySelectorAll('b')].find(x => { const q = x.getBoundingClientRect(); return Math.abs(q.top - rr.top) < 2; }); return b ? b.textContent : '?'; });
    return { logo: img && img.className, loaded: !!img, glyph: [...sp.querySelectorAll('.amv-sym > i')].map(i => (getComputedStyle(i).webkitMaskImage || getComputedStyle(i).maskImage).replace(/^.*\/(amvora-[a-z-]+)\.webp.*$/, '$1')).join(' '), tile: !!gl, name: (sp.querySelector('.amsp-name') || {}).textContent || '', quote: (sp.querySelector('.amsp-quote') || {}).textContent || '', digits: digits.join(''), text: sp.textContent, bar: !!sp.querySelector('.amsp-bar'), anim: getComputedStyle(sp.querySelector('.amv-sym-body')).animationName }; });
  await ok('symbole du logo, nom, proverbe ; ni chiffres ni barre', async () => {
    assert.match(r.logo, /amv-sym-play/); assert.equal(r.glyph, 'amvora-sym-body amvora-sym-wl amvora-sym-wr amvora-symbol'); assert.ok(!r.tile, 'la tuile arrondie est réservée à l’icône');   /* 20.1.1.27 : le symbole seul, en trois pièces */ assert.ok(r.loaded, 'logo not loaded'); assert.equal(r.name, 'AMVORA');
    assert.match(r.quote, /خيرُ البِرِّ عاجِلُه/); assert.equal(r.digits, '', 'les chiffres 0000 sont retirés'); assert.ok(!r.bar, 'la barre est retirée');
  });
  await ok('plus aucune trace de DYT', async () => { assert.ok(!/DYT/.test(r.text), r.text); });
  await ok(reduced ? 'mouvement réduit : aucune animation' : 'le symbole s’assemble', async () => { assert.equal(r.anim === 'none', reduced, r.anim); if (!reduced) assert.match(r.anim, /amvBody/); });
  await ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall passed'); process.exit(failed ? 1 : 0);
