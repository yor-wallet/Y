/* 15.2.0 — small phones (320 / 360 px; 360 is the most common Android width): nothing is cut, nothing is squeezed.
   Measured before the fixes: names cut to 4 letters, « Terminée » broken letter by letter, the status of an operation « in progress » / « failed » clipped out of sight
   (it was appended to the one-line sub text), the profile card breaking names and phone numbers, the second small card of the account hub leaving the screen,
   and the four quick actions of an administrator wider than the screen. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const go = async (page, id) => { await page.evaluate(i => R.go(i, { force: true }), id); await page.waitForTimeout(800); };

for (const [lang, w] of [['fr', 360], ['ar', 360], ['fr', 320]]) {
  console.log('\n[petit téléphone ' + w + ' px, ' + lang + ']');
  const { ctx, page, logs } = await openApp(browser, url, { start: 'crypto', lang, theme: 'dark', scheme: 'dark', width: w, height: 700, touch: true, admin: true });
  await ok('Accueil : les actions (dont Crédit et Transfert, pour l’administrateur) tiennent entre les bords', async () => {
    /* 20.1.1.36 (OMPay) : accueil principal = Recharger · Envoyer · Recevoir ; zone crypto = Dépôt · Retrait · Envoyer · Échanger */
    await go(page, 'home');
    const m = await page.evaluate(() => [...document.querySelectorAll('#home .ah-hello > button')].map(b => { const x = b.getBoundingClientRect(); return [Math.round(x.left), Math.round(x.right)]; }));   /* 20.1.1.41 : accueil de l'administrateur = deux tuiles Factures · Crédit */
    assert.equal(m.length, 5, 'compte, lecteur de QR, bouton en coin, cloche et langue : ' + m.length);
    assert.ok(m.every(([a, b]) => a >= 0 && b <= w), 'actions hors écran : ' + JSON.stringify(m));
    await go(page, 'crypto');
    const r = await page.evaluate(() => [...document.querySelectorAll('#crypto .mq-actions > [role="button"]')].map(b => { const x = b.getBoundingClientRect(); return [Math.round(x.left), Math.round(x.right)]; }));
    assert.equal(r.length, 4, 'quatre actions dans la zone crypto : ' + r.length);
    assert.ok(r.every(([a, b]) => a >= 0 && b <= w), 'actions hors écran : ' + JSON.stringify(r));
  });
  await ok('Historique : le nom a de la place, le statut « Terminée » tient sur une ligne, « en cours » / « échouée » sont visibles', async () => {
    await go(page, 'history');
    const r = await page.evaluate(() => [...document.querySelectorAll('#history .tx-row')].map(row => {
      const q = s => row.querySelector(s), box = row.getBoundingClientRect(), t = q('.item-title').getBoundingClientRect(), ok = q('.tx-okl'), st = q('.tx-stl .st');
      const sr = st ? st.getBoundingClientRect() : null;
      return { cls: row.className, nameW: Math.round(t.width), okH: ok ? Math.round(ok.getBoundingClientRect().height) : null, okLH: ok ? parseFloat(getComputedStyle(ok).lineHeight) : null,
        stVisible: sr ? (sr.width > 20 && sr.left >= box.left && sr.right <= box.right && sr.right <= innerWidth) : null };
    }));
    assert.ok(r.length >= 5, 'des lignes : ' + r.length);
    for (const x of r) {
      assert.ok(x.nameW >= (w === 320 ? 66 : 100), 'nom trop étroit (' + x.nameW + ' px)');
      if (x.okH != null) assert.ok(x.okH <= x.okLH * 1.2, '« Terminée » sur plusieurs lignes (' + x.okH + ' px)');
    }
    const flagged = r.filter(x => /st-(pending|failed)/.test(x.cls));
    assert.ok(flagged.length >= 2, 'lignes en cours / échouées : ' + flagged.length);
    assert.ok(flagged.every(x => x.stVisible === true), 'statut caché : ' + JSON.stringify(flagged));
  });
  await ok('Compte (18.1.0, 06_reglages-profil) : carte profil lisible (sans numéro de téléphone), groupes dans l’écran, pas de défilement horizontal', async () => {
    await go(page, 'account');
    const r = await page.evaluate(() => {
      const q = s => document.querySelector(s), b = s => q(s).getBoundingClientRect();
      return { name: Math.round(b('#account .k-name').width), phone: /\+?\d[\d\s]{7,}/.test(q('#account .k-me').innerText.replace(/(DYT|Amvora) ID[^\n]*/, '')),
        groups: [...document.querySelectorAll('#account .kg')].map(c => { const x = c.getBoundingClientRect(); return [Math.round(x.left), Math.round(x.right)]; }),
        over: document.querySelector('#account').scrollWidth - document.querySelector('#account').clientWidth };
    });
    assert.ok(r.name >= (w === 320 ? 95 : 120), 'nom du profil trop étroit : ' + r.name);
    assert.equal(r.phone, false, 'le numéro de téléphone n’est pas affiché');
    assert.ok(r.groups.length >= 4, 'groupes : ' + r.groups.length);
    assert.ok(r.groups.every(([a, c]) => a >= 0 && c <= w), 'groupes hors écran : ' + JSON.stringify(r.groups));
    assert.ok(r.over <= 1, 'défilement horizontal : ' + r.over);
  });
  await ok('aucune erreur de page', async () => { assert.deepEqual(logs, []); });
  await ctx.close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASSED');
process.exit(failed ? 1 : 0);
