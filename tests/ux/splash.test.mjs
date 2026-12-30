/* 20.1.1.36 — écran d'ouverture neuf : indigo plein écran, symbole blanc, nom AMVORA lettre par lettre, aucun texte d'accompagnement ;
   mouvement réduit : tout est immobile. */
import assert from 'node:assert/strict';
import { serve, launch } from './harness.mjs';
import { context } from './device.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
for (const reduced of [false, true]){
  const ctx = await context(browser, { viewport: { width: 390, height: 844 }, reducedMotion: reduced ? 'reduce' : 'no-preference' }); const page = await ctx.newPage();
  await page.addInitScript(() => { window.__FP_SPLASH_MIN = 60000; localStorage.setItem('yor_onboarded', '1'); });
  await page.goto(url + '/index.html'); await page.waitForTimeout(2900);
  console.log('\n[' + (reduced ? 'mouvement réduit' : 'animé') + ']');
  const r = await page.evaluate(() => { const sp = document.getElementById('splash'), sym = sp.querySelector('.amv-sym'), cs = getComputedStyle(sp);
    const piece = sp.querySelector('.amv-sym-body'), pcs = piece ? getComputedStyle(piece) : null, nm = sp.querySelector('.amsp-name');
    return { loaded: !!sym, cls: sym && sym.className, glyph: [...sp.querySelectorAll('.amv-sym > i')].map(i => (getComputedStyle(i).webkitMaskImage || getComputedStyle(i).maskImage).replace(/^.*\/(amvora-[a-z-]+)\.webp.*$/, '$1')).join(' '),
      tile: !!sp.querySelector('.amsp-tile'), name: nm ? nm.textContent : '', letters: nm ? nm.querySelectorAll('b').length : 0, quote: !!sp.querySelector('.amsp-quote'), text: sp.textContent,
      bg: cs.backgroundColor, ink: pcs ? pcs.backgroundColor + '|' + pcs.backgroundImage : '', anim: getComputedStyle(sp.querySelector('.amsp-sym')).animationName,
      letterAnim: nm && nm.querySelector('b') ? getComputedStyle(nm.querySelector('b')).animationName : '' }; });
  /* 20.1.1.36 — nouvelle ouverture (demande du propriétaire du 16/12/2026 : « change-moi totalement l'animation à l'ouverture » ; « tout commentaire
     dans les pages d'ouverture est supprimé ») : plein écran indigo OMPay, symbole blanc qui se lève, nom lettre par lettre ; plus de proverbe */
  await ok('fond indigo, symbole blanc en trois pièces, nom AMVORA lettre par lettre', async () => {
    assert.ok(r.loaded, 'symbole absent'); assert.equal(r.glyph, 'amvora-sym-body amvora-sym-wl amvora-sym-wr amvora-symbol'); assert.ok(!r.tile, 'la tuile arrondie est réservée à l’icône');
    assert.equal(r.bg, 'rgb(3, 10, 31)'); assert.match(r.ink, /linear-gradient\(.*rgb\(47, 108, 246\)/);   /* 20.1.1.40 : fond bleu nuit, symbole en dégradé violet → bleu (maquette du 18/12/2026) */ assert.equal(r.name, 'AMVORA'); assert.equal(r.letters, 6);
  });
  await ok('aucun texte d’accompagnement (proverbe retiré), plus aucune trace de DYT', async () => { assert.ok(!r.quote, 'proverbe encore là'); assert.equal(r.text.trim(), 'AMVORA'); assert.ok(!/DYT/.test(r.text)); });
  await ok(reduced ? 'mouvement réduit : aucune animation' : 'le symbole se lève, les lettres arrivent', async () => {
    if (reduced) { assert.equal(r.anim, 'none'); assert.equal(r.letterAnim, 'none'); }
    else { assert.match(r.anim, /amspRise/); assert.match(r.letterAnim, /amspLetter/); }
  });
  await ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall passed'); process.exit(failed ? 1 : 0);
