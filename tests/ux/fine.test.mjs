/* Amvora 20.1.1.63 — détails fins, mesurés dans les deux thèmes et en français / arabe : contraste sur les cartes bleues, pastilles qui contiennent leur texte,
   aucune bande vide au-dessus de l'accueil, écarts réguliers, cartes qui ne se touchent pas, icônes centrées dans leur bouton. */
import assert from 'node:assert/strict';
import { serve, launch, openApp } from './harness.mjs';

const { srv, url } = await serve(); const browser = await launch(); let failed = 0;
const PROBE = () => {
  window.__f = {
    rgb: c => { const m = c.match(/[\d.]+/g).map(Number); return { c: m.slice(0, 3), a: m[3] ?? 1 }; },
    mix: (f, b) => { const o = f.a; return f.c.map((v, i) => v * o + b[i] * (1 - o)); },
    lum: c => { const l = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * l[0] + .7152 * l[1] + .0722 * l[2]; },
    /* contraste d'un texte sur l'arrêt le plus CLAIR du dégradé bleu (pire cas pour un texte blanc) et sur le plus foncé (pire cas pour un texte sombre) */
    onBlue(el) {
      const F = window.__f; let op = 1; for (let e = el; e && e !== document.body; e = e.parentElement) op *= Number(getComputedStyle(e).opacity);
      const own = F.rgb(getComputedStyle(el).backgroundColor), t = F.rgb(getComputedStyle(el).webkitTextFillColor); t.a *= op;
      return Math.min(...[[42, 106, 240], [10, 63, 168]].map(g => { const bg = F.mix(own, g), fg = F.mix(t, bg), a = F.lum(fg), b = F.lum(bg); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); }));
    },
    box: s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom, r: r.right }; },
    /* largeur réelle du texte (Range), comparée à la boîte de sa pastille */
    pad(el) { const g = document.createRange(); g.selectNodeContents(el); const t = g.getBoundingClientRect(), b = el.getBoundingClientRect(); return Math.min(t.left - b.left, b.right - t.right); }
  };
};
async function run(name, opts, fn) {
  const a = await openApp(browser, url, { settle: 900, ...opts });
  try { await a.page.evaluate(PROBE); await fn(a.page); console.log('ok  ', name); }
  catch (e) { failed++; console.log('FAIL', name, '—', String(e.message).split('\n').slice(0, 6).join(' ')); }
  await a.ctx.close();
}
const go = async (p, r) => { await p.evaluate(r => R.go(r), r); await p.waitForTimeout(900); };
const ev = (p, f, a) => p.evaluate(f, a);

const combos = [['light', 'fr'], ['light', 'ar'], ['dark', 'fr'], ['dark', 'ar']];
await Promise.all([combos.slice(0, 2), combos.slice(2)].map(async list => { for (const [theme, lang] of list) await run(`${theme} ${lang}`, { theme, lang }, async p => {
  const bad = []; const ck = (ok, m) => { if (!ok) bad.push(m); };
  await ev(p, () => { const b = document.querySelector('[data-action="toggle-balance"]'); if (b && /•/.test(document.querySelector('#home').innerText)) b.click(); }); await p.waitForTimeout(600);
  /* accueil */
  const h = await ev(p, () => { const F = __f, s = [...document.querySelectorAll('#home .om-sec,#home .ad-l')].map(e => e.getBoundingClientRect()); return { hero: F.box('#home .om-hero'), card: F.box('#home .om-card').b, s: s.map(r => [r.top, r.bottom]) }; });
  ck(Math.abs(h.hero.y) <= 1, `bande vide de ${h.hero.y}px au-dessus du bandeau`);
  let prev = h.card; for (const [t, b] of h.s) { ck(t - prev >= 20 && t - prev <= 32, `écart de section ${Math.round(t - prev)}px (20 à 32)`); prev = b; }
  /* zone crypto */
  await go(p, 'crypto');
  const c = await ev(p, () => { const F = __f, q = s => document.querySelector('#crypto ' + s); const chip = q('.am-chip'), n = chip.querySelector('.mq-num'), i = chip.querySelector('svg').getBoundingClientRect(), nr = n.getBoundingClientRect();
    return { dec: F.onBlue(q('#omx-total-v small')), chip: F.onBlue(n), line: Math.abs((i.top + i.bottom) / 2 - (nr.top + nr.bottom) / 2),
      pills: [...document.querySelectorAll('#crypto .am-vs .mq-num')].map(e => [e.textContent.trim(), +F.pad(e).toFixed(1)]) }; });
  ck(c.dec >= 3, `décimales du total : contraste ${c.dec.toFixed(2)}`); ck(c.chip >= 4.5, `variation 24 h : contraste ${c.chip.toFixed(2)}`);
  ck(c.line <= 2, `icône et variation sur deux lignes (${c.line}px)`); for (const [t, v] of c.pills) ck(v >= 5, `pastille ${t} : marge ${v}px`);
  /* portefeuille */
  await go(p, 'wallet');
  const w = await ev(p, () => { const F = __f, l = F.box('#wallet .omx-list'), v = F.box('#wallet .cv-entry'); return { chip: F.onBlue(document.querySelector('.lt-wbal .omx-chip')), chg: F.onBlue(document.querySelector('.lt-wbal .lt-chg')), gap: v.y - l.b,
    btn: [...document.querySelectorAll('.lt-wbal .lt-two .btn')].map(b => { const i = b.querySelector('svg'); return getComputedStyle(i).stroke === getComputedStyle(b.querySelector('span')).color; }) }; });
  ck(w.chip >= 4.5, `portefeuille, pastille : contraste ${w.chip.toFixed(2)}`); ck(w.chg >= 4.5, `portefeuille, variation : contraste ${w.chg.toFixed(2)}`);
  ck(w.gap >= 10, `coffre collé à la liste (${w.gap}px)`); ck(w.btn.every(Boolean), 'icône et texte du bouton de couleurs différentes');
  /* activité : le filtre a la largeur des cartes */
  await go(p, 'history');
  const y = await ev(p, () => { const F = __f, t = F.box('#history .hx-tabs'), k = document.querySelector('#history .omx-list,#history .ds-list,#history .rv-list')?.getBoundingClientRect(); return { t, k: k && { x: k.x, r: k.right } }; });
  ck(y.t.x >= 15 && y.t.r <= 375, `filtre d'Activité qui dépasse (${y.t.x} → ${y.t.r})`);
  /* échange : bouton d'inversion centré sur la jonction, « Frais » non surligné */
  await go(p, 'exchange');
  const x = await ev(p, () => { const F = __f, b = [...document.querySelectorAll('#exchange .mq-swapbox')].map(e => e.getBoundingClientRect()), m = F.box('#exchange .mq-swapmid span'); return { off: Math.abs((m.y + m.b) / 2 - (b[0].bottom + b[1].top) / 2), gap: b[1].top - b[0].bottom, bg: F.rgb(getComputedStyle(document.querySelector('#exchange .mq-quote .mq-num.up')).backgroundColor).a }; });
  ck(x.off <= 2, `bouton d'inversion décalé de ${x.off}px`); ck(x.gap >= 6, 'les deux cartes de l’échange se touchent'); ck(x.bg === 0, '« Frais » surligné');
  /* réglages : badge en pastille, titres proches de leur groupe */
  await go(p, 'settings');
  const s = await ev(p, () => { const F = __f, b = document.querySelector('#settings .k-badge'), hs = document.querySelector('#settings .kg-h').getBoundingClientRect(), k = document.querySelector('#settings .kg').getBoundingClientRect(); return { pad: F.pad(b), rad: parseFloat(getComputedStyle(b).borderTopLeftRadius), gap: k.top - hs.bottom }; });
  ck(s.pad >= 5 && s.rad >= 8, `badge « Vérifié » : marge ${s.pad}px, rayon ${s.rad}px`); ck(s.gap <= 14, `titre de groupe à ${s.gap}px de son groupe`);
  /* services : flèche de retour au centre de son bouton */
  await go(p, 'svc');
  const r = await ev(p, () => { const F = __f, b = F.box('#svc .topbar-back'), i = F.box('#svc .topbar-back svg'); return [Math.abs((i.x + i.r) / 2 - (b.x + b.r) / 2), Math.abs((i.y + i.b) / 2 - (b.y + b.b) / 2)]; });
  ck(r[0] <= 1.5 && r[1] <= 1.5, `flèche de retour décentrée (${r})`);
  assert.equal(bad.length, 0, bad.length + ' défaut(s) : ' + bad.join(' ; '));
}); }));
await browser.close(); srv.close(); console.log(failed ? failed + ' failed' : 'all fine'); process.exit(failed ? 1 : 0);
