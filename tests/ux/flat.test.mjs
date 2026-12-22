/* 20.1.1.15 — « enlève le rendu 3D pour du 2D, c'est mieux » (propriétaire, 07/12/2026) : le relief de 20.1.1.14 est retiré.
   Surfaces et boutons ronds à plat (aucune ombre, un filet fin), aucune inclinaison au toucher, en clair comme en sombre.
   20.1.1.18 — la règle reste (« enlève le 3D, 2D propre », 09/12/2026) avec l'identité « Amvora 26 » : une surface est dessinée par un FILET
   (bordure de 1 px, ou séparateur d'une ligne de liste) ou par un APLAT teinté (dégradé en DIAGONALE : un dégradé de haut en bas fait un effet bombé) ;
   jamais par une ombre, un reflet intérieur ou un halo. Seuls restent permis les anneaux sans flou (contour de focus, pastille d'état).
   20.1.1.71 — « graphic designer et léger 3D, disons 20 % » (22/12/2026) : une ombre portée DOUCE est permise (opacité ≤ 0,22, flou ≤ 28 px,
   décalage ≤ 12 px) et elle est exigée sur les cartes d'accueil et la barre du bas. Toujours ni biseau, ni reflet, ni halo, ni ombre de texte, ni inclinaison. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';
const { srv, url } = await serve(); const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join(' | ')); });
const wait = ms => new Promise(r => setTimeout(r, ms));
/* kind : 'line' = filet fin obligatoire ; 'fill' = aplat (dégradé en diagonale ou couleur pleine) */
const SURFACES = [
  ['crypto', '#crypto .mq-balance', 'fill'], ['crypto', '#crypto .mq-asset', 'line'], ['crypto', '#crypto .am-circ', 'line'], ['crypto', '#crypto .am-bell', 'line'],
  ['home', '#bottom-nav .nav-dock', 'line'], ['home', '#home .om-card', 'line'], ['home', '#home .om-hero', 'fill'],   /* 20.1.1.36 : onglet actif sans pastille (OMPay) ; carte crypto à filet, bandeau indigo en aplat */
  ['markets', '#markets .omx-card', 'line'], ['markets', '#markets .mk-tile', 'line'],
  ['account', '#account .kg', 'line'], ['exchange', '#sw-go', 'fill'],
];
const RAISED = ['#bottom-nav .nav-dock', '#home .om-card', '#crypto .mq-balance'];
/* true : ombre portée douce (le seul relief permis) */
const soft = v => v.split(/,(?![^(]*\))/).every(part => {
  const inset = /inset/.test(part), col = (part.match(/rgba?\([^)]*\)|color\([^)]*\)/) || [''])[0];
  const al = col.startsWith('rgba') ? +col.split(',')[3].replace(')', '') : /\/\s*([\d.]+)\)/.test(col) ? +RegExp.$1 : 1;
  const n = (part.replace(col, '').match(/-?[\d.]+px/g) || []).map(parseFloat);
  /* 20.1.1.75 : la tranche pleine sous un bouton (x = 0, sans flou, 4 px au plus) fait partie de l'échelle de relief */
  if (!inset && !(n[2] || 0) && !(n[0] || 0) && (n[1] || 0) >= 0 && n[1] <= 4) return true;
  return !inset && al <= 0.22 && Math.abs(n[0] || 0) <= 2 && Math.abs(n[1] || 0) <= 12 && (n[2] || 0) <= 28;
});
const SWEEP = ['home', 'crypto', 'transfers', 'markets', 'exchange', 'wallet', 'account', 'spot', 'networks', 'history', 'notifications'];
for (const theme of ['light', 'dark']){
  const { page } = await openApp(browser, url, { start: 'crypto', theme, lang: 'en' });
  console.log('\n[' + theme + ']');
  await ok('2D : aucune ombre ni biseau sur les surfaces, les boutons et la barre d’onglets ; un filet fin ou un aplat en diagonale à la place', async () => {
    for (const [scr, sel, kind] of SURFACES){
      await page.evaluate(i => R.go(i, { force: true }), scr); await wait(600);
      const r = await page.evaluate(s => {
        const e = document.querySelector(s); if (!e) return null; const c = getComputedStyle(e);
        const sides = ['Top', 'Right', 'Bottom', 'Left'].map(k => ({ w: parseFloat(c['border' + k + 'Width']), st: c['border' + k + 'Style'] }));
        const ow = parseFloat(c.outlineWidth);
        return { sh: c.boxShadow, ts: c.textShadow, bi: c.backgroundImage, bg: c.backgroundColor,
          hair: sides.some(x => x.st !== 'none' && x.w > 0 && x.w <= 1) || (c.outlineStyle !== 'none' && ow > 0 && ow <= 1) };
      }, sel);
      assert.ok(r, sel + ' missing');
      if (RAISED.includes(sel)) assert.ok(r.sh !== 'none' && soft(r.sh), sel + ' : relief léger attendu, lu ' + r.sh);
      else assert.ok(r.sh === 'none' || soft(r.sh), sel + ' a une ombre lourde : ' + r.sh);
      assert.equal(r.ts, 'none', sel + ' still has a text shadow: ' + r.ts);
      if (kind === 'line') assert.ok(r.hair, sel + ' has no hairline border');
      else {
        const painted = /gradient/.test(r.bi) || !/rgba\(0, 0, 0, 0\)|transparent/.test(r.bg);
        assert.ok(painted, sel + ' is not a flat fill');
        assert.ok(!/linear-gradient\((180deg|to bottom)/.test(r.bi), sel + ' uses a top-to-bottom gradient (bulging look): ' + r.bi.slice(0, 80));
      }
    }
  });
  /* balayage : aucun élément visible des écrans n'a d'ombre portée, de reflet intérieur, de halo ni d'ombre de texte */
  await ok('2D : aucun élément visible de ' + SWEEP.length + ' écrans n’a d’ombre portée, de reflet intérieur ni de halo', async () => {
    const bad = [];
    for (const scr of SWEEP){
      await page.evaluate(i => R.go(i, { force: true }), scr); await wait(650);
      const rows = await page.evaluate(([id, softSrc]) => {
        const soft = eval(softSrc);
        const out = [], seen = new Set();
        const roots = [document.getElementById(id), document.getElementById('bottom-nav'), ...document.querySelectorAll('.topbar,.ios-cbar')].filter(Boolean);
        for (const root of roots) for (const e of [root, ...root.querySelectorAll('*')]){
          const c = getComputedStyle(e); if (c.display === 'none' || c.visibility === 'hidden') continue;
          let why = '';
          if (c.boxShadow !== 'none'){
            for (const part of c.boxShadow.split(/,(?![^(]*\))/).map(x => x.trim())){
              const inset = /inset/.test(part), n = (part.replace(/rgba?\([^)]*\)/g, '').match(/-?[\d.]+px/g) || []).map(parseFloat), blur = n[2] || 0;
              /* permis : anneau sans flou (focus, pastille) et filet intérieur d'au plus 1 px (séparateur de barre) */
              const hairline = inset && blur === 0 && n[0] === 0 && Math.abs(n[1]) <= 1 && !(n[3] || 0);
              if ((inset && !hairline) || (blur > 0 && !soft(part))) why += 'box-shadow ' + part + ' ';
            }
          }
          if (c.textShadow !== 'none') why += 'text-shadow ' + c.textShadow.slice(0, 40) + ' ';
          if (/drop-shadow/.test(c.filter)) why += 'filter ' + c.filter.slice(0, 50) + ' ';
          if (why){ const k = e.tagName.toLowerCase() + '.' + (typeof e.className === 'string' ? e.className.split(' ').slice(0, 3).join('.') : '') + ' ' + why; if (!seen.has(k)){ seen.add(k); out.push(k.slice(0, 180)); } }
        }
        return out;
      }, [scr, '(' + soft.toString() + ')']);
      rows.forEach(r => bad.push(scr + ' : ' + r));
    }
    assert.equal(bad.length, 0, bad.slice(0, 4).join(' | '));
  });
  await ok('relief précis : rien ne tombe sur la ligne suivante, aucune ombre coupée, tuiles et invitation comme les autres cartes', async () => {
    await page.evaluate(() => R.go('crypto', { force: true })); await wait(700);
    const c = await page.evaluate(() => { const row = document.querySelector('#crypto .mq-asset'), cs = e => getComputedStyle(e).boxShadow;
      return { row: cs(row), list: cs(row.parentElement), acts: [...document.querySelectorAll('#crypto .am-actions > *')].map(cs), lc: row.parentElement.className }; });
    assert.equal(c.row, 'none', 'ligne : ' + c.row); assert.notEqual(c.list, 'none', 'la liste porte le relief (' + c.lc + ')');
    assert.ok(c.acts.length === 4 && c.acts.every(x => x !== 'none' && soft(x)), 'tuiles : ' + c.acts.join(' / '));
    await page.evaluate(() => R.go('home', { force: true })); await wait(900);
    const h = await page.evaluate(() => { const s = document.querySelector('#home .om-news'), r = s.getBoundingClientRect(), k = s.children[0].getBoundingClientRect(), i = document.querySelector('#loc-invite');
      return { bas: r.bottom - k.bottom, inv: i && getComputedStyle(i).backgroundColor, card: getComputedStyle(document.querySelector('#home .om-card')).backgroundColor }; });
    assert.ok(h.bas >= 14, 'ombre coupée : ' + h.bas + ' px sous la carte');
    if (h.inv) assert.equal(h.inv, h.card, 'fond de l’invitation');
  });
  await ok('2D : rien ne s’incline au toucher', async () => {
    await page.evaluate(() => R.go('crypto', { force: true })); await wait(700);
    const b = await page.locator('#crypto .mq-asset').first().boundingBox();
    await page.mouse.move(b.x + 6, b.y + 6); await page.mouse.down(); await wait(400);
    const m = await page.evaluate(() => { const t = getComputedStyle(document.querySelector('#crypto .mq-asset')).transform; return t === 'none' ? null : new DOMMatrix(t).is2D; });
    await page.mouse.up();
    assert.ok(m === null || m === true, 'a 3D transform is applied');
  });
  await page.context().close();
}
await browser.close(); srv.close();
console.log(failed ? '\n' + failed + ' FAILED' : '\nall passed'); process.exit(failed ? 1 : 0);
