/* 20.1.1.15 — « enlève le rendu 3D pour du 2D, c'est mieux » (propriétaire, 07/12/2026) : le relief de 20.1.1.14 est retiré.
   Surfaces et boutons ronds à plat (aucune ombre, un filet fin), aucune inclinaison au toucher, en clair comme en sombre.
   20.1.1.18 — la règle reste (« enlève le 3D, 2D propre », 09/12/2026) avec l'identité « Amvora 26 » : une surface est dessinée par un FILET
   (bordure de 1 px, ou séparateur d'une ligne de liste) ou par un APLAT teinté (dégradé en DIAGONALE : un dégradé de haut en bas fait un effet bombé) ;
   jamais par une ombre, un reflet intérieur ou un halo. Seuls restent permis les anneaux sans flou (contour de focus, pastille d'état). */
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
      assert.equal(r.sh, 'none', sel + ' still has a 3D shadow: ' + r.sh);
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
      const rows = await page.evaluate(id => {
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
              if ((inset && !hairline) || blur > 0) why += 'box-shadow ' + part + ' ';
            }
          }
          if (c.textShadow !== 'none') why += 'text-shadow ' + c.textShadow.slice(0, 40) + ' ';
          if (/drop-shadow/.test(c.filter)) why += 'filter ' + c.filter.slice(0, 50) + ' ';
          if (why){ const k = e.tagName.toLowerCase() + '.' + (typeof e.className === 'string' ? e.className.split(' ').slice(0, 3).join('.') : '') + ' ' + why; if (!seen.has(k)){ seen.add(k); out.push(k.slice(0, 180)); } }
        }
        return out;
      }, scr);
      rows.forEach(r => bad.push(scr + ' : ' + r));
    }
    assert.equal(bad.length, 0, bad.slice(0, 4).join(' | '));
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
