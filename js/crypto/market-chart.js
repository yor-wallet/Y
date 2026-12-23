/* 20.1.1.67 — MarketChart : habille le moteur ProChart (js/crypto/pro-chart.js) pour l'application — couleurs du thème, police, chiffres
   et dates de la langue, plein écran — et fournit la courbe « d'une période » du détail d'un actif et du portefeuille.
   Aucune donnée n'est fabriquée ici : tout vient des bougies et des cours reçus. */
const MarketChart = (() => {
  const root = document.documentElement, alive = new Set(), DAY = 864e5;
  const locale = () => LANG === 'ar' ? 'ar-OM-u-nu-latn' : LANG === 'fr' ? 'fr-FR' : 'en-GB';
  const put = (el, v) => { if (el && el.textContent !== v) el.textContent = v; };

  /* couleurs lues une fois par thème (jour / nuit), jamais à chaque image */
  let pal = null, key = '';
  function colors(){
    const dark = root.getAttribute('data-theme') !== 'light', k = dark + '|' + (root.getAttribute('data-tone') || '');
    if (!pal || k !== key){
      key = k; const s = getComputedStyle(root), v = (n, d) => s.getPropertyValue(n).trim() || d;
      pal = { pos: v('--n-up', '#056347'), neg: v('--n-down', '#B91C38'), ink: v('--n-t3', '#52628C'), grid: v('--n-line', 'rgba(15,26,51,.08)'), hair: dark ? 'rgba(243,246,252,.46)' : 'rgba(15,26,51,.42)',
        tag: dark ? '#05130E' : '#FFFFFF', cross: v('--n-t1', '#07143A'), crossInk: v('--n-s1', '#FFFFFF'), surface: v('--n-s1', '#FFFFFF'), ma: ['#D97706', '#7B61FF', v('--n-t2', '#5B6478')] };
    }
    return pal;
  }
  new MutationObserver(() => alive.forEach(c => c.redraw())).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-tone'] });

  /* un graphique : la police est celle du bloc qui le contient (en arabe : chiffres arabes), relue quand elle est chargée */
  function make(cv, o){
    const ar = LANG === 'ar', font = '600 ' + (ar ? 11.5 : 10.5) + 'px ' + getComputedStyle(cv.parentElement).fontFamily;
    const c = ProChart.create(cv, Object.assign({ locale: locale(), rtl: ar, font, colors, onLong: () => { try { UIKit.haptic('tap'); } catch(e){} } }, o)), end = c.destroy;
    alive.add(c); c.destroy = () => { alive.delete(c); end(); };
    try { if (document.fonts && document.fonts.load) document.fonts.load(font, '0123456789.,%').then(() => { if (alive.has(c)) c.redraw(); }).catch(() => {}); } catch(e){}
    return c;
  }

  /* dates d'une bougie et d'une période, dans la langue */
  const F = {}, fmt = (n, o) => { const k = LANG + n; return F[k] || (F[k] = new Intl.DateTimeFormat(locale(), o)); };
  const HM = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, DM = { day: 'numeric', month: 'short' };
  const when = (t, step) => step >= DAY ? fmt('d', Object.assign({ year: 'numeric' }, DM)).format(t) : fmt('f', Object.assign({}, DM, HM)).format(t);
  function span(a, b, step){
    const f = step >= DAY ? fmt('d', Object.assign({ year: 'numeric' }, DM)) : new Date(a).toDateString() === new Date(b).toDateString() ? fmt('h', HM) : fmt('m', DM);
    try { return f.formatRange(a, b); } catch(e){ return f.format(a) + ' – ' + f.format(b); }
  }

  /* ---------- courbe d'une période : le doigt lit une valeur, sa date et l'écart depuis le début ; le point du bout suit le cours ----------
     o = { label, fmt(v), delta: écrire aussi l'écart en valeur, stale(): des points manquent, relire la série } */
  function line(host, o){
    host.innerHTML = '<div class="mc-read"><b class="mc-a ltr"></b><em class="mc-p ltr"></em><span class="mc-d"></span></div>' +
      '<div class="mc-cv ltr" dir="ltr"><canvas role="slider" tabindex="0" aria-label="' + escapeHtml(o.label) + '"></canvas><i class="mc-dot" aria-hidden="true"></i></div>';
    const q = s => host.querySelector(s), A = q('.mc-a'), P = q('.mc-p'), T = q('.mc-d'), dot = q('.mc-dot'), cv = q('canvas');
    let step = 36e5, skew = 0, asked = 0;
    const c = make(cv, { type: 'line', fit: true, scrub: true, axisY: false, edge: 9, dot, fmt: o.fmt, onHover: read });
    function read(k, i){
      const D = c.data(), n = D.length; if (!n) return;
      const a = D[0].c, z = k || D[n - 1], d = z.c - a, r = a > 0 ? d / a * 100 : 0;
      put(A, k ? o.fmt(z.c) : o.delta ? (d < 0 ? '−' : '+') + o.fmt(Math.abs(d)) : ''); put(P, omxPct(r));
      P.classList.toggle('up', r >= 0); P.classList.toggle('down', r < 0); if (!k) dot.classList.toggle('down', d < 0); put(T, k ? when(z.t, step) : span(D[0].t, z.t, step)); host.classList.toggle('scrub', !!k);
      if (k){ cv.setAttribute('aria-valuemax', n - 1); cv.setAttribute('aria-valuenow', i); cv.setAttribute('aria-valuetext', when(z.t, step) + ' · ' + o.fmt(z.c)); }
    }
    return { chart: c, get empty(){ return !c.data().length; },
      set(rows, st, calm){
        step = st; c.set_('step', st); c.set(rows.map(x => Object.assign({ o: x.c, h: x.c, l: x.c, v: 0 }, x)), false, calm);
        const L = rows[rows.length - 1], now = Date.now(); skew = !L || (now >= L.t && now < L.t + st) ? 0 : L.t - now;          /* horloge du téléphone fausse : on suit celle du marché */
        cv.setAttribute('aria-valuemin', 0); cv.setAttribute('aria-valuemax', Math.max(0, rows.length - 1)); cv.setAttribute('aria-valuenow', Math.max(0, rows.length - 1)); read();
      },
      live(p){                                                 /* le cours en direct prolonge la courbe */
        const D = c.data(), L = D[D.length - 1]; if (!L || !(p > 0)) return;
        const t = Math.floor((Date.now() + skew) / step) * step, v = c.view();
        if (t > L.t + step){ if (o.stale && Date.now() - asked > 15000){ asked = Date.now(); o.stale(); } return; }
        if (t <= L.t && p === L.c) return;
        c.tick(t > L.t ? { t, o: p, h: p, l: p, c: p, v: 0 } : { t: L.t, c: p, h: Math.max(L.h, p), l: Math.min(L.l, p) });
        if (v.hover == null) read();
      },
      destroy(){ c.destroy(); } };
  }

  /* ---------- plein écran : la même carte (même zoom, même direct) passe au-dessus de tout ; Échap, retour et bouton la remettent à sa place ---------- */
  function expand(card, done){
    const hole = document.createElement('div'); hole.style.height = card.offsetHeight + 'px';
    const close = R.overlay.open('<div class="mc-full"></div>', { kind: 'modal', onClose(){
      ov.style.display = 'none'; card.classList.remove('is-full'); if (hole.parentNode) hole.replaceWith(card); if (done) done();
      try { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) card.animate([{ opacity: .35 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }); } catch(e){}
    } });
    const l = document.querySelectorAll('#ov-root > .ov'), ov = l[l.length - 1]; ov.classList.add('mc-ov');
    const p = ov.querySelector('.ov-panel'); p.setAttribute('aria-label', card.getAttribute('aria-label') || '');
    card.replaceWith(hole); ov.querySelector('.mc-full').appendChild(card); card.classList.add('is-full');
    return close;
  }
  return { make, line, expand, when, put, colors };
})();
