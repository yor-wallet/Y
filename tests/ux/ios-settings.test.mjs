/* 15.3.0 — « comme les Réglages de l'iPhone » (css/ios.css, js/ui/ios.js): the font, the settings rows, the switch, the buttons, the large title
   and its compact bar — measured on the rendered page, in English and Arabic. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const go = async (page, id) => { await page.evaluate(i => R.go(i, { force: true }), id); await page.waitForTimeout(800); };

for (const lang of ['en', 'ar']) {
  console.log('\n[iOS — ' + lang + ']');
  const { ctx, page, logs } = await openApp(browser, url, { lang, theme: 'dark', scheme: 'dark', width: 390, height: 844, touch: true, admin: true });
  await ok('police : celle de l’iPhone d’abord (SF), Inter / IBM Plex Sans Arabic sinon ; chiffres tabulaires', async () => {
    const r = await page.evaluate(() => ({ f: getComputedStyle(document.body).fontFamily, n: getComputedStyle(document.body).fontVariantNumeric, cls: document.documentElement.className }));
    assert.match(r.f, /^("Amvora AR Digits", )?("Amvora Arabic", )?-apple-system\b/);   /* 20.1.1.27 : en arabe, Readex Pro (arabe seulement) passe devant */   /* 20.1.1.8 : en arabe, la police des chiffres arabes passe devant (elle ne dessine que 0-9) */      /* 20.1.1.7 : police du système Apple d'abord (SF Pro / SF Arabic) */
    assert.match(r.f, lang === 'ar' ? /"SF Arabic", "IBM Plex Sans Arabic"/ : /"SF Pro Text".*Inter/);
    assert.match(r.n, /tabular-nums/);
    assert.match(r.cls, /\bf-inter\b/, 'off Apple devices the Inter tracking is used');
  });
  await ok('réglages (17.6.0, kit ; 20.1.1.18 : carrés d’icône aux coins de 12 px) : lignes de 52 px au moins, texte 17 px, carrés d’icône de 30 px, trait de séparation à 60 px', async () => {
    await go(page, 'settings');
    const r = await page.evaluate((lang) => {
      const rows = [...document.querySelectorAll('#settings .kg .kr')].filter(x => x.offsetHeight), row = rows[0], second = rows[1], sqr = row.querySelector('.kr-i'), cs = getComputedStyle(row.querySelector('.kr-t')), sep = getComputedStyle(second, '::before');
      return { h: Math.round(row.getBoundingClientRect().height), fs: cs.fontSize, ls: cs.letterSpacing, w: Math.round(sqr.getBoundingClientRect().width), rad: getComputedStyle(sqr).borderRadius, sepStart: lang === 'ar' ? sep.right : sep.left };
    }, lang);
    assert.ok(r.h >= 52, 'hauteur ' + r.h); assert.equal(r.fs, '17px');
    if (lang === 'ar') assert.ok(r.ls === 'normal' || r.ls === '0px', 'pas d’approche en arabe : ' + r.ls);
    assert.equal(r.w, 30); assert.equal(r.rad, '12px');   /* 20.1.1.18 : tuiles tonales aux coins de 12 px (7 px avant) */ assert.equal(r.sepStart, '60px');   /* 18.1.0: 06_reglages-profil — séparateur à 60 px */
  });
  await ok('interrupteur iOS : 51 x 31, bouton de 27 px, piste cobalt quand il est actif, bouton à droite (à gauche en arabe)', async () => {
    await page.click('#settings [data-k="notifs"]'); await page.waitForTimeout(700);     /* 18.1.1 : les interrupteurs sont dans la feuille « Notifications » (maquette 06) */
    const r = await page.evaluate(() => {
      const row = document.querySelector('#ov-root .settings-row[role="switch"][aria-checked="true"]'), sw = row.querySelector('.switch');
      const b = sw.getBoundingClientRect(), k = getComputedStyle(sw, '::after');
      return { w: Math.round(b.width), h: Math.round(b.height), kw: k.width, bg: getComputedStyle(sw).backgroundColor, tf: k.transform };
    });
    assert.equal(r.w, 51); assert.equal(r.h, 31); assert.equal(r.kw, '27px');
    assert.equal(r.bg, 'rgb(63, 91, 255)');   /* 20.1.1.40 : #3F5BFF, fin du dégradé violet-bleu de la nouvelle interface : contraste du bouton blanc */
    assert.match(r.tf, lang === 'ar' ? /matrix\(1, 0, 0, 1, -20, 0\)/ : /matrix\(1, 0, 0, 1, 20, 0\)/);
    await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  });
  await ok('grand titre : 34 px gras, aligné au début ; au défilement une barre compacte montre le titre et un bouton retour nommé', async () => {
    const r0 = await page.evaluate(() => { const h = document.querySelector('#settings .w-title h1'), cs = getComputedStyle(h); return { fs: cs.fontSize, fw: cs.fontWeight, ta: cs.textAlign }; });
    assert.equal(r0.fs, '34px'); assert.equal(r0.fw, '800');   /* 20.1.1.18 : titres plus affirmés (700 avant) */ assert.ok(['start', 'left', 'right'].includes(r0.ta), 'alignement ' + r0.ta);
    await page.evaluate(() => { document.querySelector('#settings').scrollTop = 300; }); await page.waitForTimeout(700);
    const r = await page.evaluate(() => { const b = document.querySelector('#settings > .ios-cbar'); return { cls: document.querySelector('#settings').className, op: getComputedStyle(b.querySelector('.ios-cbar-in')).opacity, t: b.querySelector('.ios-cbar-t').textContent, back: (b.querySelector('.ios-cbar-back') || {}).getAttribute && b.querySelector('.ios-cbar-back').getAttribute('aria-label') }; });
    assert.match(r.cls, /ios-collapsed/); assert.equal(r.op, '1');
    assert.equal(r.t, await page.evaluate(() => document.querySelector('#settings .w-title h1').textContent.trim()));
    assert.ok(r.back && r.back.length > 1, 'nom du bouton retour : ' + r.back);
  });
  await ok('boutons (19.1.0 ; 20.1.1.18 : pastille cobalt) : 48 px, coins ronds, texte 15 px gras, aplat cobalt en diagonale', async () => {
    await go(page, 'exchange');
    const r = await page.evaluate(() => { const b = document.querySelector('#exchange #sw-go'); const cs = getComputedStyle(b), rc = b.getBoundingClientRect(); return { h: Math.round(rc.height), r: cs.borderRadius, fw: cs.fontWeight, fs: cs.fontSize, bg: cs.backgroundColor, img: cs.backgroundImage }; });
    assert.equal(r.h, 48, 'hauteur ' + r.h); assert.equal(r.r, '999px'); assert.equal(r.fw, '700'); assert.equal(r.fs, '15px');   /* 20.1.1.18 : boutons en pastille (14 px avant) */
    assert.match(r.img, /linear-gradient\(135deg/); assert.equal(r.bg, 'rgba(0, 0, 0, 0)');
  });
  await ok('aucune erreur de page', async () => { assert.deepEqual(logs, []); });
  await ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASSED');
process.exit(failed ? 1 : 0);
