'use strict';
/* ============================================================
   Graphismes animés en temps réel (demande du propriétaire, 29/12/2026 : « avec des graphismes animés en temps réel »).
   Tout ce qui bouge vient du marché public : une bulle est un échange réel, une courbe un cours réel. Sans donnée, rien ne bouge et l'écran le dit.
   Page cachée ou graphique hors de l'écran : tout s'arrête, flux compris. « Réduire les animations » : les mêmes valeurs, une image par seconde, sans glissement.
   ============================================================ */

/* une image à la fois, seulement quand l'élément est à l'écran et la page visible ; seen(oui | non) prévient du changement */
function loop(el, draw, seen){
  let raf = 0, on = false, dead = false, t = 0;
  const run = now => { raf = 0; if (dead || !on || D.hidden) return; const dt = Math.min(64, now - (t || now)); t = now; if (draw(now, dt) !== false && !calm()) raf = requestAnimationFrame(run); }, kick = () => { if (!raf && on && !dead && !D.hidden) raf = requestAnimationFrame(run); };
  const io = new IntersectionObserver(l => { const v = l[l.length - 1].isIntersecting; if (v === on) return; on = v; if (seen) seen(on && !D.hidden); kick(); }, { rootMargin: '60px' }), vis = () => { if (seen) seen(on && !D.hidden); kick(); }, slow = setInterval(() => { if (calm()) kick(); }, 1000);
  io.observe(el); D.addEventListener('visibilitychange', vis);
  return { kick, end: () => { dead = true; cancelAnimationFrame(raf); clearInterval(slow); io.disconnect(); D.removeEventListener('visibilitychange', vis); } };
}
/* une toile nette sur tous les écrans ; rend [contexte, largeur, hauteur] ou null */
function fit(cv, max){ const r = cv.getBoundingClientRect(), k = Math.min(max || 2, devicePixelRatio || 1), w = Math.round(r.width * k), h = Math.round(r.height * k); if (!w || !h) return null; if (cv.width !== w || cv.height !== h){ cv.width = w; cv.height = h; } const g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); return [g, r.width, r.height]; }
const tint = (h, a) => { const m = /^#([0-9a-f]{6})$/i.exec(h); if (!m) return h; const v = parseInt(m[1], 16); return 'rgba(' + (v >> 16) + ',' + (v >> 8 & 255) + ',' + (v & 255) + ',' + a + ')'; };
const near = (a, b, dt, ms) => calm() ? b : a + (b - a) * (1 - Math.exp(-dt / ms)), FONT = z => '500 ' + z + 'px Manrope, "Amvora Arabic", sans-serif';
/* bornes d'une petite courbe : au moins 0,6 % de hauteur, pour qu'une variation minuscule reste presque droite */
const range = v => { let a = Math.min(...v), b = Math.max(...v); const k = b * .006 - (b - a); if (k > 0){ a -= k / 2; b += k / 2; } return [a, b]; };
const niceStep = v => { const p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; };
/* les couleurs sont lues une fois, puis relues quand le thème change */
let CC = null; const cc = () => { if (!CC || CC.k !== ROOT.dataset.theme) CC = Object.assign(chartColors(), { k: ROOT.dataset.theme, line: getComputedStyle(ROOT).getPropertyValue('--line').trim(), t1: getComputedStyle(ROOT).getPropertyValue('--t1').trim() }); return CC; };

/* un grand prix qui change : seuls les chiffres différents glissent, dans le sens du mouvement ; le texte lu reste le prix entier */
function roll(e, v, up){ const o = e.textContent; if (o === v) return; let i = 0; while (i < o.length && o[i] === v[i]) i++; if (calm() || D.hidden || !i || o.length !== v.length){ e.textContent = v; return; } e.textContent = v.slice(0, i); const n = D.createElement('span'); n.className = 'rol' + (up ? '' : ' rdn'); n.textContent = v.slice(i); e.appendChild(n); }

/* ---------- le marché, échange par échange : une courbe à la seconde et une bulle par échange réel ---------- */
const PULSE = ['BTC', 'ETH', 'SOL', 'XRP', 'BNB'];
const pulseHtml = () => '<section class="pls"><div class="wrap plh"><div><h2>' + esc(L('The market, trade by trade', 'Le marché, échange par échange', 'السوق، صفقة بصفقة')) + '</h2><p>' + esc(L('Each bubble is a real trade, at its price and at its second. The bigger it is, the larger the amount.', 'Chaque bulle est un échange réel, à son prix et à sa seconde. Plus elle est grande, plus le montant est élevé.', 'كل فقاعة هي صفقة حقيقية بسعرها وفي ثانيتها. وكلما كبرت زاد المبلغ.')) + '</p></div><div class="plt">' + tabs(PULSE.map(x => [x, x]), 'BTC', 'pl', 'seg') + '<button type="button" class="ib plp" data-plp aria-pressed="false"></button></div></div><div class="plc"><canvas role="img" tabindex="0"></canvas><div class="pcm" hidden></div></div>' +
  '<div class="wrap plf"><p><b class="kd up"></b>' + esc(L('Buys', 'Achats', 'شراء')) + '</p><p><b class="kd dn"></b>' + esc(L('Sells', 'Ventes', 'بيع')) + '</p><p class="pls1"><span>' + esc(L('Trades in the last minute', 'Échanges de la dernière minute', 'صفقات الدقيقة الأخيرة')) + '</span><b dir="ltr" data-pn>—</b></p><p class="pls1"><span>' + esc(L('Amount traded', 'Montant échangé', 'المبلغ المتداول')) + '</span><b dir="ltr" data-pv>—</b></p><p class="pls1 plb"><span>' + esc(L('Share of buyers', 'Part des acheteurs', 'حصة المشترين')) + '</span><i aria-hidden="true"><i></i></i><b dir="ltr" data-pb>—</b></p></div></section>';
function pulse(host, first){
  const cv = $('canvas', host), msg = $('.pcm', host), pb = $('.plp', host), sock = { ws: null, back: 0, tries: 0, poll: 0 };
  let s = first || 'BTC', P = [], B = [], sec = new Map(), last = 0, skew = [], lag = 450, on = false, dead = false, stop = 0, view = null, mx = 0, hov = null, ptr = null, ring = 0, seen = 0, pick = 0, state = 'load';
  const off = () => skew.length ? Math.min(...skew) : 0, end = () => stop || Date.now() - off() - lag;
  const add = (x, old) => { if (x.a <= last) return; last = x.a; const t = x.T, p = +x.p, q = +x.q, v = p * q, z = P[P.length - 1]; if (!old){ skew.push(Date.now() - t); if (skew.length > 40) skew.shift(); }
    if (!z || t - z.t >= 110) P.push({ t, p }); else z.p = p; B.push({ t, p, q, v, sell: x.m, a: old ? 1 : 0, r: 0 }); const k = Math.floor(t / 1000), c = sec.get(k); if (c && c.ok) return; const y = c || { n: 0, v: 0, b: 0 }; y.n += Math.max(1, (x.l || 0) - (x.f || 0) + 1); y.v += v; if (!x.m) y.b += v; sec.set(k, y); };
  const seconds = r => r.slice(0, -1).forEach(x => sec.set(x[0] / 1000, { n: +x[8], v: +x[7], b: +x[10], ok: 1 }));
  async function fill(fresh){
    const me = s; try { const [k, a] = await Promise.all([api('klines?symbol=' + pairOf(me) + '&interval=1s&limit=75'), api('aggTrades?symbol=' + pairOf(me) + '&limit=1000')]); if (dead || me !== s) return; seconds(k); for (let i = 0; i < 3 && fresh && a.length && a[0].a > 1000 && a[a.length - 1].T - a[0].T < 65000; i++){ const z = await api('aggTrades?symbol=' + pairOf(me) + '&fromId=' + (a[0].a - 1000) + '&limit=1000').catch(() => null); if (dead || me !== s) return; if (!z || !z.length) break; a.unshift(...z.filter(x => x.a < a[0].a)); }
      if (fresh || !P.length){ P = []; B = []; last = 0; view = null; mx = 0; const t0 = a.length ? a[0].T : Infinity; k.forEach(x => { if (x[0] + 999 < t0) P.push({ t: x[0] + 999, p: +x[4] }); }); const n = Date.now(); if (a.length) skew = [n - a[a.length - 1].T]; }
      a.forEach(x => add(x, true)); state = 'ok'; msg.hidden = true; host.classList.remove('busy'); lp.kick(); count(); } catch(e){ if (!dead && me === s && !P.length){ state = 'err'; msg.hidden = false; msg.innerHTML = '<p>' + esc(L('The market is not answering.', 'Le marché ne répond pas.', 'السوق لا يستجيب.')) + '</p><button type="button" class="b sm gry" data-pla>' + esc(L('Try again', 'Réessayer', 'إعادة المحاولة')) + '</button>'; host.classList.remove('busy'); } }
  }
  const slow = v => { clearInterval(sock.poll); sock.poll = v ? setInterval(() => fill(), 2500) : 0; lag = v ? 3200 : 450; };
  function open(){
    if (dead || !on || sock.ws) return; let ok = false, x; const me = s; try { x = sock.ws = new WebSocket(STREAM + pairOf(me).toLowerCase() + '@aggTrade'); } catch(e){ slow(true); return; }
    const w = setTimeout(() => { if (!ok) x.close(); }, 8000);
    x.onopen = () => { ok = true; sock.tries = 0; clearTimeout(w); slow(false); setTimeout(() => { if (x === sock.ws) fill(); }, 1200); };
    x.onmessage = e => { if (x !== sock.ws) return; try { const d = JSON.parse(e.data).data; if (d && d.e === 'aggTrade' && d.s === pairOf(me)){ add(d); lp.kick(); } } catch(z){} };
    x.onclose = () => { clearTimeout(w); if (x !== sock.ws) return; sock.ws = null; if (dead || !on) return; slow(true); clearTimeout(sock.back); sock.back = setTimeout(open, Math.min(60000, 2500 * Math.pow(2, sock.tries++))); };
  }
  const shut = () => { clearTimeout(sock.back); clearInterval(sock.poll); sock.poll = 0; const x = sock.ws; sock.ws = null; if (x) x.close(); };
  const start = fresh => { if (fresh){ sec = new Map(); skew = []; host.classList.add('busy'); cv.setAttribute('aria-label', L('Live price of ' + coin(s).n + ' and its latest trades', 'Cours de ' + coin(s).n + ' et ses derniers échanges, en direct', 'سعر ' + coin(s).n + ' وآخر صفقاته مباشرة')); } fill(fresh); open(); };
  /* les chiffres sous le graphique : comptés à la seconde par le marché, puis tenus à jour échange par échange */
  const count = () => { const b = Math.floor((Date.now() - off()) / 1000); let n = 0, v = 0, k = 0; for (let i = b - 60; i <= b; i++){ const x = sec.get(i); if (x){ n += x.n; v += x.v; k += x.b; } } put($('[data-pn]', host), n ? nf(n) : '—'); put($('[data-pv]', host), v ? compact(v) : '—'); const p = v ? k / v * 100 : 0; put($('[data-pb]', host), v ? nf(p, 0) + '%' : '—'); $('.plb>i>i', host).style.width = p.toFixed(1) + '%'; for (const x of sec.keys()) if (x < b - 90) sec.delete(x); else break; };
  const tk = setInterval(() => { if (on && state === 'ok') count(); }, 500);
  function draw(now, dt){
    const f = fit(cv); if (!f || !P.length) return P.length > 0; const [g, W, H] = f, C = cc(), ph = W < 700, span = ph ? 30000 : 60000, R = ph ? 78 : 104, T = end(), top = 16, bot = H - 30, X = t => W - R - (T - t) / span * (W - R);
    /* ce qui est sorti de l'écran s'oublie */
    if (!stop && now - seen > 1500){ seen = now; const old = T - span - 4000; let i = 0; while (i < P.length - 2 && P[i + 1].t < old) i++; if (i) P.splice(0, i); i = 0; while (i < B.length && B[i].t < old) i++; if (i) B.splice(0, i); }
    let lo = Infinity, hi = -Infinity, cur = null, before = null; for (const x of P){ if (x.t > T) break; before = cur; cur = x; if (x.t > T - span){ if (x.p < lo) lo = x.p; if (x.p > hi) hi = x.p; } } if (!cur) return; if (lo > hi) lo = hi = cur.p;
    /* seuls les plus gros échanges visibles ont une bulle : la courbe, elle, les compte tous */
    const N = ph ? 26 : 60; if (now - pick > 240){ pick = now; const l = B.filter(x => x.t > T - span && x.t <= T).sort((a, b) => b.v - a.v); B.forEach(x => { x.on = 0; }); l.slice(0, N).forEach(x => { x.on = 1; }); const m = l.length ? l[0].v : 1; mx = mx ? mx : m; view && (view.m = m); }
    for (const x of B) if (x.on && x.t <= T && x.t > T - span){ if (x.p < lo) lo = x.p; if (x.p > hi) hi = x.p; }
    const pad = Math.max((hi - lo) * .16, cur.p * .00004); lo -= pad; hi += pad; if (!view) view = { lo, hi, p: cur.p, m: mx || 1 }; else { view.lo = near(view.lo, lo, dt, 260); view.hi = near(view.hi, hi, dt, 260); view.p = near(view.p, cur.p, dt, 90); } mx = near(mx || view.m, view.m, dt, 400);
    const Y = p => top + (view.hi - p) / (view.hi - view.lo) * (bot - top); g.clearRect(0, 0, W, H); g.textBaseline = 'middle'; g.direction = 'ltr'; g.lineJoin = g.lineCap = 'round'; g.font = FONT(12);
    /* repères : prix à gauche, une heure toutes les dix secondes, qui avance avec le temps */
    const st = niceStep((view.hi - view.lo) / (H < 260 ? 3 : 4)); g.lineWidth = 1; g.strokeStyle = C.grid; g.fillStyle = C.ink; g.textAlign = 'left'; const dp = Math.max(coin(s).d > 2 ? coin(s).d : 0, Math.min(6, Math.max(0, -Math.floor(Math.log10(st) + 1e-9))));
    for (let v = Math.ceil(view.lo / st) * st; v < view.hi; v += st){ const y = Math.round(Y(v)) + .5; if (y < top || y > bot - 8) continue; g.beginPath(); g.moveTo(0, y); g.lineTo(W - R, y); g.stroke(); g.fillText(nf(v, dp), 14, y - 9); }
    g.textAlign = 'center'; for (let t = Math.ceil((T - span) / 1e4) * 1e4; t <= T; t += 1e4){ const x = X(t), a = Math.max(0, Math.min(1, Math.min(x - 40, W - R - x + 12) / 40)); if (a <= 0) continue; g.globalAlpha = a; g.beginPath(); g.moveTo(x, top); g.lineTo(x, bot); g.stroke(); g.fillText(clock(t), x, H - 13); g.globalAlpha = 1; }
    /* la courbe : chaque point est un prix payé */
    const pts = []; for (const x of P){ if (x.t > T) break; if (x.t > T - span - 2500) pts.push([X(x.t), Y(x.p)]); } const hx = W - R, hy = Y(view.p); pts.push([hx, hy]);
    g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.strokeStyle = C.line; g.lineWidth = 2; g.stroke(); g.lineTo(hx, bot); g.lineTo(pts[0][0], bot); g.closePath(); const lg = g.createLinearGradient(0, top, 0, bot); lg.addColorStop(0, tint(C.line, .26)); lg.addColorStop(1, tint(C.line, 0)); g.fillStyle = lg; g.fill();
    /* les bulles : la surface suit le montant */
    const big = ph ? 21 : 34; hov = null; let best = 1e9; for (const x of B){ if (x.t > T || x.t < T - span) continue; x.a = near(x.a, x.on ? 1 : 0, dt, 130); if (x.a < .02) continue; const R0 = Math.max(2.5, big * Math.sqrt(Math.min(1, x.v / mx))), e = calm() ? 1 : x.a, bx = X(x.t), by = Y(x.p), fade = Math.min(1, bx / (ph ? 40 : 90)); if (fade <= 0) continue; x.r = R0 * (e + Math.sin(e * Math.PI) * .22); const c = x.sell ? C.neg : C.pos; g.globalAlpha = e * fade; g.beginPath(); g.arc(bx, by, x.r, 0, 7); g.fillStyle = tint(c, .24); g.fill(); g.strokeStyle = c; g.lineWidth = 1.5; g.stroke(); if (ptr){ const d = Math.hypot(ptr[0] - bx, ptr[1] - by) - x.r; if (d < 8 && d < best){ best = d; hov = [x, bx, by]; } } }
    g.globalAlpha = 1;
    /* le prix du moment, à droite */
    const up = !before || cur.p >= before.p, tc = up ? C.pos : C.neg; if (before && cur !== ring.c){ ring = { c: cur, t: now }; } const ra = (now - ring.t) / 700; if (!calm() && ra < 1 && !stop){ g.beginPath(); g.arc(hx, hy, 4 + 14 * ra, 0, 7); g.strokeStyle = tint(tc, .7 * (1 - ra)); g.lineWidth = 2; g.stroke(); }
    g.beginPath(); g.arc(hx, hy, 6, 0, 7); g.fillStyle = C.surface; g.fill(); g.beginPath(); g.arc(hx, hy, 4, 0, 7); g.fillStyle = C.line; g.fill(); g.font = '600 ' + (ph ? 12 : 13) + 'px Manrope, sans-serif'; const lab = nf(cur.p, coin(s).d), lw = g.measureText(lab).width + 14, ly = Math.max(14, Math.min(H - 14, hy)); g.fillStyle = tc; g.beginPath(); g.roundRect ? g.roundRect(Math.min(hx + 12, W - lw - 2), ly - 13, lw, 26, 6) : g.rect(Math.min(hx + 12, W - lw - 2), ly - 13, lw, 26); g.fill(); g.fillStyle = C.crossInk; g.textAlign = 'left'; g.fillText(lab, Math.min(hx + 12, W - lw - 2) + 7, ly + .5);
    if (hov){ const [x, bx, by] = hov, l = [(x.sell ? L('Sell', 'Vente', 'بيع') : L('Buy', 'Achat', 'شراء')) + ' ' + iso(nf(x.q, coin(s).q) + ' ' + s), '$' + nf(x.v, x.v < 1000 ? 2 : 0), clock(x.t)]; g.font = FONT(12); const w = Math.max(...l.map(z => g.measureText(z).width)) + 24, tx = bx + w + 22 > W ? bx - w - x.r - 8 : bx + x.r + 8, ty = Math.max(4, Math.min(H - 70, by - 33)); g.beginPath(); g.arc(bx, by, x.r + 3, 0, 7); g.strokeStyle = C.t1; g.lineWidth = 1.5; g.stroke(); g.fillStyle = C.tag; g.beginPath(); g.roundRect ? g.roundRect(tx, ty, w, 66, 8) : g.rect(tx, ty, w, 66); g.fill(); l.forEach((z, i) => { g.fillStyle = i ? C.ink : C.cross; if (i === 1) g.fillStyle = C.cross; g.fillText(z, tx + 12, ty + 15 + i * 18); }); }
    return !stop || !!ptr;
  }
  const lp = loop(cv, draw, v => { if (v === on) return; on = v; if (on) start(!P.length || Date.now() - off() - P[P.length - 1].t > 20000); else shut(); });
  const btnp = () => { const p = !!stop; pb.setAttribute('aria-pressed', String(p)); pb.setAttribute('aria-label', p ? L('Resume', 'Reprendre', 'استئناف') : L('Pause', 'Mettre en pause', 'إيقاف مؤقت')); pb.innerHTML = ic(p ? 'play' : 'pause', 18); }; btnp();
  const move = e => { const r = cv.getBoundingClientRect(); ptr = [e.clientX - r.left, e.clientY - r.top]; lp.kick(); }, out = () => { ptr = null; lp.kick(); }, h1 = e => { const b = e.target.closest('[data-pl]'); if (b && b.dataset.pl !== s){ s = b.dataset.pl; pickTab(host, 'pl', s); shut(); P = []; B = []; view = null; mx = 0; stop = 0; btnp(); start(true); } else if (e.target.closest('[data-plp]')){ stop = stop ? 0 : end(); btnp(); lp.kick(); } else if (e.target.closest('[data-pla]')) start(true); };
  cv.addEventListener('pointermove', move); cv.addEventListener('pointerdown', move); cv.addEventListener('pointerleave', out); cv.addEventListener('pointercancel', out); host.addEventListener('click', h1); cv.addEventListener('keydown', e => { if (e.key === ' '){ e.preventDefault(); pb.click(); } });
  const again = { redraw: () => { CC = null; lp.kick(); } }; CH.add(again);
  return { end: () => { dead = true; CH.delete(again); clearInterval(tk); shut(); lp.end(); host.removeEventListener('click', h1); }, get coin(){ return s; } };
}

/* ---------- la carte du marché : une case par crypto, sa taille suit le volume, sa couleur la variation ---------- */
/* découpe « squarified » : v = valeurs décroissantes ; rend des rectangles en pixels */
function squares(v, W, H){ const out = [], sum = v.reduce((a, b) => a + b, 0) || 1, A = v.map(x => x / sum * W * H); let x = 0, y = 0, w = W, h = H, i = 0; while (i < A.length){ const side = Math.min(w, h); let n = 1, tot = A[i], bad = r => 0; const worst = (t, k) => { const b = t / side; let m = 0; for (let j = i; j < i + k; j++){ const a = A[j] / b; m = Math.max(m, a / b, b / a); } return m; }; while (i + n < A.length && worst(tot + A[i + n], n + 1) <= worst(tot, n)){ tot += A[i + n]; n++; } const b = tot / side; let o = 0; for (let j = i; j < i + n; j++){ const a = A[j] / b; if (w >= h) out.push([x, y + o, b, a]); else out.push([x + o, y, a, b]); o += a; } if (w >= h){ x += b; w -= b; } else { y += b; h -= b; } i += n; } return out; }
function heat(host){
  let at = 0, dead = false, seen = false; const CV = {}, box = $('.xtb', host), l = COINS.map(c => c.s).filter(s => coin(s).tag.indexOf('usd') < 0), el = {}, H = {};
  box.innerHTML = l.map(s => '<a class="xmt" href="' + priceUrl(s) + '" data-xt="' + s + '"><svg preserveAspectRatio="none" aria-hidden="true"><path class="xfl"/><path class="xln"/></svg><span class="x1">' + logo(s, 20) + '<b>' + s + '</b></span><b class="x2">' + ch(s) + '</b><small class="x3">' + px(s) + '</small></a>').join('');
  $$('[data-xt]', box).forEach(e => { el[e.dataset.xt] = e; });
  /* la taille suit le volume, adoucie (racine carrée) pour que les petites cases restent lisibles et touchables ; la courbe commence sous le texte */
  const place = () => { const W = box.clientWidth, h0 = box.clientHeight; if (!W || !h0) return; const k = l.filter(s => M.T[s] && M.T[s].qv > 0).sort((a, b) => M.T[b].qv - M.T[a].qv); if (!k.length) return; const r = squares(k.map(s => Math.sqrt(M.T[s].qv)), W, h0); l.forEach(s => { el[s].hidden = k.indexOf(s) < 0; }); k.forEach((s, i) => { const e = el[s], z = r[i], w = Math.max(0, z[2] - 4), h = Math.max(0, z[3] - 4), m = w > 150 && h > 150 ? ['l', 112] : w > 84 && h > 112 ? ['m', 82] : w > 84 && h > 74 ? ['n', 60] : ['s', 44], g = $('svg', e), c = Math.min(h * .56, h - m[1]); e.style.transform = 'translate(' + (z[0] + 2).toFixed(1) + 'px,' + (z[1] + 2).toFixed(1) + 'px)'; e.style.width = w.toFixed(1) + 'px'; e.style.height = h.toFixed(1) + 'px'; e.dataset.z = m[0]; g.style.height = Math.max(0, c).toFixed(1) + 'px'; g.style.display = c < 14 ? 'none' : ''; }); };
  const paint1 = s => { const m = M.T[s], e = el[s]; if (!m || !e) return; e.dataset.up = m.pct >= 0 ? '1' : '0'; e.style.setProperty('--a', (.1 + .42 * Math.min(1, Math.abs(m.pct || 0) / 6)).toFixed(3)); const r = CV[s]; if (!r) return; const v = r.concat(m.p), [a, b] = range(v), n = v.length - 1, d = v.map((y, i) => (i / n * 100).toFixed(2) + ' ' + (38 - (y - a) / (b - a) * 34).toFixed(2)).join('L'); if (H[s] === d) return; H[s] = d; const g = $('svg', e); g.setAttribute('viewBox', '0 0 100 40'); g.children[1].setAttribute('d', 'M' + d); g.children[0].setAttribute('d', 'M0 40L' + d + 'L100 40z'); };
  const upd = () => { if (dead || !seen) return; const n = Date.now(); if (n - at > 4000){ at = n; place(); } l.forEach(paint1); };
  const ro = new ResizeObserver(() => { place(); }); ro.observe(box);
  const curves = async () => { for (const s of l){ if (dead) return; if (CV[s]) continue; try { CV[s] = (await klines(s, '15m', 96)).slice(0, -1).map(x => x.c); paint1(s); } catch(e){} } };
  const io = new IntersectionObserver(x => { const v = x[x.length - 1].isIntersecting; if (v && !seen){ seen = true; upd(); curves(); } else seen = v; }, { rootMargin: '120px' }); io.observe(box); const o = M.sub(upd); place(); setTimeout(() => box.classList.add('rdy'), 60);
  return { end: () => { dead = true; o(); ro.disconnect(); io.disconnect(); } };
}

/* ---------- petites courbes de 24 heures dont le dernier point suit le cours en direct ---------- */
const MINI = {};
async function miniData(s){ const c = MINI[s]; if (c && (c.wait || Date.now() - c.at < 3e5)) return; MINI[s] = { at: Date.now(), wait: 1, r: c && c.r }; try { const r = (await klines(s, '15m', 96)).map(x => x.c); MINI[s] = { at: Date.now(), r: r.slice(0, -1) }; } catch(e){ MINI[s] = { at: Date.now() - 27e4, r: c && c.r }; } }
function minis(root){ $$('[data-mini]', root).forEach(e => { const s = e.dataset.mini, m = M.T[s], c = MINI[s]; if (!m || !e.offsetParent) return; miniData(s).then(() => 0); if (!c || !c.r) return; const v = c.r.concat(m.p), W = 76, H = 26, [a, b] = range(v), k = b - a, y = q => 2.5 + (b - q) / k * (H - 5), d = v.map((q, i) => (i / (v.length - 1) * (W - 6)).toFixed(1) + ' ' + y(q).toFixed(1)).join('L'), up = m.pct == null || m.pct >= 0; if (!e.firstChild) e.innerHTML = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><path/><circle r="2.5"/></svg>'; const g = e.firstChild; g.setAttribute('class', up ? 'up' : 'dn'); g.children[0].setAttribute('d', 'M' + d); g.children[1].setAttribute('cx', W - 6); g.children[1].setAttribute('cy', y(m.p).toFixed(1)); }); }

/* courbes de 7 jours des listes ([data-sp]) : mêmes bougies qu'avant, mais le dernier point est le cours du moment */
function sparks(root, w, h, fill){
  let on = true, at = 0; const R = {}, one = (b, s) => { const m = M.T[s]; if (R[s] && b) b.innerHTML = spark(m ? R[s].slice(0, -1).concat({ c: m.p }) : R[s], w, h, fill, true); };
  (async () => { for (const b of $$('[data-sp]', root)){ if (!on) return; const s = b.dataset.sp; try { R[s] = await klines(s, '4h', 42); if (on) one(b, s); } catch(e){} } })();
  const off = M.sub(() => { const n = Date.now(); if (n - at < 1000) return; at = n; $$('[data-sp]', root).forEach(b => { const r = b.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) one(b, b.dataset.sp); }); });
  return () => { on = false; off(); };
}

/* ---------- la profondeur du carnet : ce qu'il faut acheter ou vendre pour faire bouger le prix ---------- */
function depth(cv, s){
  const c = coin(s), N = 90; let T = null, V = null, ptr = null, rg = 0;
  /* le cumul est lu à N distances du prix du milieu : la forme glisse d'un carnet au suivant au lieu de sauter */
  const at = (l, m, r, up) => { const o = new Float64Array(N + 1); let i = 0, q = 0; for (let k = 0; k <= N; k++){ const lim = m * (1 + (up ? 1 : -1) * r * k / N); while (i < l.length && (up ? l[i][0] <= lim + 1e-12 : l[i][0] >= lim - 1e-12)) q += l[i++][1]; o[k] = q; } return o; };
  const set = (b, a) => { if (!b.length || !a.length) return; const m = (b[0][0] + a[0][0]) / 2, r = Math.min(1 - b[b.length - 1][0] / m, a[a.length - 1][0] / m - 1, .02); if (!(r > 0)) return; rg = rg && Math.abs(r / rg - 1) < .25 ? rg : r; T = { m, b: at(b, m, rg, false), a: at(a, m, rg, true) }; if (!V) V = { m, b: new Float64Array(N + 1), a: new Float64Array(N + 1), hi: 0 }; lp.kick(); };
  function draw(now, dt){
    const f = fit(cv); if (!f || !T || !V) return false; const [g, W, H] = f, C = cc(), top = 34, bot = H - 28, mid = W / 2; let go = 0; V.m = near(V.m, T.m, dt, 160); let hi = 0; for (let k = 0; k <= N; k++){ for (const z of ['a', 'b']){ const d = T[z][k] - V[z][k]; V[z][k] = near(V[z][k], T[z][k], dt, 170); if (Math.abs(d) > T[z][N] * .001) go = 1; } } hi = Math.max(T.a[N], T.b[N]) * 1.08 || 1; if (Math.abs(hi - V.hi) > hi * .001) go = 1; V.hi = V.hi ? near(V.hi, hi, dt, 220) : hi;
    const Y = q => bot - q / V.hi * (bot - top); g.clearRect(0, 0, W, H); g.font = FONT(11); g.textBaseline = 'middle'; g.direction = 'ltr'; g.lineJoin = 'round'; const st = niceStep(V.hi / 4); g.strokeStyle = C.grid; g.lineWidth = 1; g.fillStyle = C.ink; g.textAlign = 'right'; for (let q = st; q < V.hi; q += st){ const y = Math.round(Y(q)) + .5; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); g.fillText(short(q), W - 8, y - 8); }
    [['b', -1, C.pos], ['a', 1, C.neg]].forEach(([z, d, col]) => { const X = k => mid + d * k / N * mid; g.beginPath(); g.moveTo(X(0), Y(V[z][0])); for (let k = 1; k <= N; k++){ g.lineTo(X(k), Y(V[z][k - 1])); g.lineTo(X(k), Y(V[z][k])); } g.strokeStyle = col; g.lineWidth = 2; g.stroke(); g.lineTo(X(N), bot); g.lineTo(X(0), bot); g.closePath(); g.fillStyle = tint(col, .2); g.fill(); });
    g.strokeStyle = C.hair; g.setLineDash([3, 3]); g.lineWidth = 1; g.beginPath(); g.moveTo(mid, top - 6); g.lineTo(mid, bot); g.stroke(); g.setLineDash([]); g.fillStyle = C.ink; g.textAlign = 'center'; for (const k of [-1, -.5, .5, 1]) { g.textAlign = k === -1 ? 'left' : k === 1 ? 'right' : 'center'; g.fillText(nf(V.m * (1 + k * rg), c.d), k === -1 ? 8 : k === 1 ? W - 8 : mid + k * mid, H - 13); } g.textAlign = 'center'; g.fillStyle = C.t1; g.font = FONT(12); g.fillText(nf(V.m, c.d), mid, H - 13);
    g.font = FONT(12); g.fillStyle = C.pos; g.textAlign = 'left'; g.fillText(L('Buyers', 'Acheteurs', 'المشترون'), 12, 16); g.fillStyle = C.neg; g.textAlign = 'right'; g.fillText(L('Sellers', 'Vendeurs', 'البائعون'), W - 12, 16);
    if (ptr){ const d = ptr[0] < mid ? -1 : 1, k = Math.max(0, Math.min(N, Math.round(Math.abs(ptr[0] - mid) / mid * N))), z = d < 0 ? 'b' : 'a', x = mid + d * k / N * mid, y = Y(V[z][k]), pr = V.m * (1 + d * rg * k / N), l = [[L('Price', 'Prix', 'السعر'), nf(pr, c.d)], [L('Distance', 'Écart', 'الفارق'), pct(d * rg * k / N * 100)], [L('Total', 'Cumul', 'المجموع'), nf(V[z][k], c.q) + ' ' + s]], w = Math.max(...l.map(q => g.measureText(q[0]).width + g.measureText(q[1]).width)) + 40, bx = x + (d < 0 ? 12 : -w - 12), by = Math.max(top, Math.min(bot - 70, y - 35)); g.strokeStyle = C.hair; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x, top); g.lineTo(x, bot); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(x, y, 5, 0, 7); g.fillStyle = C.surface; g.fill(); g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fillStyle = d < 0 ? C.pos : C.neg; g.fill(); g.fillStyle = C.tag; g.beginPath(); g.roundRect ? g.roundRect(bx, by, w, 66, 8) : g.rect(bx, by, w, 66); g.fill(); l.forEach((q, i) => { g.textAlign = 'left'; g.fillStyle = C.ink; g.fillText(q[0], bx + 12, by + 15 + i * 18); g.textAlign = 'right'; g.fillStyle = C.cross; g.fillText(q[1], bx + w - 12, by + 15 + i * 18); }); }
    return !!go;
  }
  const lp = loop(cv, draw), move = e => { const r = cv.getBoundingClientRect(); ptr = [e.clientX - r.left, e.clientY - r.top]; lp.kick(); }, out = () => { ptr = null; lp.kick(); }, ro = new ResizeObserver(() => lp.kick()), again = { redraw: () => { CC = null; lp.kick(); } };
  cv.addEventListener('pointermove', move); cv.addEventListener('pointerdown', move); cv.addEventListener('pointerleave', out); cv.addEventListener('pointercancel', out); ro.observe(cv); CH.add(again);
  return { set, end: () => { CH.delete(again); ro.disconnect(); lp.end(); } };
}
