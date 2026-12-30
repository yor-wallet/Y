/* Tartaros — les dessins : signe d'un compte, graphiques, carte du réseau, bulle d'aide.
   Aucune donnée n'est inventée ici : tout ce qui est tracé est passé par app.js. Les couleurs viennent de site.css. */
window.TartarosDraw = (() => {
'use strict';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
let go = href => { location.hash = href; }, openText = 'Open';

/* ---------- le signe d'un compte : cinq cases sur cinq, symétriques, tirées de son code ---------- */
const HUES = [['#2466C8', '#DCE8FB'], ['#0B7D6B', '#D5F1EB'], ['#6A4BD8', '#E6DFFB'], ['#A05A00', '#FBEBD0'], ['#B52B52', '#FADFE7'], ['#1B6FA8', '#D8EBF8']];
function hue(code) { let h = 2166136261; for (const c of String(code)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
function mark(code) {
  let h = hue(code) || 1, d = '';
  const next = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return h >>>= 0; };
  const [ink, paper] = HUES[next() % HUES.length];
  for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) if (next() % 100 < 54) d += `M${x} ${y}h1v1h-1z` + (x < 2 ? `M${4 - x} ${y}h1v1h-1z` : '');
  return `<svg class="x-mark" viewBox="-1 -1 7 7" aria-hidden="true"><path fill="${paper}" d="M-1-1h7v7h-7z"/><path fill="${ink}" d="${d || 'M2 2h1v1h-1z'}"/></svg>`;
}

/* ---------- la bulle d'un graphique ---------- */
let bubble = null, owner = null;
function hide() { if (bubble) bubble.classList.remove('on'); if (owner) { const f = owner; owner = null; f(); } }
function show(d, x, y, pin) {
  if (!bubble) { bubble = document.createElement('div'); bubble.className = 'x-tip'; bubble.setAttribute('role', 'status'); document.body.append(bubble); }
  const add = (tag, text) => { const e = document.createElement(tag); e.textContent = text; bubble.append(e); return e; };
  bubble.replaceChildren(); if (d.value) add('b', d.value); add('span', d.name); if (d.sub) add('span', d.sub); if (pin && d.href) add('a', d.open || openText).href = d.href;
  bubble.classList.toggle('pin', !!pin); bubble.classList.add('on');
  const r = bubble.getBoundingClientRect(), top = y - r.height - 12;
  bubble.style.left = clamp(x - r.width / 2, 8, innerWidth - r.width - 8) + 'px'; bubble.style.top = (top < 70 ? y + 18 : top) + 'px';
}
const note = (el, text) => { hide(); const r = el.getBoundingClientRect(); show({ name: text }, r.left + r.width / 2, r.top, true); };
for (const ev of ['scroll', 'resize', 'hashchange']) window.addEventListener(ev, hide, { passive: true });
document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
document.addEventListener('pointerdown', e => { if (bubble && bubble.classList.contains('pin') && !e.target.closest('.x-tip,.x-plot')) hide(); });

/* souris : la bulle suit, un clic ouvre ; doigt : le premier toucher montre (avec un lien), le second ouvre ; clavier : flèches et Entrée */
function react(el, g) {
  let on = -1, pin = false, touch = false;
  const set = (i, p) => { if (i < 0) { on = -1; pin = false; g.mark(-1); if (owner === off) { owner = null; hide(); } return; } if (owner && owner !== off) hide(); on = i; pin = !!p; owner = off; g.mark(i); const d = g.at(i), r = el.getBoundingClientRect(); show(d, r.left + d.x, r.top + d.y, pin); };
  const off = () => { on = -1; pin = false; g.mark(-1); };
  const pick = e => { const r = el.getBoundingClientRect(); return g.pick(e.clientX - r.left, e.clientY - r.top); };
  el.onpointermove = e => { if (e.pointerType === 'touch') return; const i = pick(e); if (i !== on || pin) set(i); el.style.cursor = i >= 0 && g.at(i).href ? 'pointer' : ''; };
  el.onpointerleave = e => { if (e.pointerType !== 'touch' && !pin) set(-1); };
  el.onpointerdown = e => { touch = e.pointerType === 'touch'; };
  el.onclick = e => { const i = pick(e); if (i < 0) return set(-1); const href = g.at(i).href; if (touch && !(pin && on === i)) return set(i, true); if (href) go(href); };
  el.onkeydown = e => {
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: g.row || 1, ArrowUp: -(g.row || 1) }[e.key];
    if (step) { e.preventDefault(); set(on < 0 ? g.first : clamp(on + step, 0, g.n - 1)); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); set(e.key === 'Home' ? 0 : g.n - 1); }
    else if (e.key === 'Enter' && on >= 0 && g.at(on).href) go(g.at(on).href);
  };
  el.onblur = () => { if (!pin) set(-1); };
  el.tabIndex = 0; el.setAttribute('role', 'group'); el.setAttribute('aria-label', g.label);
}

/* ---------- graphiques ---------- */
const pen = document.createElement('canvas').getContext('2d'); let face = 'sans-serif';
const wide = (s, px = 12, weight = 400) => { if (!pen) return s.length * px * .62; pen.font = `${weight} ${px}px ${face}`; return pen.measureText(s).width; };   /* la vraie largeur d'un texte, dans la police de la page */
function fit(el, paint) {
  const draw = () => { const w = Math.floor(el.clientWidth), h = Math.floor(el.clientHeight), k = w + 'x' + h; if (w < 60 || h < 60 || !el.isConnected || k === el._k) return; el._k = k; face = getComputedStyle(document.body).fontFamily; paint(w, h); };
  if (el._ro) el._ro.disconnect();
  el._k = ''; el._ro = new ResizeObserver(draw); el._ro.observe(el); draw();
  if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (el.isConnected) { el._k = ''; draw(); } });
}
function scale(max, whole, few) {
  if (!(max > 0)) return [0, 1];
  const e = 10 ** Math.floor(Math.log10(max)), m = max / e; let st = (few ? (m <= 1 ? .5 : m <= 2 ? 1 : m <= 4 ? 2 : m <= 6 ? 3 : 5) : m <= 1.2 ? .25 : m <= 2.4 ? .5 : m <= 6 ? 1 : 2) * e; if (whole) st = Math.max(1, Math.round(st));
  const out = []; for (let v = 0; ; v += st) { out.push(+v.toPrecision(12)); if (v >= max) return out; }
}
const svg = (el, w, h, inner) => { const first = !el._drawn; el._drawn = true; el.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="${first ? 'grow' : ''}" aria-hidden="true">${inner}</svg>`; return el.firstChild; };
const column = (x, y, w, h) => { const r = Math.min(4, w / 2, h); return `M${x.toFixed(1)} ${(y + h).toFixed(1)}V${(y + r).toFixed(1)}q0-${r} ${r}-${r}h${(w - 2 * r).toFixed(1)}q${r} 0 ${r} ${r}V${(y + h).toFixed(1)}z`; };

function axes(w, h, max, o) {
  const ticks = scale(max, o.whole, o.few), text = ticks.map(o.axis || o.fmt), left = Math.ceil(Math.max(...text.map(s => wide(s)))) + 10, top = o.few ? 9 : 22, ph = h - top - 26, hi = ticks[ticks.length - 1], y = v => top + ph - v / hi * ph;
  return { left, top, ph, pw: w - left - 4, y, grid: ticks.map((v, i) => `<path class="${i ? 'g' : 'g0'}" d="M${left} ${y(v).toFixed(1)}H${w}"/><text class="ax" x="${left - 8}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${esc(text[i])}</text>`).join('') };
}
function under(data, x, w, h, gap) {                                                             /* quelques dates sous l'axe, à pas constant, sans jamais se toucher */
  const half = data.map(d => wide(d.short) / 2), end = data.length - 1, push = Math.max(0, x(end) + half[end] - w), step = Math.max(1, Math.ceil((Math.max(gap, Math.max(...half) * 2 + 16) + push) / (end ? x(1) - x(0) : w))); let s = '';
  for (let i = end; i >= 0; i -= step) { const p = Math.min(x(i), w - half[i]); if (p - half[i] >= 0) s += `<text class="ax" x="${p.toFixed(1)}" y="${h - 6}" text-anchor="middle">${esc(data[i].short)}</text>`; }
  return s;
}
/* colonnes : une valeur par jour, par semaine, par bloc ou par classe */
function cols(el, o) {
  fit(el, (w, h) => {
    const data = typeof o.data === 'function' ? o.data(w) : o.data, max = Math.max(0, ...data.map(d => d.v)), A = axes(w, h, max, o), sw = A.pw / data.length, bw = Math.max(1.6, Math.min(24, sw - 2, sw * .74)), x = i => A.left + sw * (i + .5);
    const best = max > 0 ? data.findIndex(d => d.v === max) : -1, label = best < 0 ? '' : o.fmt(max), half = wide(label, 12, 600) / 2;
    const s = svg(el, w, h, A.grid + `<rect class="hov" width="${sw.toFixed(1)}" height="${A.ph}" y="${A.top}" rx="4"/>` + data.map((d, i) => d.v > 0 ? `<path class="bar" style="--i:${Math.round(i / data.length * 30)}" d="${column(x(i) - bw / 2, A.y(d.v), bw, Math.max(1.5, A.y(0) - A.y(d.v)))}"/>` : '').join('') +
      (best < 0 ? '' : `<text class="val" x="${clamp(x(best), A.left + half, w - half).toFixed(1)}" y="${(A.y(max) - 7).toFixed(1)}" text-anchor="middle">${esc(label)}</text>`) + under(data, x, w, h, o.gap || 62));
    const hov = s.querySelector('.hov');
    react(el, { n: data.length, first: data.length - 1, label: o.label, pick: (px, py) => px < A.left || py < 0 || py > h ? -1 : clamp(Math.floor((px - A.left) / sw), 0, data.length - 1),
      at: i => ({ value: o.fmt(data[i].v), name: data[i].name, sub: data[i].sub, href: data[i].href, open: data[i].open, x: x(i), y: Math.min(A.y(data[i].v), A.y(0) - 24) }), mark: i => { hov.classList.toggle('on', i >= 0); if (i >= 0) hov.setAttribute('x', (x(i) - sw / 2).toFixed(1)); } });
  });
}
/* entrées au-dessus de l'axe, sorties au-dessous : deux valeurs par période, une seule échelle */
const hang = (x, y, w, h) => { const r = Math.min(4, w / 2, h); return `M${x.toFixed(1)} ${y.toFixed(1)}V${(y + h - r).toFixed(1)}q0 ${r} ${r} ${r}h${(w - 2 * r).toFixed(1)}q${r} 0 ${r}-${r}V${y.toFixed(1)}z`; };
function flow(el, o) {
  fit(el, (w, h) => {
    const data = typeof o.data === 'function' ? o.data(w) : o.data, up = Math.max(0, ...data.map(d => d.up)), dn = Math.max(0, ...data.map(d => d.down)), st = scale(Math.max(up, dn), o.whole, up && dn)[1], hi = Math.ceil(up / st - 1e-9) * st, lo = Math.ceil(dn / st - 1e-9) * st, ticks = []; for (let v = -lo; v <= hi + st * 1e-6; v += st) ticks.push(+v.toPrecision(12));
    const text = ticks.map(v => o.axis(Math.abs(v), st)), left = Math.ceil(Math.max(...text.map(s => wide(s)))) + 10, top = 9, ph = h - top - 26, y = v => top + (hi - v) / (hi + lo || 1) * ph, sw = (w - left - 4) / data.length, bw = Math.max(1.6, Math.min(24, sw - 2, sw * .74)), x = i => left + sw * (i + .5);
    const s = svg(el, w, h, ticks.map((v, i) => `<path class="${v ? 'g' : 'g0'}" d="M${left} ${y(v).toFixed(1)}H${w}"/><text class="ax" x="${left - 8}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${esc(text[i])}</text>`).join('') + `<rect class="hov" width="${sw.toFixed(1)}" height="${ph}" y="${top}" rx="4"/>` +
      data.map((d, i) => { const k = `style="--i:${Math.round(i / data.length * 30)}"`, a = x(i) - bw / 2; return (d.up > 0 ? `<path class="bar in" ${k} d="${column(a, y(d.up), bw, Math.max(1.5, y(0) - y(d.up)))}"/>` : '') + (d.down > 0 ? `<path class="bar out" ${k} d="${hang(a, y(0), bw, Math.max(1.5, y(-d.down) - y(0)))}"/>` : ''); }).join('') + under(data, x, w, h, o.gap || 62));
    const hov = s.querySelector('.hov');
    react(el, { n: data.length, first: data.length - 1, label: o.label, pick: (px, py) => px < left || py < 0 || py > h ? -1 : clamp(Math.floor((px - left) / sw), 0, data.length - 1),
      at: i => ({ value: o.fmt(data[i]), name: data[i].name, sub: data[i].sub, href: data[i].href, open: data[i].open, x: x(i), y: Math.min(y(data[i].up), y(0) - 20) }), mark: i => { hov.classList.toggle('on', i >= 0); if (i >= 0) hov.setAttribute('x', (x(i) - sw / 2).toFixed(1)); } });
  });
}
/* courbe : une valeur par jour, ou un total qui s'additionne */
function area(el, o) {
  fit(el, (w, h) => {
    const data = typeof o.data === 'function' ? o.data(w) : o.data, max = Math.max(0, ...data.map(d => d.v)), A = axes(w, h, max, o), n = data.length, x = i => A.left + (n > 1 ? (A.pw - 5) * i / (n - 1) : A.pw / 2), pts = data.map((d, i) => `${x(i).toFixed(1)} ${A.y(d.v).toFixed(1)}`);
    const s = svg(el, w, h, A.grid + `<path class="fill" d="M${x(0).toFixed(1)} ${A.y(0).toFixed(1)}L${pts.join('L')}L${x(n - 1).toFixed(1)} ${A.y(0).toFixed(1)}z"/><path class="line" pathLength="1" d="M${pts.join('L')}"/><path class="cross" d="M0 ${A.top}V${A.y(0).toFixed(1)}"/><circle class="dot" r="4.5" cx="${x(n - 1).toFixed(1)}" cy="${A.y(data[n - 1].v).toFixed(1)}"/>` + under(data, x, w, h, o.gap || 62));
    const cross = s.querySelector('.cross'), dot = s.querySelector('.dot');
    react(el, { n, first: n - 1, label: o.label, pick: (px, py) => px < A.left - 6 || py < 0 || py > h ? -1 : clamp(Math.round((px - A.left) / (n > 1 ? (A.pw - 5) / (n - 1) : 1)), 0, n - 1),
      at: i => ({ value: o.fmt(data[i].v), name: data[i].name, sub: data[i].sub, href: data[i].href, x: x(i), y: A.y(data[i].v) }),
      mark: i => { const j = i < 0 ? n - 1 : i; cross.classList.toggle('on', i >= 0); cross.setAttribute('transform', `translate(${x(j).toFixed(1)} 0)`); dot.setAttribute('cx', x(j).toFixed(1)); dot.setAttribute('cy', A.y(data[j].v).toFixed(1)); } });
  });
}
/* jours × heures : une seule teinte, plus foncée quand il se passe plus de choses */
function heat(el, o) {
  fit(el, (w, h) => {
    const left = Math.ceil(Math.max(...o.rows.map(r => wide(r)))) + 12, cw = (w - left) / 24, ch = (h - 22) / 7, max = Math.max(1, ...o.cells.flat());
    const level = v => v ? Math.min(4, Math.ceil(v / max * 4)) : 0;
    const s = svg(el, w, h, o.rows.map((r, y) => `<text class="ax" x="${left - 8}" y="${(ch * (y + .5) + 4).toFixed(1)}" text-anchor="end">${esc(r)}</text>`).join('') + o.cells.map((row, y) => row.map((v, x) => `<rect class="h${level(v)}" x="${(left + cw * x + 1).toFixed(1)}" y="${(ch * y + 1).toFixed(1)}" width="${(cw - 2).toFixed(1)}" height="${(ch - 2).toFixed(1)}" rx="${Math.min(4, cw / 4).toFixed(1)}"/>`).join('')).join('') +
      [0, 6, 12, 18, 23].map(k => `<text class="ax" x="${(left + cw * (k + .5)).toFixed(1)}" y="${h - 5}" text-anchor="${k === 23 ? 'end' : 'middle'}"${k === 23 ? ` dx="${(cw / 2).toFixed(1)}"` : ''}>${k}</text>`).join(''));
    const rect = s.querySelectorAll('rect');
    react(el, { n: 168, first: 0, row: 24, label: o.label, pick: (px, py) => px < left || py > ch * 7 || py < 0 ? -1 : clamp(Math.floor(py / ch), 0, 6) * 24 + clamp(Math.floor((px - left) / cw), 0, 23),
      at: i => ({ value: o.fmt(o.cells[Math.floor(i / 24)][i % 24]), name: o.name(Math.floor(i / 24), i % 24), x: left + cw * (i % 24 + .5), y: ch * Math.floor(i / 24) }), mark: i => rect.forEach((r, j) => r.classList.toggle('on', j === i)) });
  });
}
/* une petite courbe sans axe, dans une tuile */
function spark(values) {
  if (values.length < 2) return '';
  const max = Math.max(1e-9, ...values), p = values.map((v, i) => `${(i / (values.length - 1) * 100).toFixed(1)} ${(27 - v / max * 24).toFixed(1)}`);
  return `<svg class="x-spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path class="fill" d="M0 30L${p.join('L')}L100 30z"/><path class="line" d="M${p.join('L')}"/></svg>`;
}
/* classement : une barre par ligne, le nom et la valeur en toutes lettres */
/* whole : la barre est une part de ce total ; sinon elle se compare à la plus grande */
const rank = (items, fmt, whole) => { const max = whole || Math.max(1e-9, ...items.map(d => d.v)); return `<ol class="x-rank">${items.map(d => { const tag = d.href ? 'a' : 'div'; return `<li><${tag}${d.href ? ` href="${esc(d.href)}"` : ''}><span class="r-n">${d.icon || ''}<span>${esc(d.name)}</span></span><span class="r-v">${fmt(d)}</span><span class="r-b"><i style="width:${Math.max(1, d.v / max * 100).toFixed(1)}%"></i></span></${tag}></li>`; }).join('')}</ol>`; };

/* ---------- la carte du réseau : qui échange avec qui ---------- */
function net(el, o) {
  const N = o.nodes, id = new Map(N.map((n, i) => [n.id, i])), E = o.links.map(l => ({ a: id.get(l.from), b: id.get(l.to), n: l.n })).filter(l => l.a != null && l.b != null && l.a !== l.b);
  const top = Math.max(1, ...N.map(n => n.n)), heavy = Math.max(1, ...E.map(e => e.n));
  /* placement : départ sur une spirale, puis ressorts et répulsion ; aucun hasard, la même carte à chaque ouverture */
  const P = N.map((_, i) => { const a = i * 2.39996, r = .12 + .5 * Math.sqrt(i / N.length); return [Math.cos(a) * r, Math.sin(a) * r]; }), k = .9 / Math.sqrt(N.length);
  for (let it = 0; it < 420; it++) {
    const F = P.map(p => [-p[0] * .55, -p[1] * .55]);
    for (let i = 0; i < P.length; i++) for (let j = 0; j < i; j++) { const dx = P[i][0] - P[j][0], dy = P[i][1] - P[j][1], d2 = Math.max(.0004, dx * dx + dy * dy), f = k * k / d2; F[i][0] += dx * f; F[i][1] += dy * f; F[j][0] -= dx * f; F[j][1] -= dy * f; }
    for (const e of E) { const dx = P[e.b][0] - P[e.a][0], dy = P[e.b][1] - P[e.a][1], d = Math.hypot(dx, dy) || .001, f = (d - k * .9) * 1.5; F[e.a][0] += dx / d * f; F[e.a][1] += dy / d * f; F[e.b][0] -= dx / d * f; F[e.b][1] -= dy / d * f; }
    const heatk = .09 * (1 - it / 420) + .002; P.forEach((p, i) => { const m = Math.hypot(...F[i]) || 1, s = Math.min(heatk, m * .1); p[0] += F[i][0] / m * s; p[1] += F[i][1] / m * s; });
  }
  fit(el, (w, h) => {
    const R = N.map(n => (w < 520 ? 6 : 8) + (w < 520 ? 14 : 20) * Math.sqrt(n.n / top)), xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), m = w < 520 ? 34 : 60;
    const Q = P.map(p => [m + (p[0] - x0) / (x1 - x0 || 1) * (w - 2 * m), 32 + (p[1] - y0) / (y1 - y0 || 1) * (h - 78)]);
    for (let it = 0; it < 80; it++) for (let i = 0; i < Q.length; i++) for (let j = 0; j < i; j++) { const dx = Q[i][0] - Q[j][0], dy = Q[i][1] - Q[j][1], d = Math.hypot(dx, dy) || .01, need = R[i] + R[j] + 14; if (d < need) { const s = (need - d) / 2 / d; Q[i][0] += dx * s; Q[i][1] += dy * s; Q[j][0] -= dx * s; Q[j][1] -= dy * s; } }
    Q.forEach((q, i) => { q[0] = clamp(q[0], R[i] + 2, w - R[i] - 2); q[1] = clamp(q[1], R[i] + 2, h - R[i] - 20); });
    const curve = e => { const [ax, ay] = Q[e.a], [bx, by] = Q[e.b], dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1, cx = (ax + bx) / 2 - dy * .13, cy = (ay + by) / 2 + dx * .13, ca = Math.hypot(cx - ax, cy - ay) || 1, cb = Math.hypot(cx - bx, cy - by) || 1; return `M${(ax + (cx - ax) / ca * R[e.a]).toFixed(1)} ${(ay + (cy - ay) / ca * R[e.a]).toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${(bx + (cx - bx) / cb * (R[e.b] + 2)).toFixed(1)} ${(by + (cy - by) / cb * (R[e.b] + 2)).toFixed(1)}`; };
    const placed = Q.map((q, i) => [q[0] - R[i], q[1] - R[i], q[0] + R[i], q[1] + R[i]]), order = N.map((_, i) => i).sort((a, b) => N[b].n - N[a].n), names = [];
    for (const i of order) {
      const tw = wide(N[i].name, 11.5) + 6, [x, y] = Q[i], q = R[i], at = (l, u) => [l, u, l + tw, u + 15], spots = [at(clamp(x - tw / 2, 2, w - tw - 2), y + q + 3), at(clamp(x - tw / 2, 2, w - tw - 2), y - q - 18), at(x + q + 5, y - 7), at(x - q - tw - 5, y - 7)];
      const b = spots.find(b => b[0] >= 2 && b[2] <= w - 2 && b[1] >= 0 && b[3] <= h && !placed.some((p, j) => j !== i && b[0] < p[2] && b[2] > p[0] && b[1] < p[3] && b[3] > p[1])); if (!b) continue; placed.push(b); names[i] = `<text class="nm" data-i="${i}" x="${((b[0] + b[2]) / 2).toFixed(1)}" y="${(b[3] - 3).toFixed(1)}" text-anchor="middle">${esc(N[i].name)}</text>`;
    }
    const busy = [...E].sort((a, b) => b.n - a.n).slice(0, 9);
    const s = svg(el, w, h, E.map((e, i) => `<path class="edge" data-e="${i}" style="stroke-width:${(1 + 5 * Math.sqrt(e.n / heavy)).toFixed(1)}" d="${curve(e)}"/>`).join('') +
      (still() ? '' : busy.map((e, i) => `<circle class="run" r="2.8"><animateMotion dur="${(3.4 + i * .35).toFixed(2)}s" begin="${(-i * .8).toFixed(1)}s" repeatCount="indefinite" path="${curve(e)}"/></circle>`).join('')) +
      N.map((n, i) => `<circle class="node ${n.kind}" data-i="${i}" cx="${Q[i][0].toFixed(1)}" cy="${Q[i][1].toFixed(1)}" r="${R[i].toFixed(1)}"/>`).join('') + names.filter(Boolean).join(''));
    const nodes = [...s.querySelectorAll('.node')], edges = [...s.querySelectorAll('.edge')], texts = [...s.querySelectorAll('.nm')];
    react(el, { n: N.length, first: order[0], label: o.label, pick: (px, py) => { let best = -1, bd = 1e9; Q.forEach((q, i) => { const d = Math.hypot(px - q[0], py - q[1]) - R[i]; if (d < 12 && d < bd) { bd = d; best = i; } }); return best; },
      at: i => ({ value: o.fmt(N[i]), name: N[i].name, sub: N[i].sub, href: N[i].href, open: o.open, x: Q[i][0], y: Q[i][1] - R[i] }),
      mark: i => { s.classList.toggle('focus', i >= 0); const near = new Set([i]); E.forEach((e, j) => { const hit = e.a === i || e.b === i; edges[j].classList.toggle('on', hit); if (hit) { near.add(e.a); near.add(e.b); } }); nodes.forEach((n, j) => n.classList.toggle('on', near.has(j))); texts.forEach(x => x.classList.toggle('on', near.has(+x.dataset.i))); } });
  });
}

return { mark, note, cols, flow, area, heat, spark, rank, net, hide, still, setup(f, text) { go = f; openText = text; } };
})();
