'use strict';
/* ============================================================
   Les graphiques de la personne : la valeur de ses actifs dans le temps, ce qui a fait bouger son solde, où est sa valeur,
   ce qui est entré et sorti. Tout vient de ses soldes, de ses opérations confirmées et des cours en direct ; sans donnée, un bloc
   ne s'affiche pas. Le dessin des colonnes est celui de Tartaros (/tartaros/draw.js), chargé quand le bloc approche de l'écran.
   ============================================================ */
const SPANS = () => [['1', L('24h', '24 h', '24 ساعة'), '15m', 96, L('in 24 hours', 'en 24 heures', 'خلال 24 ساعة')], ['7', L('7d', '7 j', '7 أيام'), '1h', 168, L('in 7 days', 'en 7 jours', 'خلال 7 أيام')], ['30', L('30d', '30 j', '30 يوماً'), '4h', 180, L('in 30 days', 'en 30 jours', 'خلال 30 يوماً')], ['90', L('90d', '90 j', '90 يوماً'), '1d', 91, L('in 90 days', 'en 90 jours', 'خلال 90 يوماً')], ['365', L('1y', '1 an', 'سنة'), '1d', 366, L('in one year', 'en un an', 'خلال سنة')]];
const LOC = () => LANG === 'ar' ? 'ar-OM-u-nu-latn' : LANG === 'fr' ? 'fr-FR' : 'en-GB';
const cashUsd = () => A.acc.reduce((t, x) => t + (FX[x.currency] ? x.balance * FX[x.currency] : 0), 0);
const plusMinus = v => (v >= 0 ? '+' : '-') + money(Math.abs(v), 2);
const inCur = () => CUR === 'OMR' ? 1 / OMR_USD : 1;                                                  /* un dollar, dans la monnaie affichée : les graduations tombent rondes */

/* ---------- la valeur de ce qui est détenu maintenant, sur 24 heures, 7, 30, 90 jours ou un an ; le dernier point suit les cours ---------- */
const valCard = () => '<section class="cd val" hidden><div class="ch1"><div><h2>' + esc(L('Value of your assets', 'Valeur de vos actifs', 'قيمة أصولك')) + '</h2><p class="vch"><bdi dir="ltr" data-vd></bdi> <span data-vs></span></p></div>' + tabs(SPANS(), pref.get('span') || '1', 'span', 'seg2') + '</div><div class="vcv"><canvas role="img"></canvas><p class="vno" hidden></p></div><p class="cap">' + esc(L('What you hold now, valued at past prices.', 'Ce que vous détenez maintenant, aux cours passés.', 'ما تملكه الآن محسوباً بالأسعار السابقة.')) + '</p></section>';
function valCurve(el){
  const z = $('.val', el), cv = $('canvas', z), no = $('.vno', z); let c = null, key = '', dead = false, span = SPANS().some(x => x[0] === pref.get('span')) ? pref.get('span') : '1'; pickTab(z, 'span', span);
  const change = () => { const d = c && c.data(), w = worth(); if (!d || d.length < 2) return; const day1 = span === '1' && w.ok, q = inCur(), a = d[0].c / q, v = day1 ? w.d : (w.ok ? w.t : d[d.length - 1].c / q) - a, p = day1 ? w.p : a > 0 ? v / a * 100 : 0, e = $('[data-vd]', z); put(e, HID.v(plusMinus(v)) + ' (' + pct(p) + ')'); e.className = v > 0 ? 'up' : v < 0 ? 'dn' : ''; put($('[data-vs]', z), SPANS().find(x => x[0] === span)[4]); };   /* sur 24 heures, le même chiffre que la carte du solde */
  async function load(){
    const h = A.hold(), k = span + '|' + CUR + '|' + h.map(x => x.s + x.total).join() + '|' + A.acc.map(x => x.balance).join(); if (k === key) return; key = k; if (!h.length){ z.hidden = true; return; } z.hidden = false;
    const s = SPANS().find(x => x[0] === span);
    try {
      const r = await Promise.all(h.map(x => klines(x.s, s[2], s[3]))); if (dead || key !== k) return; const f = cashUsd(), q = inCur(), m = r.map(l => new Map(l.map(x => [x.t, x.c]))), base = r.reduce((a, b) => b.length < a.length ? b : a);
      const d = base.map(x => { const v = h.reduce((a, y, i) => a + y.total * m[i].get(x.t), f) * q; return { t: x.t, o: v, h: v, l: v, c: v, v: 0 }; }).filter(x => x.c > 0); if (d.length < 2) throw new Error('court');
      no.hidden = true; cv.hidden = false; if (!c){ cv.setAttribute('aria-label', L('Value of your assets over time', 'Valeur de vos actifs dans le temps', 'قيمة أصولك عبر الزمن')); c = area(cv, { axis: true, live: true, fmt: v => HID.v(money(v / inCur(), 2)), tick: (v, st) => HID.on ? '' : axisNum(v, st, CUR === 'OMR' ? '' : '$') }); } c.set(d); change();
    } catch(e){ if (dead || key !== k) return; key = ''; cv.hidden = true; no.hidden = false; no.innerHTML = esc(NONET()) + ' <button type="button" class="lnk" data-vagain>' + esc(L('Try again', 'Réessayer', 'إعادة المحاولة')) + '</button>'; }
  }
  const click = e => { const b = e.target.closest('[data-span]'); if (b){ span = b.dataset.span; pref.set('span', span); pickTab(z, 'span', span); load(); } else if (e.target.closest('[data-vagain]')) load(); }; z.addEventListener('click', click); load();
  return { load, tick: () => { const w = worth(), d = c && c.data(); if (d && d.length && w.ok){ c.tick(Object.assign({}, d[d.length - 1], { c: w.t * inCur() })); change(); } }, redraw: () => { if (c){ c.redraw(); change(); } }, end: () => { dead = true; z.removeEventListener('click', click); if (c) c.destroy(); } };
}
/* une graduation : autant de décimales que le pas en demande, la même unité (K, M) sur tout l'axe */
const places = s => { let d = 0; while (d < 8 && Math.abs(s * 10 ** d - Math.round(s * 10 ** d)) > 1e-6 * Math.max(1, s * 10 ** d)) d++; return d; };
const axisNum = (v, st, pre) => { const b = st >= 2.5e5 ? [1e6, 'M'] : st >= 1e3 ? [1e3, 'K'] : [1, '']; return (pre || '') + nf(v / b[0], places(st / b[0])) + (v ? b[1] : ''); };

/* ---------- deux classements vivants : l'effet de chaque crypto sur le solde en 24 heures ; la part de chaque avoir ---------- */
const TOPN = 6;
const whyCards = () => '<div class="fg2" hidden><section class="cd"><div class="ch1"><h2>' + esc(L('What moved your balance', 'Ce qui a fait bouger votre solde', 'ما الذي حرّك رصيدك')) + '</h2><span class="mu">' + esc(L('24 hours', '24 heures', '24 ساعة')) + '</span></div><ul class="mv" data-mv></ul></section><section class="cd"><div class="ch1"><h2>' + esc(L('Where your value is', 'Où est votre valeur', 'أين توجد قيمتك')) + '</h2></div><ul class="mv wh" data-wh></ul></section></div>';
function whyLists(el){
  const z = $('.fg2', el), M1 = $('[data-mv]', z), W1 = $('[data-wh]', z); let k1 = '', k2 = '';
  const name = s => FX[s] && !coin(s) ? '<span class="cn">' + (s === 'OMR' ? logo('OMR', 24) : '<span class="cl omr" aria-hidden="true">' + esc(s) + '</span>') + '<b>' + esc(s) + '</b></span>' : s ? '<span class="cn">' + logo(s, 24) + '<b>' + esc(s) + '</b></span>' : '<span class="cn"><b>' + esc(L('Others', 'Autres', 'أخرى')) + '</b></span>';
  const fold1 = (l, f) => l.length <= TOPN ? l : l.slice(0, TOPN - 1).concat(l.slice(TOPN - 1).reduce(f));
  const rowsOf = (box, l, key, was, cls) => { if (key !== was) box.innerHTML = l.map(x => '<li>' + name(x.s) + '<i class="' + cls + '"><u></u></i><bdi dir="ltr"></bdi><bdi dir="ltr" class="mv2"></bdi></li>').join(''); return [...box.children]; };
  return () => {
    const h = A.hold(), w = worth(); z.hidden = !h.length || !w.ok; if (z.hidden) return;
    let a = h.filter(x => M.T[x.s] && M.T[x.s].o > 0).map(x => ({ s: x.s, d: x.total * (M.T[x.s].p - M.T[x.s].o), v: x.total * M.T[x.s].o })); a = fold1(a, (p, q) => ({ s: '', d: p.d + q.d, v: p.v + q.v }));
    let b = h.map(x => ({ s: x.s, v: x.total * M.usd(x.s) })).concat(A.acc.filter(x => FX[x.currency] && x.balance > 0).map(x => ({ s: x.currency, v: x.balance * FX[x.currency] }))).sort((p, q) => q.v - p.v); b = fold1(b, (p, q) => ({ s: '', v: p.v + q.v }));
    const max = Math.max(1e-9, ...a.map(x => Math.abs(x.d))), n1 = a.map(x => x.s).join(), n2 = b.map(x => x.s).join();
    rowsOf(M1, a, n1, k1, 'mvb').forEach((e, i) => { const x = a[i], c = x.d > 0 ? 'up' : x.d < 0 ? 'dn' : '', q = e.children; q[1].className = 'mvb ' + c; q[1].style.setProperty('--w', (Math.abs(x.d) / max * 50).toFixed(2) + '%'); put(q[2], HID.v(plusMinus(x.d))); q[2].className = c; put(q[3], x.v > 0 ? pct(x.d / x.v * 100) : '—'); }); k1 = n1;
    rowsOf(W1, b, n2, k2, 'mvs').forEach((e, i) => { const x = b[i], q = e.children, p = w.t > 0 ? x.v / w.t * 100 : 0; q[1].style.setProperty('--w', p.toFixed(2) + '%'); put(q[2], HID.v(money(x.v, 2))); put(q[3], nf(p, 1) + '%'); }); k2 = n2;
  };
}

/* ---------- l'activité : ce qui est entré et sorti, et les opérations par type ---------- */
let DRAWP = null;
const drawing = () => window.TartarosDraw ? Promise.resolve(window.TartarosDraw) : DRAWP || (DRAWP = new Promise((ok, no) => { const s = D.createElement('script'); s.src = '/tartaros/draw.js?v=' + DRAWV; s.onload = () => ok(window.TartarosDraw); s.onerror = () => { DRAWP = null; s.remove(); no(new Error('Failed to fetch')); }; D.head.append(s); }));
const isDone = t => /^(CONFIRMED|COMPLETED|PAID)$/i.test(t.status || ''), TWOWAY = /^CRYPTO_(SWAP|BUY|SELL)$/;
const ACTS = () => [['30', L('30d', '30 j', '30 يوماً')], ['90', L('90d', '90 j', '90 يوماً')], ['365', L('1y', '1 an', 'سنة')]];
const actCard = () => '<section class="cd act" hidden><div class="ch1"><h2>' + esc(L('Your activity', 'Votre activité', 'نشاطك')) + '</h2><div class="acf"><label class="fsel"><select data-coin aria-label="' + esc(L('Which crypto', 'Quelle crypto', 'أي عملة')) + '"></select></label>' + tabs(ACTS(), '90', 'act', 'seg2') + '</div></div><div class="acg"><div><div class="ky"><span class="in"><i></i>' + esc(L('In', 'Entrées', 'الوارد')) + ' <bdi dir="ltr" data-in></bdi></span><span class="out"><i></i>' + esc(L('Out', 'Sorties', 'الصادر')) + ' <bdi dir="ltr" data-out></bdi></span></div><div class="x-plot" data-flow></div><p class="cap" data-cap></p></div><div><h3>' + esc(L('By type', 'Par type', 'حسب النوع')) + '</h3><ul class="mv ty" data-ty></ul></div></div><details class="fgt"><summary>' + esc(L('See the figures', 'Voir les chiffres', 'عرض الأرقام')) + ic('chev', 14) + '</summary><div data-fgt></div></details></section>';
/* périodes : 30 jours un par un, 13 semaines ou 12 mois, à l'heure de la personne */
function buckets(k){
  const n = new Date(), loc = LOC(), f = o => new Intl.DateTimeFormat(loc, o), out = [], day0 = i => new Date(n.getFullYear(), n.getMonth(), n.getDate() - i), sh = f({ day: 'numeric', month: 'short' });
  if (k === '30') for (let i = 29; i >= 0; i--) out.push([day0(i), day0(i - 1), sh.format(day0(i)), f({ weekday: 'long', day: 'numeric', month: 'long' }).format(day0(i))]);
  else if (k === '90') for (let i = 12; i >= 0; i--){ const a = day0(i * 7 + 6), b = day0(i * 7 - 1), z = day0(i * 7); out.push([a, b, sh.format(a), sh.format(a) + ' – ' + sh.format(z)]); }
  else for (let i = 11; i >= 0; i--){ const a = new Date(n.getFullYear(), n.getMonth() - i, 1); out.push([a, new Date(n.getFullYear(), n.getMonth() - i + 1, 1), f({ month: 'short' }).format(a), f({ month: 'long', year: 'numeric' }).format(a)]); }
  return out.map(x => ({ a: +x[0], b: +x[1], short: x[2], name: x[3], up: 0, down: 0 }));
}
/* ce qu'une opération fait entrer et sortir : en dollars pour l'ensemble (une conversion ne fait ni entrer ni sortir), en quantité pour une seule crypto (elle compte alors) ;
   null = le cours n'est pas encore là */
function moves(t, c){
  const s = String(t.asset || '').toUpperCase(), n = Number(t.amount) || 0, m = t.meta || {}, out = t.direction === 'OUT' || t.kind === 'CRYPTO_SELL';
  if (!c){ if (TWOWAY.test(t.kind)) return [0, 0]; const p = FX[s] || M.usd(s); return p ? out ? [0, n * p] : [n * p, 0] : null; }
  if (t.kind === 'CRYPTO_SWAP') return [m.to_asset === c ? Number(m.to_amount) || 0 : 0, s === c ? n : 0];
  return s !== c ? [0, 0] : out ? [0, n] : [n, 0];
}
const coinsOf = t => [String(t.asset || '').toUpperCase(), t.kind === 'CRYPTO_SWAP' && t.meta ? t.meta.to_asset : ''].filter(s => coin(s));
function activity(el, first){
  const z = $('.act', el), P = $('[data-flow]', z), S1 = $('[data-coin]', z); let k = '90', cur = '', ops = null, on = true, all = false, near1 = false;
  async function draw(){
    if (!ops || !near1) return; const c = cur, q = c ? 1 : inCur(), show = v => HID.v(c ? qty(v, c) + ' ' + c : money(v / q, 2)), B = buckets(k), l = ops.filter(t => isDone(t) && +new Date(t.created_at) >= B[0].a && (!c || coinsOf(t).indexOf(c) >= 0)), ty = new Map(); let miss = false;
    l.forEach(t => { const n = KIND(t)[2]; ty.set(n, (ty.get(n) || 0) + 1); const v = moves(t, c), at = +new Date(t.created_at), b = B.find(x => at >= x.a && at < x.b); if (!v){ miss = true; return; } if (b){ b.up += v[0] * q; b.down += v[1] * q; } });
    const I = B.reduce((t, x) => t + x.up, 0), O = B.reduce((t, x) => t + x.down, 0), top = [...ty].sort((a, b) => b[1] - a[1]), mx = top.length ? top[0][1] : 1, none = miss && !M.T.BTC;                                                 /* sans aucun cours : un tiret, jamais un total faux ; le premier cours reçu redessine */
    put($('[data-in]', z), none ? '—' : show(I)); put($('[data-out]', z), none ? '—' : show(O)); put($('[data-cap]', z), c ? L('Confirmed operations, in ', 'Opérations confirmées, en ', 'العمليات المؤكدة، بعملة ') + c + L('. Conversions are counted.', '. Les conversions sont comptées.', '. تُحتسب التحويلات بين العملات.') : L('Confirmed operations, at today’s prices. Conversions are not counted.', 'Opérations confirmées, aux cours d’aujourd’hui. Les conversions ne sont pas comptées.', 'العمليات المؤكدة بأسعار اليوم. لا تُحتسب التحويلات بين العملات.') + (miss && !none ? ' ' + L('An amount without a price right now is not counted.', 'Un montant sans cours en ce moment n’est pas compté.', 'لا يُحتسب أي مبلغ لا سعر له الآن.') : ''));
    $('[data-ty]', z).innerHTML = top.length ? top.slice(0, 7).map(x => '<li><span>' + esc(x[0]) + '</span><i class="mvs" style="--w:' + (x[1] / mx * 100).toFixed(1) + '%"><u></u></i><bdi dir="ltr">' + x[1] + '</bdi></li>').join('') : '<li class="mu">' + esc(L('Nothing in this period.', 'Rien sur cette période.', 'لا شيء في هذه الفترة.')) + '</li>';
    $('[data-fgt]', z).innerHTML = grid([[L('Period', 'Période', 'الفترة'), 'k1'], [L('In', 'Entrées', 'الوارد'), 'k2 r'], [L('Out', 'Sorties', 'الصادر'), 'k4 r']], B.filter(x => x.up || x.down).reverse().map(x => '<tr><td class="k1">' + esc(x.name) + '</td><td class="k2 r"><bdi dir="ltr">' + show(x.up) + '</bdi></td><td class="k4 r"><bdi dir="ltr">' + show(x.down) + '</bdi></td></tr>')); P.hidden = none || !(I || O); $('.fgt', z).hidden = P.hidden; if (P.hidden) return;
    try { const T = await drawing(); if (!on) return; T.flow(P, { data: B, axis: (v, st) => HID.on ? '' : axisNum(v, st, c || CUR === 'OMR' ? '' : '$'), fmt: d => '\u2066+' + show(d.up) + '\u2069 / \u2066-' + show(d.down) + '\u2069', label: L('In and out over time. Use the arrow keys to read each period.', 'Entrées et sorties dans le temps. Les flèches du clavier lisent chaque période.', 'الوارد والصادر عبر الزمن. استخدم مفاتيح الأسهم لقراءة كل فترة.') }); } catch(e){ if (on) P.hidden = true; }
  }
  const set = r => { ops = r; z.hidden = !r.some(isDone); const n = [...new Set(r.filter(isDone).flatMap(coinsOf))]; if (cur && n.indexOf(cur) < 0) cur = ''; S1.innerHTML = [['', L('All', 'Tout', 'الكل')]].concat(n.map(s => [s, s])).map(x => '<option value="' + x[0] + '"' + (x[0] === cur ? ' selected' : '') + '>' + esc(x[1]) + '</option>').join(''); S1.parentNode.hidden = !n.length; if (!z.hidden) draw(); };
  S1.onchange = () => { cur = S1.value; draw(); };
  /* la liste courte suffit d'abord ; la plus longue n'est lue que si le bloc est regardé et que la courte était pleine */
  const io = new IntersectionObserver(async x => { if (!x[x.length - 1].isIntersecting || near1) return; near1 = true; draw(); if (ops && ops.length >= first && !all){ all = true; try { const r = await allOps(500); if (on) set(r); } catch(e){} } }, { rootMargin: '200px' }); io.observe(z);
  const click = e => { const b = e.target.closest('[data-act]'); if (b){ k = b.dataset.act; pickTab(z, 'act', k); draw(); } }; z.addEventListener('click', click);
  const wait = M.sub(() => { if (M.T.BTC){ wait(); draw(); } });
  return { set, draw, end: () => { on = false; io.disconnect(); wait(); z.removeEventListener('click', click); } };
}
