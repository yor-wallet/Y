/* Parité avec la maquette « Telco Wallet · Liquid Glass » (brand/liquid-glass-kit/, le zip du propriétaire, conservé intact).
   Demande du propriétaire (06/12) : « il ne ressemble pas à la maquette, il y a une grande différence » — « je ne veux pas une miette de différence ».
   La maquette est chargée telle quelle dans Chromium (avec la même police que l'application : Satoshi tient la place de General Sans, que
   la politique de sécurité interdit de servir) ; l'accueil de l'application est ouvert en matière « Liquid Glass ». Pour chaque RÔLE de la
   maquette (titre, carte du total, barres, contrôle segmenté, titre de section, carte, plaque de logo, tuile, bouton, liste, barre d'onglets…)
   on compare les styles CALCULÉS de l'élément de la maquette à ceux de l'élément correspondant de l'application : tailles, graisses,
   espacements, rayons, fonds, ombres, flou. Ce que l'application dit (les mots, les valeurs) vient du serveur ; seule la forme est comparée.
   Ce que chaque rôle protège : une valeur qui dérive (un rayon de 24 px au lieu de 26, un titre à 30 px au lieu de 32, une carte sans verre,
   un bouton de 48 px au lieu de 50) fait échouer SA ligne, nommée. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';

const { srv, url } = await serve();
const browser = await launch();
let failed = 0;
const ok = (name, fn) => fn().then(() => console.log('  ok  ', name), e => { failed++; console.log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 6).join('\n       ')); });

/* ---- la maquette, telle que livrée, avec la police de l'application ---- */
const KIT = url + 'brand/liquid-glass-kit/index.html';
const maqCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, bypassCSP: true, serviceWorkers: 'block' });
await maqCtx.route(u => !u.href.startsWith(url), r => r.abort());                       /* aucune police ni image d'ailleurs */
const maq = await maqCtx.newPage();
await maq.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => {
  const st = document.createElement('style');
  st.textContent = "@font-face{font-family:'General Sans';font-weight:400 600;src:url('/assets/fonts/satoshi-500.woff2') format('woff2')}@font-face{font-family:'General Sans';font-weight:700 900;src:url('/assets/fonts/satoshi-700.woff2') format('woff2')}";
  document.head.appendChild(st);
}); });
await maq.goto(KIT, { waitUntil: 'load' });
await maq.waitForSelector('#ops .op');
await maq.evaluate(() => document.fonts.ready);
await maq.waitForTimeout(1500);                                                          /* les cartes ont fini de monter (animation rise) */

/* ---- l'application, ouverte sur l'accueil, matière « Liquid Glass » ---- */
const app = await openApp(browser, url, { theme: 'dark', lang: 'fr', mat: 'glass', skin: 'amvora', settle: 2200 });
const page = app.page;
await page.evaluate(() => document.fonts.ready);

/* `pin` : la couleur de marque vient des données (la marque de chaque actif, la hausse ou la baisse du jour) ; ce qu'on compare ici est le MÉLANGE
   qu'on en fait (35 % de la marque pour la pastille, 92 % / 85 % pour le bouton…). On pose donc la même marque sur les deux éléments avant de lire. */
const read = (pg, sel, props, pin) => pg.evaluate(([sel, props, pin]) => {
  const el = document.querySelector(sel); if (!el) return null;
  if (pin) el.style.setProperty('--brand', '#ed1c24');
  const cs = getComputedStyle(el), r = el.getBoundingClientRect(), o = { _w: Math.round(r.width * 100) / 100, _h: Math.round(r.height * 100) / 100, _x: Math.round(r.left * 100) / 100, _b: Math.round((innerHeight - r.bottom) * 100) / 100 };
  const ownText = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());           /* `text-align` ne se voit que sur du texte à soi (une icône seule est centrée par flex) */
  for (const p of props) o[p] = p === 'text-align' && !ownText ? '(sans texte)' : cs.getPropertyValue(p).trim();
  return o;
}, [sel, props, pin]);

const TEXT = ['font-size', 'font-weight', 'letter-spacing', 'line-height', 'color', 'text-transform', 'font-variant-numeric'];
const BOX = ['border-top-left-radius', 'border-bottom-right-radius', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left'];
const GLASS = ['background-image', 'box-shadow', 'backdrop-filter'];
const FLAT = ['background-color', 'box-shadow'];

/* rôle → [sélecteur de la maquette, sélecteur de l'application, propriétés comparées, dimensions comparées (_w, _h)] ; null = pas de comparaison de taille */
const PAIRS = [
  /* en-tête */
  ['en-tête : petit mot au-dessus du titre', '.eyebrow', '#home .gl-eyebrow', TEXT],
  ['en-tête : titre', 'h1', '#home .gl-title', TEXT],
  ['en-tête : bouton rond (cloche)', '.orb', '#home .gl-orb[data-action="notifications"]', [...BOX, ...GLASS], ['_w', '_h']],
  ['en-tête : pastille rouge de la cloche', '.orb .dot', '#home .gl-dot', ['background-color', 'border-top-left-radius'], ['_w', '_h']],
  /* carte du total */
  ['total : carte', '.hero', '#home .gl-hero', [...BOX, ...GLASS], ['_x', '_w']],
  ['total : libellé', '.hero .label', '#home .gl-label', TEXT],
  ['total : pastille (nombre de lignes)', '.chip-sm', '#home .gl-chip', [...TEXT, ...BOX, 'background-color', 'box-shadow']],
  ['total : montant', '.big', '#home .gl-big', [...TEXT, 'margin-top', 'margin-bottom']],
  ['total : monnaie du montant', '.big .cur', '#home .gl-cur', TEXT],
  ['total : barres de répartition', '.bars', '#home .gl-bars', ['display', 'gap', 'border-top-left-radius', 'overflow'], ['_h']],
  ['total : une barre', '.bars i', '#home .gl-bars i', ['display', 'border-top-left-radius', 'transition-duration'], ['_h']],
  /* contrôle segmenté */
  ['filtre : plaque', '.seg', '#home .gl-seg', [...BOX, ...GLASS, 'display', 'margin-top', 'margin-bottom'], ['_x', '_w', '_h']],
  ['filtre : un onglet', '.seg button', '#home .gl-seg button', [...TEXT.slice(0, 3), 'border-top-left-radius'], ['_h']],
  ['filtre : l’onglet choisi', '.seg button.on', '#home .gl-seg button.on', ['color']],
  ['filtre : la pastille qui glisse', '.seg-pill', '#home .gl-seg-pill', ['background-color', 'box-shadow', 'border-top-left-radius', 'transition-duration', 'top', 'bottom'], ['_h']],
  /* titres de section */
  ['section : titre', '.sec', '#home .gl-sec', [...TEXT, 'margin-top', 'margin-bottom', 'margin-left']],
  /* cartes (maquette : un opérateur ; application : un actif) */
  ['carte : plaque', '.op', '#home .gl-op', [...BOX, ...GLASS, 'display', 'row-gap'], ['_x', '_w']],
  ['carte : plaque du logo', '.op .logo', '#home .gl-op .gl-logo', ['background-color', 'border-top-left-radius', 'box-shadow', 'padding-top'], ['_h']],
  ['carte : nom', '.op-name', '#home .gl-op-name', TEXT],
  ['carte : ligne du dessous', '.op-num', '#home .gl-op-num', TEXT],
  ['carte : pastille (forfait / variation)', '.op-plan', '#home .gl-op-plan', [...TEXT, ...BOX, 'background-color', 'box-shadow'], null, true],
  ['carte : rangée de tuiles', '.op-stats', '#home .gl-op-stats', ['display', 'column-gap', 'grid-template-columns']],
  ['carte : tuile', '.stat', '#home .gl-stat', [...BOX, ...FLAT]],
  ['carte : valeur de la tuile', '.stat b', '#home .gl-stat b', TEXT],
  ['carte : légende de la tuile', '.stat small', '#home .gl-stat small', TEXT],
  ['carte : rangée de boutons', '.op-actions', '#home .gl-op-actions', ['display', 'column-gap', 'grid-template-columns']],
  ['carte : bouton plein', '.act.primary', '#home .gl-act.primary', [...TEXT.slice(0, 3), 'border-top-left-radius', 'background-image', 'box-shadow', 'column-gap'], ['_h'], true],
  ['carte : bouton clair', '.act.ghost', '#home .gl-act.ghost', [...TEXT.slice(0, 3), 'border-top-left-radius', 'background-color', 'box-shadow'], ['_h']],
  /* liste d'activité */
  ['activité : plaque', '.list', '#home .gl-list', [...BOX, ...GLASS], ['_x', '_w']],
  ['activité : ligne', '.row', '#home .gl-row', ['padding-top', 'padding-left', 'column-gap', 'align-items']],
  ['activité : séparateur', '.row + .row', '#home .gl-row + .gl-row', ['border-top-width', 'border-top-color']],
  ['activité : pastille d’icône', '.ri', '#home .gl-ri', ['border-top-left-radius', 'background-color', 'box-shadow'], ['_w', '_h'], true],
  ['activité : titre de la ligne', '.rt b', '#home .gl-rt b', TEXT],
  ['activité : date', '.rt small', '#home .gl-rt small', TEXT],
  ['activité : montant', '.ra', '#home .gl-ra', TEXT],
  /* barre d'onglets : la maquette la pose à 16 px des bords et du bas, 68 px de haut, 6 px de marge intérieure, un seul verre */
  ['onglets : la barre de verre', '.tabbar', '#bottom-nav', [...BOX, ...GLASS], ['_x', '_w', '_h', '_b']],
  ['onglets : un onglet', '.tabbar button', '#bottom-nav .nav-item', ['font-size', 'font-weight', 'row-gap', 'border-top-left-radius', 'color']],
  ['onglets : l’onglet courant', '.tabbar button.on', '#bottom-nav .nav-item[aria-current="page"]', ['color']],
  ['onglets : icône', '.tabbar button svg', '#bottom-nav .nav-item svg', ['stroke-width', 'stroke-linecap'], ['_w', '_h']],
  ['onglets : la lentille (forme)', '.tab-lens', '#amv-lens', ['background-color', 'border-top-left-radius', 'box-shadow', 'transition-duration'], ['_h']]
];

console.log('\n[parité avec la maquette Liquid Glass — styles calculés, rôle par rôle]');
/* tout rôle compare aussi la MISE EN PAGE de l'élément (alignement du texte, type de boîte, flex, coupure) : un libellé calé à gauche là où la maquette le centre
   (contrôle segmenté, 20.9.11) ne se voit sur aucune valeur de couleur ou de taille.
   Exceptions écrites : la barre d'onglets garde le balisage de l'application (`nav > .nav-dock > a`), sa construction diffère mais son aspect est mesuré
   plus bas (verre unique, lentille à 6 px) ; une barre de répartition prend sa largeur des DONNÉES ; l'icône d'une ligne ne rétrécit pas (la maquette la laisse
   s'écraser quand le nom est long). */
const LAYOUT = ['text-align', 'display', 'position', 'white-space', 'text-overflow', 'overflow-x', 'overflow-y', 'flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'gap', 'flex-grow', 'flex-shrink', 'opacity', 'text-decoration-line'];
const SKIP = {
  'total : une barre': ['flex-grow'],
  'activité : pastille d’icône': ['flex-shrink']
};
for (const [role, ms, as, props, dims, pin] of PAIRS) {
  await ok(role, async () => {
    const layout = role.startsWith('onglets') ? ['text-align'] : LAYOUT;
    const P = [...new Set(props.concat(dims || [], layout))].filter(p => !(SKIP[role] || []).includes(p));
    const want = await read(maq, ms, P, pin);
    assert.ok(want, 'la maquette n’a pas cet élément (' + ms + ')');
    const got = await read(page, as, P, pin);
    assert.ok(got, 'l’application n’a pas cet élément (' + as + ')');
    const diffs = [];
    for (const p of P) if (String(want[p]) !== String(got[p])) diffs.push(p + ' : maquette ' + want[p] + ' | application ' + got[p]);
    assert.equal(diffs.length, 0, diffs.join('\n       '));
  });
}

await ok('onglets : le conteneur interne des onglets n’a aucun verre (un seul verre, comme la maquette)', async () => {
  const w = await read(page, '#bottom-nav .nav-dock', ['background-image', 'box-shadow', 'backdrop-filter']);
  assert.ok(w, 'pas de conteneur d’onglets');
  assert.deepEqual([w['background-image'], w['box-shadow'], w['backdrop-filter']], ['none', 'none', 'none'], 'le conteneur interne a son propre verre : ' + JSON.stringify(w));
});
await ok('onglets : la lentille est à 6 px des bords du verre, de la hauteur d’un onglet', async () => {
  const g = await page.evaluate(() => { const d = document.querySelector('#bottom-nav').getBoundingClientRect(), l = document.querySelector('#amv-lens').getBoundingClientRect(); return { top: l.top - d.top, bottom: d.bottom - l.bottom, left: l.left - d.left, h: l.height }; });
  const m = await maq.evaluate(() => { const d = document.querySelector('.tabbar').getBoundingClientRect(), l = document.querySelector('.tab-lens').getBoundingClientRect(); return { top: l.top - d.top, bottom: d.bottom - l.bottom, left: l.left - d.left, h: l.height }; });
  assert.equal(g.top, m.top, 'haut : application ' + g.top + ' | maquette ' + m.top);
  assert.equal(g.bottom, m.bottom, 'bas : application ' + g.bottom + ' | maquette ' + m.bottom);
  assert.equal(g.h, m.h, 'hauteur : application ' + g.h + ' | maquette ' + m.h);
  assert.ok(g.left >= m.left - 0.5, 'la lentille déborde à gauche : ' + g.left);
});

/* l'ordre et les intervalles de l'accueil : la maquette empile titre, total, filtre, section, cartes, section, liste ; les intervalles se mesurent entre les boîtes */
const stack = async (pg, sels) => pg.evaluate(sels => sels.map(s => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top * 10) / 10, bottom: Math.round(r.bottom * 10) / 10 }; }), sels);
await ok('intervalles verticaux : titre → total → filtre → section → carte → section → liste', async () => {
  const m = await stack(maq, ['.top', '.hero', '.seg', '.sec', '.op', '#activity']);
  const a = await stack(page, ['#home .gl-top', '#home .gl-hero', '#home .gl-seg', '#home .gl-sec', '#home .gl-op', '#home .gl-list']);
  assert.ok(a.every(Boolean), 'blocs manquants dans l’application : ' + a.map((x, i) => (x ? '' : ['titre', 'total', 'filtre', 'section', 'carte', 'liste'][i])).filter(Boolean).join(', '));
  const gaps = x => x.slice(1).map((b, i) => Math.round((b.top - x[i].bottom) * 10) / 10);
  assert.deepEqual(gaps(a), gaps(m), 'intervalles (px) : application ' + gaps(a) + ' | maquette ' + gaps(m));
});

await browser.close(); srv.close();
if (failed) { console.log('\n' + failed + ' FAILED'); process.exit(1); }
console.log('\nall passed');
