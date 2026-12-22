/* 20.1.1.67 — ProChart : graphique de marché interactif (canvas 2D, sans dépendance), commun au Spot, au détail d'un actif et au portefeuille.
   Doigt : glisser = remonter le temps (avec élan), deux doigts = zoom, appui = bougie touchée, appui long puis glisser = lecture, double appui = présent.
   Souris : survol, glisser, molette. Clavier : flèches, + / −, Début, Fin, Échap.
   Rien n'est redessiné tant que rien ne change ; aucune lecture de mise en page par image ; « mouvement réduit » respecté. */
const ProChart = (() => {
  const DAY = 864e5, MONTH = 30 * DAY, STEPS = [6e4, 3e5, 6e5, 9e5, 18e5, 36e5, 72e5, 108e5, 144e5, 216e5, 432e5, DAY, 2 * DAY, 4 * DAY, 7 * DAY, 14 * DAY, MONTH, 2 * MONTH, 3 * MONTH, 6 * MONTH, 12 * MONTH, 24 * MONTH];
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, out = k => 1 - Math.pow(1 - k, 3);
  /* écart « rond » (1, 2, 2,5 ou 5 × 10ⁿ) entre deux graduations */
  function nice(x){ const p = Math.pow(10, Math.floor(Math.log10(x))), k = x / p; return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 2.5 ? 2.5 : k <= 5 ? 5 : 10) * p; }
  const decimals = s => { let d = 0; while (d < 8 && Math.abs(Math.round(s * Math.pow(10, d)) - s * Math.pow(10, d)) > 1e-6) d++; return d; };
  /* numéro du créneau local (heure, jour, semaine, mois…) qui contient t */
  function slot(t, step){
    const d = new Date(t);
    if (step >= MONTH) return Math.floor((d.getFullYear() * 12 + d.getMonth()) / Math.round(step / MONTH));
    const l = t - d.getTimezoneOffset() * 6e4;
    return Math.floor((step % (7 * DAY) === 0 ? l + 3 * DAY : l) / step);
  }
  function clock(locale){
    const f = o => new Intl.DateTimeFormat(locale || undefined, o), hm = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, dm = { day: 'numeric', month: 'short' };
    const F = { h: f(hm), d: f(dm), m: f({ month: 'short' }), y: f({ year: 'numeric' }), full: f(Object.assign({}, dm, hm)), date: f(Object.assign({ year: 'numeric' }, dm)) };
    return (t, k) => F[k].format(t);
  }
  const COLORS = { pos: '#0E9F6E', neg: '#E5484D', ink: '#5B6478', grid: 'rgba(20,30,60,.07)', hair: 'rgba(20,30,60,.42)', tag: '#FFFFFF', cross: '#1B2338', crossInk: '#FFFFFF', surface: '#FFFFFF', ma: ['#D97706', '#A855F7', '#0891B2'] };

  function create(cv, opt){
    const o = Object.assign({ type: 'candle', step: 36e5, bars: 60, minBars: 8, maxBars: 400, pad: 2, axisX: true, axisY: true, vol: false, ma: [], fit: false, scrub: false, marks: true,
      font: '600 10.5px -apple-system, BlinkMacSystemFont, Inter, system-ui, sans-serif', fmt: (v, d) => v.toFixed(d == null ? 2 : d) }, opt || {});
    const g = cv.getContext('2d'), when = o.time || clock(o.locale), off = new AbortController(), sig = { signal: off.signal }, act = { signal: off.signal, passive: false };
    const still = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch(e){ return false; } };
    let D = [], MA = [], type = o.type, W = 0, H = 0, dpr = 1, pr = o.axisY ? 52 : o.edge || 0, left = 0, bars = o.bars, lo = 0, hi = 1, vm = 1, hover = null, pinned = false, dead = false;
    if (!cv.hasAttribute('tabindex')) cv.tabIndex = 0;          /* le clavier fait tout ce que fait le doigt */
    let raf = 0, prev = 0, soft = false, show = 1, glide = null, fling = 0, wasEnd = null, busy = false, spent = false, waitTill = 0, turn = 0;
    const plot = () => Math.max(1, W - pr), bw = () => plot() / bars, X = i => (i + .5 - left) * bw(), pad = () => o.fit ? 0 : o.pad;
    const need = () => { if (!raf && !dead) raf = requestAnimationFrame(frame); };

    /* ---- vue ---- */
    const most = () => o.fit ? Math.max(2, D.length) : clamp(Math.max(o.bars, D.length + o.pad), o.bars, o.maxBars);
    function bound(){
      bars = clamp(bars, Math.min(o.minBars, most()), most());
      const n = D.length, rest = n + pad() - bars;
      left = clamp(left, Math.min(rest, o.fit ? 0 : -bars * .12), Math.max(rest, o.fit ? rest : n - bars * .7));
    }
    const atEnd = () => left + bars >= D.length - .05;
    const home = () => { bars = o.fit ? Math.max(2, D.length) : o.bars; return { bars, left: D.length + pad() - bars }; };
    function to(l, b, now){                                    /* mène la vue à (l, b) en douceur, ou d'un coup */
      const v = { l: left, b: bars }; left = l; bars = b; bound(); const T = { l: left, b: bars };
      fling = 0; soft = true;
      if (now || still()){ glide = null; soft = false; } else { left = v.l; bars = v.b; glide = { a: v, b: T, t: 0 }; }
      need();
    }
    function zoom(px, k, now){                                 /* zoom k autour de l'abscisse px : la bougie sous le doigt ne bouge pas */
      const V = glide ? glide.b : { l: left, b: bars }, i = V.l + px / plot() * V.b, b = clamp(V.b / k, Math.min(o.minBars, most()), most());
      to(i - px / plot() * b, b, now);
    }
    function edge(){ const e = atEnd(); if (e !== wasEnd){ wasEnd = e; if (o.onEdge) o.onEdge(e); } }

    /* ---- données ---- */
    function averages(){ MA = o.ma.map(p => { let s = 0; return D.map((x, i) => { s += x.c; if (i >= p) s -= D[i - p].c; return i >= p - 1 ? s / p : null; }); }); }
    const find = t => { let a = 0, b = D.length - 1; while (a <= b){ const m = (a + b) >> 1; if (D[m].t === t) return m; if (D[m].t < t) a = m + 1; else b = m - 1; } return Math.min(a, D.length - 1); };
    function set(rows, keep, calm){                            /* keep : mêmes bougies rafraîchies, la vue reste sur la même heure ; calm : sans l'apparition */
      if (!keep) turn++;
      const mid = keep && D.length && !atEnd() ? D[clamp(Math.round(left), 0, D.length - 1)].t : null, fix = left - Math.round(left), gap = D.length - left, at = hover && D[hover.i] ? D[hover.i].t : null;
      const had = keep && D.length > 0; D = rows || []; averages(); spent = false; busy = false;
      if (had && D.length){ left = mid != null ? find(mid) + fix : D.length - gap; if (o.fit) left = D.length - bars; if (at != null) hover.i = find(at); }
      else { Object.assign({}, home()); left = D.length + pad() - bars; glide = null; fling = 0; if (hover) aim(null); show = D.length && !calm && !still() ? 0 : 1; }
      bound(); soft = false; need();
    }
    function tick(k){                                          /* bougie en cours : mise à jour, ou bougie suivante */
      const L = D[D.length - 1]; if (!L || !k || k.t < L.t) return;
      if (k.t === L.t) Object.assign(L, k);
      else { const e = atEnd(); D.push(k); if (e && !o.fit){ left++; if (glide){ glide.a.l++; glide.b.l++; } if (drag) drag.left++; } else if (o.fit){ D.shift(); } }
      const i = D.length - 1; if (o.fit && k.t !== L.t) averages(); else MA.forEach((m, j) => { const p = o.ma[j]; if (i < p - 1){ m[i] = null; return; } let s = 0; for (let q = i - p + 1; q <= i; q++) s += D[q].c; m[i] = s / p; });
      if (hover && hover.i === i && o.onHover) o.onHover(D[i], i);
      need();
    }
    function older(){                                          /* moins d'un écran avant le début : on charge la suite */
      if (!o.more || busy || spent || !D.length || left > bars || Date.now() < waitTill) return;
      busy = true; const first = D[0].t, mine = turn;
      Promise.resolve(o.more(first)).then(r => {
        if (mine !== turn) return; busy = false; if (dead || !D.length || D[0].t !== first) return;
        const a = (r || []).filter(x => x.t < first); if (!a.length){ spent = true; bound(); return need(); }
        D = a.concat(D); const k = a.length; left += k; if (glide){ glide.a.l += k; glide.b.l += k; } if (drag) drag.left += k; if (hover) hover.i += k; averages(); need();
      }).catch(() => { if (mine !== turn) return; busy = false; waitTill = Date.now() + 4000; });
    }

    /* ---- dessin ---- */
    function range(){
      const n = D.length, a = clamp(Math.floor(left), 0, n - 1), b = clamp(Math.ceil(left + bars) - 1, 0, n - 1), line = type === 'line'; let l = Infinity, h = -Infinity, v = 0, il = a, ih = a;
      for (let i = a; i <= b; i++){ const x = D[i], p = line ? x.c : x.l, q = line ? x.c : x.h; if (p < l){ l = p; il = i; } if (q > h){ h = q; ih = i; } if (x.v > v) v = x.v; }
      const m = (h - l) * .07 || h * .0015 || 1; return { a, b, l: l - m, h: h + m, v: v || 1, il, ih };
    }
    function frame(now){
      raf = 0; if (dead || !W || !H) return;
      const dt = prev ? Math.max(1, now - prev) : 16; let more = false; prev = now;          /* temps réel : un appareil lent saute des images, il ne ralentit pas le mouvement */
      if (glide){ glide.t += dt; const k = Math.min(1, glide.t / 260), e = out(k); left = glide.a.l + (glide.b.l - glide.a.l) * e; bars = glide.a.b + (glide.b.b - glide.a.b) * e; if (k < 1) more = true; else { left = glide.b.l; bars = glide.b.b; glide = null; } }
      else if (fling){ const l = left, q = Math.exp(-dt / 320); left -= fling * 320 * (1 - q) / bw(); fling *= q; bound(); if (Math.abs(fling) < .015 || Math.abs(left - l) < 1e-4) fling = 0; else more = true; }
      if (show < 1){ show = Math.min(1, show + dt / 520); more = more || show < 1; }
      if (D.length){
        const T = range();
        if (soft && !still()){                                 /* l'échelle des prix suit en douceur pendant un geste, jamais sur un simple cours en direct */
          const k = 1 - Math.exp(-dt / 45); lo += (T.l - lo) * k; hi += (T.h - hi) * k; vm += (T.v - vm) * k;
          if (Math.abs(T.l - lo) + Math.abs(T.h - hi) > (T.h - T.l) * .003) more = true; else { lo = T.l; hi = T.h; vm = T.v; if (!drag && !more) soft = false; }
        } else { lo = T.l; hi = T.h; vm = T.v; }
        paint(T); edge(); older();
      } else { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); if (dot) dot.style.opacity = 0; }
      if (more) need(); else prev = 0;
    }
    const dot = o.dot || null;
    function paint(T){
      const C = Object.assign({}, COLORS, o.colors ? o.colors() : null), n = D.length, line = type === 'line', last = D[n - 1];
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.direction = 'ltr'; g.font = o.font; g.textBaseline = 'middle'; g.textAlign = 'left';
      const ax = o.axisX ? 22 : 0, vh = o.vol ? Math.round((H - ax) * .17) : 0, top = o.marks ? 16 : 8, vb = H - ax, bot = vb - vh - (vh ? 10 : o.marks ? 14 : 6);
      /* graduations rondes : au moins 46 px entre deux */
      const st = o.axisY ? nice((hi - lo) / Math.max(2, Math.floor((bot - top) / 42))) : 0, dec = st ? decimals(st) : 0;
      if (o.axisY){ const w = Math.ceil(Math.max(g.measureText(o.fmt(last.c)).width, g.measureText(o.fmt(hi, dec)).width) + 15); if (w > pr || w < pr - 9) pr = w; }
      const P = W - pr, w = P / bars, Y = v => top + (hi - v) / (hi - lo) * (bot - top), px = v => Math.round(v * dpr) / dpr, h1 = Math.max(1, Math.floor(dpr)) / dpr, x = i => (i + .5 - left) * w;
      const text = (s, a, b, c) => { g.fillStyle = c; g.fillText(s, a, b); }, date = o.rtl ? (s, a, b, c) => { g.direction = 'rtl'; text(s, a, b, c); g.direction = 'ltr'; } : text, bar = (a, b, c, d) => g.fillRect(px(a), px(b), c, d);
      const trend = last.c >= (line ? D[T.a].c : last.o) ? C.pos : C.neg, ly = Y(last.c), inY = ly >= top - 8 && ly <= bot + 8;
      const aimed = hover && D[hover.i] ? D[hover.i] : null, hx = aimed ? x(hover.i) : 0, seen = aimed && hx >= 0 && hx <= P, hy = seen ? (hover.y == null || line ? Y(aimed.c) : clamp(hover.y, top - 6, bot + 4)) : -99;
      let ht = null; if (seen && ax){ const s = when(aimed.t, o.step >= DAY ? 'date' : 'full'), tw = g.measureText(s).width + 14; ht = { s, w: tw, l: clamp(hx - tw / 2, 1, P - tw - 1) }; }
      if (st) for (let v = Math.ceil(lo / st) * st; v < hi; v += st){ const y = Y(v); if (y > bot + 2 || y < top - 4) continue; g.fillStyle = C.grid; bar(0, y, P, h1); if ((!inY || Math.abs(y - ly) > 15) && Math.abs(y - hy) > 15) text(o.fmt(v, dec), P + 7, y + .5, C.ink); }
      /* heures : première bougie de chaque créneau rond */
      if (ax){
        const s = STEPS.find(q => q / o.step * w >= 52) || STEPS[STEPS.length - 1], long = s >= DAY; let day = null, edgeX = -1;
        for (let i = Math.max(1, T.a); i <= T.b; i++){
          if (slot(D[i].t, s) === slot(D[i - 1].t, s)) continue;
          const d0 = slot(D[i].t, DAY), y1 = s >= MONTH, jan = y1 && new Date(D[i].t).getMonth() === 0, k = y1 ? (jan || s >= 12 * MONTH ? 'y' : 'm') : long || (day !== null && d0 !== day) ? 'd' : 'h'; day = d0;
          const lab = when(D[i].t, k), lw = g.measureText(lab).width, cx = x(i); g.fillStyle = C.grid; bar(cx, top - 6, h1, vb - top + 6);
          if (cx - lw / 2 < edgeX + 8 || cx + lw / 2 > P || cx - lw / 2 < 0 || (ht && cx + lw / 2 > ht.l - 5 && cx - lw / 2 < ht.l + ht.w + 5)) continue; date(lab, cx - lw / 2, H - ax / 2 + 1, C.ink); edgeX = cx + lw / 2;
        }
      }
      g.save(); g.beginPath(); g.rect(0, 0, P * out(show), vb + 1); g.clip();
      const thin = Math.max(1, Math.floor(dpr)); let body = Math.max(thin, Math.floor(w * dpr * .7)); if ((body - thin) % 2) body += body + 1 <= w * dpr - 1 ? 1 : -1; if (body < thin) body = thin;
      const L = i => Math.round(x(i) * dpr - thin / 2), side = (up, f) => { g.beginPath(); for (let i = T.a; i <= T.b; i++) if ((D[i].c >= D[i].o) === up) f(D[i], L(i)); g.fillStyle = up ? C.pos : C.neg; g.fill(); };
      if (vh){ g.globalAlpha = .26; [true, false].forEach(u => side(u, (k, l) => { const q = Math.max(1, (k.v || 0) / vm * vh); g.rect((l - (body - thin) / 2) / dpr, px(vb - q), body / dpr, vb - px(vb - q)); })); g.globalAlpha = 1; }
      if (line){
        const a = Math.max(0, T.a - 1), b = Math.min(n - 1, T.b + 1), tr = () => { g.beginPath(); for (let i = a; i <= b; i++) i === a ? g.moveTo(x(i), Y(D[i].c)) : g.lineTo(x(i), Y(D[i].c)); };
        tr(); g.lineTo(x(b), bot + 4); g.lineTo(x(a), bot + 4); g.closePath(); const f = g.createLinearGradient(0, top, 0, bot + 4), tone = C.line || trend; f.addColorStop(0, fade(tone, .26)); f.addColorStop(1, fade(tone, 0)); g.fillStyle = f; g.fill();
        tr(); g.strokeStyle = tone; g.lineWidth = 2.6; g.lineJoin = 'round'; g.lineCap = 'round';
        /* 20.1.1.75 : la courbe est détachée du fond par son ombre portée (relief des graphiques) */
        g.save(); g.shadowColor = fade(tone, .34); g.shadowBlur = 9 * dpr; g.shadowOffsetY = 6 * dpr; g.stroke(); g.restore();
      } else [true, false].forEach(u => side(u, (k, l) => {
        const yh = px(Y(k.h)), yl = px(Y(k.l)), y1 = px(Y(Math.max(k.o, k.c))), y2 = Math.max(y1 + h1, px(Y(Math.min(k.o, k.c)))), W1 = body / dpr;
        if (yl > yh) g.rect(l / dpr, yh, thin / dpr, yl - yh);
        if (body > thin){ const l1 = (l - (body - thin) / 2) / dpr; W1 >= 6 && y2 - y1 >= 4 && g.roundRect ? g.roundRect(l1, y1, W1, y2 - y1, 1.5) : g.rect(l1, y1, W1, y2 - y1); }
      }));
      MA.forEach((m, j) => { g.beginPath(); let on = false; for (let i = Math.max(0, T.a - 1); i <= Math.min(n - 1, T.b + 1); i++){ if (m[i] == null) continue; on ? g.lineTo(x(i), Y(m[i])) : g.moveTo(x(i), Y(m[i])); on = true; } g.strokeStyle = C.ma[maColor(j)]; g.lineWidth = 1.5; g.lineJoin = 'round'; g.stroke(); });
      g.restore();
      /* plus haut et plus bas à l'écran */
      if (o.marks && show === 1 && T.b - T.a > 4) [[T.ih, line ? D[T.ih].c : D[T.ih].h, -1], [T.il, line ? D[T.il].c : D[T.il].l, 1]].forEach(m => {
        const cx = x(m[0]), y = Y(m[1]) + m[2] * 7, s = o.fmt(m[1]), r = cx < P / 2, tw = g.measureText(s).width; if (cx < 0 || cx > P) return;
        g.fillStyle = C.ink; bar(r ? cx : cx - 12, y, 12, h1); text(s, r ? cx + 16 : cx - 16 - tw, y + .5, C.ink); });
      /* dernier cours */
      if (o.axisY){
        const y = clamp(ly, top - 6, bot + 6), s = o.fmt(last.c); if (inY){ g.fillStyle = trend; for (let q = 0; q < P; q += 6) bar(q, ly, 3, h1); }
        g.fillStyle = trend; box(P + 1, y - 9, pr - 2, 18, 5); text(s, P + 7, y + .5, C.tag);
      }
      if (dot){ const cx = x(n - 1), v = show === 1 && cx >= 0 && cx <= P + 1; dot.style.transform = 'translate(' + cx.toFixed(2) + 'px,' + ly.toFixed(2) + 'px)'; dot.style.opacity = v && !hover ? 1 : 0; }
      /* bougie visée */
      if (seen){
        g.fillStyle = C.hair; for (let q = 0; q < vb; q += 6) bar(hx, q, h1, 3); if (o.axisY) for (let q = 0; q < P; q += 6) bar(q, hy, 3, h1);
        if (line){ const cy = Y(aimed.c); g.beginPath(); g.arc(hx, cy, 6.5, 0, 7); g.fillStyle = C.surface; g.fill(); g.beginPath(); g.arc(hx, cy, 4.5, 0, 7); g.fillStyle = C.line || trend; g.fill(); }
        if (o.axisY){ g.fillStyle = C.cross; box(P + 1, hy - 9, pr - 2, 18, 5); text(o.fmt(line ? aimed.c : hi - (hy - top) / (bot - top) * (hi - lo)), P + 7, hy + .5, C.crossInk); }
        if (ht){ g.fillStyle = C.cross; box(ht.l, H - ax + 2, ht.w, 18, 5); date(ht.s, ht.l + 7, H - ax / 2 + .5, C.crossInk); }
      }
    }
    const maColor = j => (o.maSlots ? o.maSlots[j] : j) % 3;
    const memo = {}; function fade(c, a){ const k = c + a; if (memo[k]) return memo[k]; let m = /^#([0-9a-f]{6})$/i.exec(c); if (m){ const v = parseInt(m[1], 16); return (memo[k] = 'rgba(' + (v >> 16) + ',' + (v >> 8 & 255) + ',' + (v & 255) + ',' + a + ')'); } m = /^rgba?\(([^)]+)\)$/.exec(c); return (memo[k] = m ? 'rgba(' + m[1].split(/[ ,/]+/).filter(Boolean).slice(0, 3).join(',') + ',' + a + ')' : c); }
    function box(x, y, w, h, r){ g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); g.fill(); }

    /* ---- gestes ---- */
    let drag = null, pinch = null, long = 0, tapT = 0, tapX = 0, tapY = 0, rect = null, pageWheel = 0, press = 0; const pts = new Map();
    const at = e => { if (!rect) rect = cv.getBoundingClientRect(); return [e.clientX - rect.left, e.clientY - rect.top]; };
    function aim(i, y){
      if (i != null && D.length){ i = clamp(i, 0, D.length - 1); const same = hover && hover.i === i; hover = { i, y }; if (!same && o.onHover) o.onHover(D[i], i); }
      else if (hover){ hover = null; pinned = false; if (o.onHover) o.onHover(null, -1); }
      need();
    }
    const under = x => Math.floor(left + clamp(x, 0, plot() - .01) / bw());
    const down = e => {
      if (e.pointerType === 'mouse' && e.button) return;
      rect = null; const p = at(e); pts.set(e.pointerId, p); if (glide){ glide = null; } fling = 0; try { cv.setPointerCapture(e.pointerId); } catch(x){}
      if (pts.size === 2){ clearTimeout(long); const [a, b] = [...pts.values()]; drag = null; aim(null); pinch = { d: Math.max(12, Math.hypot(a[0] - b[0], a[1] - b[1])), i: left + (a[0] + b[0]) / 2 / bw(), b: bars }; soft = true; return; }
      if (pts.size > 2) return;
      press = performance.now(); drag = { x: p[0], y: p[1], left, mode: '', touch: e.pointerType !== 'mouse', log: [[press, p[0]]] };
      if (drag.touch && o.scrub){ drag.mode = 'read'; aim(under(p[0]), p[1]); }
      else if (drag.touch){ const d = drag; long = setTimeout(() => { if (drag === d && !d.mode){ d.mode = 'read'; pinned = true; aim(under(d.x), d.y); if (o.onLong) o.onLong(); } }, 280); }
    };
    const move = e => {
      const held = pts.has(e.pointerId);
      if (!held){ if (e.pointerType === 'mouse' && !pinned){ const p = at(e); aim(p[0] <= plot() ? under(p[0]) : null, p[1]); } return; }
      const p = at(e); pts.set(e.pointerId, p);
      if (pinch && pts.size >= 2){ const [a, b] = [...pts.values()], d = Math.max(12, Math.hypot(a[0] - b[0], a[1] - b[1])), m = (a[0] + b[0]) / 2; bars = pinch.b * pinch.d / d; bound(); left = pinch.i - m / bw(); bound(); need(); return; }
      if (!drag) return;
      const dx = p[0] - drag.x, dy = p[1] - drag.y;
      if (!drag.mode && Math.hypot(dx, dy) > (drag.touch ? 7 : 3)){
        clearTimeout(long); if (drag.touch && Math.abs(dy) > Math.abs(dx)){ drag.mode = 'page'; return; }                  /* vers le haut ou le bas : c'est la page qui défile */
        drag.mode = 'pan'; soft = true; drag.x += Math.sign(dx) * (drag.touch ? Math.min(7, Math.abs(dx)) : 0); aim(null); cv.classList.add('grab'); }
      if (drag.mode === 'pan'){ left = drag.left - (p[0] - drag.x) / bw(); bound(); const t = performance.now(); drag.log.push([t, p[0]]); while (drag.log.length > 2 && t - drag.log[0][0] > 90) drag.log.shift(); need(); }
      else if (drag.mode === 'read') aim(under(p[0]), p[1]);
    };
    const up = e => {
      if (!pts.delete(e.pointerId)) return;
      clearTimeout(long); cv.classList.remove('grab');
      if (pinch){ if (pts.size < 2) pinch = null; if (pts.size === 1){ const p = [...pts.values()][0]; drag = { x: p[0], y: p[1], left, mode: 'pan', touch: true, log: [[performance.now(), p[0]]] }; } return; }
      const d = drag; drag = null; if (!d) return; const p = at(e), t = performance.now();
      if (d.mode === 'pan'){ const a = d.log[0], q = d.log[d.log.length - 1], v = t - q[0] < 60 && q[0] > a[0] ? (q[1] - a[1]) / (q[0] - a[0]) : 0; if (Math.abs(v) > .12 && !still()) fling = clamp(v, -3.5, 3.5); need(); return; }
      if (d.mode === 'read'){ if (o.scrub || !d.touch) aim(null); return; }
      if (!d.touch || t - press > 280) return;
      if (t - tapT < 320 && Math.hypot(p[0] - tapX, p[1] - tapY) < 26){ tapT = 0; aim(null); reset(); return; }        /* double appui */
      tapT = t; tapX = p[0]; tapY = p[1];
      const i = under(p[0]); if (pinned || i >= D.length) aim(null); else { pinned = true; aim(i, p[1]); }
    };
    const lost = e => { if (pts.delete(e.pointerId)){ clearTimeout(long); cv.classList.remove('grab'); if (drag && drag.mode === 'read' && o.scrub) aim(null); drag = pinch = null; need(); } };   /* la page a pris le geste (défilement vertical) */
    cv.addEventListener('pointerdown', down, sig); cv.addEventListener('pointermove', move, sig); cv.addEventListener('pointerup', up, sig); cv.addEventListener('pointercancel', lost, sig);
    cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !pts.size){ pinned = false; aim(null); } rect = null; }, sig);
    cv.addEventListener('touchmove', e => { if ((pinch || (drag && drag.mode && drag.mode !== 'page')) && e.cancelable) e.preventDefault(); }, act);
    cv.addEventListener('contextmenu', e => { if (e.pointerType !== 'mouse') e.preventDefault(); }, sig);
    cv.addEventListener('dblclick', () => { if (performance.now() - tapT > 400) reset(); }, sig);
    addEventListener('wheel', e => { if (!cv.contains(e.target)) pageWheel = performance.now(); }, { signal: off.signal, passive: true, capture: true });
    addEventListener('scroll', () => { rect = null; }, { signal: off.signal, passive: true, capture: true });
    cv.addEventListener('wheel', e => {
      const t = performance.now(); if (!e.ctrlKey && t - pageWheel < 350){ pageWheel = t; return; }                    /* la page défilait déjà : on la laisse finir */
      e.preventDefault(); rect = null; const u = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 300 : 1, dx = e.deltaX * u, dy = e.deltaY * u, x = clamp(at(e)[0], 0, plot()); fling = 0; soft = true;
      if (Math.abs(dx) > Math.abs(dy)){ glide = null; left += dx / bw(); bound(); need(); } else zoom(x, Math.exp(-clamp(dy, -240, 240) * (e.ctrlKey ? .012 : .0018)));
    }, act);
    cv.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || !D.length) return; const k = e.key, n = D.length;
      if (k === 'ArrowLeft' || k === 'ArrowRight'){ const s = (k === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 10 : 1), i = clamp(hover ? hover.i + s : n - 1, 0, n - 1); pinned = true; aim(i, null); if (i < left + 1) to(i - bars * .3, bars); else if (i > left + bars - 1) to(i - bars * .7, bars); }
      else if (k === '+' || k === '=') zoom(plot(), 1.35); else if (k === '-' || k === '_') zoom(plot(), 1 / 1.35);
      else if (k === 'Home') to(0, bars); else if (k === 'End') toEnd(); else if (k === '0') reset(); else if (k === 'Escape' && hover) aim(null); else return;
      e.preventDefault(); e.stopPropagation();
    }, sig);
    cv.addEventListener('blur', () => { if (pinned) aim(null); }, sig);

    function toEnd(now){ to(D.length + pad() - bars, bars, now); }
    function reset(now){ const b = o.fit ? Math.max(2, D.length) : o.bars; to(D.length + pad() - b, b, now); }
    function resize(w, h){
      const d = Math.min(3, window.devicePixelRatio || 1); w = Math.round(w); h = Math.round(h); if (!w || !h || (w === W && h === H && d === dpr)) return;
      const keep = W && !o.fit ? bars * (w - pr) / plot() : bars, r = left + bars; W = w; H = h; dpr = d; cv.width = Math.round(w * d); cv.height = Math.round(h * d); rect = null;
      if (D.length){ bars = clamp(keep, Math.min(o.minBars, most()), most()); left = r - bars; bound(); } need();
    }
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(es => { const r = es[es.length - 1].contentRect; resize(r.width, r.height); }) : null;
    if (ro) ro.observe(cv); else addEventListener('resize', () => resize(cv.clientWidth, cv.clientHeight), sig);
    resize(cv.clientWidth, cv.clientHeight);

    const api = { set, tick, toEnd, reset, zoom: k => zoom(plot(), k), redraw: need, data: () => D, maAt: i => MA.map(m => m[i]), clear: () => aim(null),
      type(t){ if (t && t !== type){ type = t; soft = false; need(); } return type; },
      ma(list, slots){ o.ma = list; o.maSlots = slots; averages(); need(); },
      set_(k, v){ o[k] = v; need(); },
      view: () => ({ n: D.length, left, bars, bw: bw(), lo, hi, atEnd: atEnd(), hover: hover ? hover.i : null, type, last: D.length ? D[D.length - 1].c : null, busy }),
      destroy(){ dead = true; cancelAnimationFrame(raf); clearTimeout(long); off.abort(); if (ro) ro.disconnect(); if (cv.__pc === api) cv.__pc = null; } };
    cv.__pc = api; return api;
  }
  return { create, nice, slot };
})();
if (typeof window !== 'undefined') window.ProChart = ProChart;
