'use strict';
/* ============================================================
   20.1.1.95 — la console en graphiques et les neuf sentinelles (demande du propriétaire, 29/12/2026 : « augmentation des graphiques au maximum et des sentinelles » ;
   « un tableau qui me montre ceux qui ont essayé de se connecter, leur adresse IP et leur type d'appareil »).
   Tout vient du serveur : admin_charts() et admin_sentinel() (administrateurs seulement), comptés par jour à l'heure de Mascate, valeurs en dollars. Aucune courbe sans
   donnée : un jour sans rien vaut zéro, une période sans rien se dit. Le moteur de dessin est celui de Tartaros (/tartaros/draw.js), chargé à l'ouverture de la
   console seulement : les autres personnes ne le téléchargent jamais.
   Les graphiques déjà dessinés sont gardés tant que leurs chiffres ne changent pas (rien ne se redessine sous le doigt), et une alerte nouvelle s'annonce
   au lieu de pousser la liste.
   ============================================================ */
const AdminWatch = (() => {
  const say = SENTINEL.say, esc = escapeHtml;
  const D = { days: 30, charts: null, chartsBad: false, sDays: 30, sec: null, fresh: null, more: {}, only: 'all', seen: {}, keep: {} };
  const loc = () => (LANG === 'ar' ? 'ar-OM-u-nu-latn' : LANG === 'fr' ? 'fr-FR' : 'en-GB');
  const n0 = v => Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 0 });
  const usd = v => (v == null ? '—' : '$' + Number(v).toLocaleString('en-US', { maximumFractionDigits: Math.abs(v) < 1000 ? 2 : 0 }));
  const small = v => Number(v || 0).toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 1 });
  const dName = (d, o) => new Date(d + 'T12:00:00Z').toLocaleDateString(loc(), Object.assign({ timeZone: 'UTC' }, o));
  const dLong = d => dName(d, { weekday: 'long', day: 'numeric', month: 'long' }), dShort = d => dName(d, { day: 'numeric', month: 'short' });
  const sum = (rows, k) => rows.reduce((n, r) => n + (Number(r[k]) || 0), 0);
  const ltr = s => '<span class="ltr" dir="ltr">' + s + '</span>', idt = s => '<span class="ltr" dir="ltr" data-latin>' + esc(s) + '</span>';   /* idt : e-mail, adresse IP, référence… gardent leurs caractères en arabe */
  async function rpc(fn, args){ const { data, error } = await sb.rpc(fn, args || {}); if (error) throw error; return data; }

  /* ---------- le moteur de dessin ---------- */
  let loading = null;
  const engine = () => window.TartarosDraw ? Promise.resolve(window.TartarosDraw) : (loading = loading || new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = '/tartaros/draw.js?v=' + encodeURIComponent(CONFIG.APP.version);
    s.onload = () => window.TartarosDraw ? ok(window.TartarosDraw) : no(new Error('draw')); s.onerror = () => { loading = null; s.remove(); no(new Error('draw')); }; document.head.appendChild(s);
  }));

  /* ---------- briques ---------- */
  const NONE = () => say(['Nothing over this period.', 'Rien sur cette période.', 'لا شيء في هذه الفترة.']);
  const over = n => say(['over {n} days', 'sur {n} jours', 'خلال {n} يوماً']).replace('{n}', n);
  /* big : le total de la période (le nombre dit toujours sa période) ; at : une valeur d'aujourd'hui */
  const panel = (id, title, big, days, sub, cls) => '<section class="adm-card aw-p' + (cls ? ' ' + cls : '') + '"><header class="aw-h"><h2>' + esc(title) + '</h2>' + (big == null ? '' : '<p class="aw-big"><b class="ltr" dir="ltr">' + esc(big) + '</b>' + (days ? '<small>' + esc(over(days)) + '</small>' : '') + '</p>') + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</header><div class="x-plot" id="' + id + '"></div>' + (/heat|when/.test(id) ? KEY() : '') + '</section>';
  const KEY = () => '<p class="aw-key" aria-hidden="true"><span>' + esc(say(['Less', 'Moins', 'أقل'])) + '</span><i class="h0"></i><i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i><span>' + esc(say(['More', 'Plus', 'أكثر'])) + '</span></p>';
  /* « 1 alerte », « 3 alertes » ; l'arabe met le nombre après deux-points (pas d'accord à faire) */
  const many = (n, en, fr, ar) => LANG === 'ar' ? ar + ': ' + n : n + ' ' + (LANG === 'fr' ? (n > 1 ? fr[1] : fr[0]) : (n === 1 ? en[0] : en[1]));
  const list = (title, sub, html, cls) => '<section class="adm-card aw-p' + (cls ? ' ' + cls : '') + '"><header class="aw-h"><h2>' + esc(title) + '</h2>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</header>' + html + '</section>';
  /* classement : une barre par ligne ; le nom et la valeur sont toujours écrits */
  function rank(items, whole){
    if (!items.length) return '<p class="aw-none">' + esc(NONE()) + '</p>';
    const max = whole || Math.max(1e-9, ...items.map(x => Number(x.v) || 0));
    return '<ol class="aw-rank">' + items.map((x, i) => '<li' + (x.au ? ' role="button" tabindex="0" data-au="' + esc(x.au) + '"' : '') + ' style="--i:' + i + '"><span class="r-n">' + (x.icon || '') + '<span' + (x.ltr ? ' class="ltr" dir="ltr" data-latin' : '') + '>' + esc(x.name) + '</span></span><span class="r-v">' + x.text + '</span><span class="r-b"><i class="' + (x.tone || '') + '" style="width:' + (x.v > 0 ? Math.max(1.5, x.v / max * 100).toFixed(1) : 0) + '%"></i></span></li>').join('') + '</ol>';
  }
  const pick = (kind, opts, on) => '<div class="chips aw-pick" role="group">' + opts.map(o => '<button type="button" class="chip" data-aw="' + kind + ':' + o[0] + '" aria-pressed="' + (String(on) === String(o[0])) + '">' + esc(o[1]) + '</button>').join('') + '</div>';
  const RANGES = () => [[7, say(['7 days', '7 jours', '7 أيام'])], [30, say(['30 days', '30 jours', '30 يوماً'])], [90, say(['90 days', '90 jours', '90 يوماً'])]];
  /* une valeur par jour ; quand les colonnes deviendraient trop fines (long, sur un téléphone), une par semaine */
  const perDay = (rows, k, sub) => w => {
    if (rows.length / w <= .13) return rows.map(r => ({ v: Number(r[k]) || 0, name: dLong(r.d), short: dShort(r.d), sub: sub ? sub(r) : '' }));
    const out = []; for (let i = rows.length; i > 0; i -= 7){ const g = rows.slice(Math.max(0, i - 7), i); out.unshift({ v: sum(g, k), name: dShort(g[0].d) + ' – ' + dShort(g[g.length - 1].d), short: dShort(g[0].d) }); }
    return out;
  };
  const WD = () => [0, 1, 2, 3, 4, 5, 6].map(i => dName('2024-01-0' + (i + 1), { weekday: 'short' }));          /* le 1er janvier 2024 est un lundi */
  function grid7(rows){ const g = Array.from({ length: 7 }, () => new Array(24).fill(0)); (rows || []).forEach(r => { if (g[r.w]) g[r.w][r.h] = Number(r.n) || 0; }); return g; }
  const dayHour = (d, h) => dName('2024-01-0' + (d + 1), { weekday: 'long' }) + ' · ' + h + ':00 – ' + (h + 1) + ':00';
  function plot(id, draw, any){ const el = document.getElementById(id); if (!el) return; if (!any){ el.className = 'aw-none'; el.textContent = NONE(); return; } draw(el); }

  /* ---------- tableau de bord ---------- */
  const TYPE = { send: ['Crypto transfers', 'Envois crypto', 'إرسال عملات'], withdraw: ['Withdrawals', 'Retraits', 'سحوبات'], deposit: ['Balances added by hand', 'Soldes ajoutés à la main', 'أرصدة أُضيفت يدوياً'], swap: ['Swaps', 'Échanges', 'مبادلات'], buy: ['Purchases', 'Achats', 'مشتريات'], sell: ['Sales', 'Ventes', 'مبيعات'],
    bill: ['Bills', 'Factures', 'فواتير'], topup: ['Mobile credit', 'Crédit téléphonique', 'رصيد هاتف'], service: ['Services', 'Services', 'خدمات'], transfer: ['Money transfers', 'Transferts d’argent', 'تحويلات مالية'], vault: ['USB key', 'Clé USB', 'مفتاح USB'], bonus: ['Bonuses', 'Bonus', 'مكافآت'], other: ['Other', 'Autres', 'أخرى'] };
  const WST = { PENDING: ['To handle', 'À traiter', 'للمعالجة'], APPROVED: ['Approved, to pay', 'Approuvés, à payer', 'موافق عليها، للدفع'], PROCESSING: ['Being processed', 'En traitement', 'قيد المعالجة'], COMPLETED: ['Sent', 'Envoyés', 'أُرسلت'], PAID: ['Paid', 'Payés', 'دُفعت'], REJECTED: ['Refused', 'Refusés', 'مرفوضة'], CANCELLED: ['Cancelled', 'Annulés', 'ملغاة'], FAILED: ['Failed', 'Échoués', 'فشلت'] };
  const FLAG = { OMR: 'om', AED: 'ae', USD: 'us', XOF: 'sn' };
  const coin = a => omxAsset(a) ? omxLogo(a, 22) : FLAG[a] ? '<img class="aw-flag" src="assets/flags/' + FLAG[a] + '.png" width="22" height="22" alt="" loading="lazy">' : '';
  const cash = a => (a === 'XOF' ? say(['CFA (archived)', 'CFA (archivé)', 'فرنك CFA (أرشيف)']) : a);
  /* une petite courbe dans une ligne du tableau de bord : les 30 derniers jours */
  function spark(v){
    if (!v || v.length < 2 || !v.some(x => x > 0)) return '';
    const max = Math.max(...v), min = Math.min(...v), lo = min > 0 && (max - min) > 0 ? min : 0, k = max - lo || 1, p = v.map((x, i) => (i / (v.length - 1) * 100).toFixed(1) + ' ' + (25 - (x - lo) / k * 21).toFixed(1));
    return '<svg class="aw-spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><path class="fill" d="M0 28L' + p.join('L') + 'L100 28z"/><path class="line" pathLength="1" d="M' + p.join('L') + '"/></svg>';
  }
  const series = k => { const s = D.charts && D.charts.series; return s ? s.slice(-30).map(r => Number(r[k]) || 0) : null; };
  const dashHtml = () => '<div id="aw-dash"></div>';
  function dashInner(){
    const c = D.charts, s = c.series, u = say(['in dollars', 'en dollars', 'بالدولار']);
    const held = (c.held || []).filter(x => x.usd != null), heldAll = sum(held, 'usd'), byHand = sum(c.credits || [], 'usd');
    const types = (c.types || []).slice(0, 9), n = sum(s, 'n'), wd = (c.wd || []).slice().sort((a, b) => Object.keys(WST).indexOf(a.s) - Object.keys(WST).indexOf(b.s));
    return '<section class="adm-card aw-bar"><h2>' + esc(say(['Charts', 'Graphiques', 'الرسوم البيانية'])) + '</h2>' + pick('days', RANGES().concat([[365, say(['1 year', '1 an', 'سنة'])]]), D.days) + '</section>' +
      '<div class="aw-grid">' +
        panel('aw-usd', say(['Volume per day', 'Volume par jour', 'الحجم اليومي']), usd(sum(s, 'usd')), c.days, u + say([', without balances added by hand', ', sans les soldes ajoutés à la main', '، دون الأرصدة المضافة يدوياً']), 'wide') +
        panel('aw-n', say(['Operations per day', 'Opérations par jour', 'العمليات اليومية']), n0(n), c.days, '') +
        panel('aw-tot', say(['Members', 'Membres', 'الأعضاء']), n0(s[s.length - 1].tot), 0, '+' + n0(sum(s, 'new')) + ' ' + over(c.days)) +
        panel('aw-heat', say(['Days and hours of operations', 'Jours et heures des opérations', 'أيام وساعات العمليات']), null, 0, say(['Muscat time', 'heure de Mascate', 'بتوقيت مسقط']), 'wide') +
        list(say(['Types of operations', 'Types d’opérations', 'أنواع العمليات']), '', rank(types.map(x => ({ v: x.n, name: TYPE[x.k] ? say(TYPE[x.k]) : x.k, text: ltr(n0(x.n) + (x.usd != null ? ' · ' + usd(x.usd) : '')) })))) +
        list(say(['Members’ balances', 'Soldes des membres', 'أرصدة الأعضاء']), usd(heldAll) + (byHand > 0 ? say([', of which {v} was added by hand since the start', ', dont {v} ajoutés à la main depuis le début', '، منها {v} أُضيفت يدوياً منذ البداية']).replace('{v}', usd(byHand)) : ''),
          rank((c.held || []).slice(0, 9).map(x => ({ v: x.usd || 0, icon: coin(x.a), name: cash(x.a), text: ltr(usd(x.usd)) })))) +
        panel('aw-cr', say(['Balances added by hand', 'Soldes ajoutés à la main', 'أرصدة أُضيفت يدوياً']), usd(sum(s, 'cr')), c.days, u) +
        list(say(['Withdrawals', 'Retraits', 'السحوبات']), say(['since the start', 'depuis le début', 'منذ البداية']), rank(wd.map(x => ({ v: x.n, tone: /PENDING|APPROVED|PROCESSING/.test(x.s) ? 'warn' : /REJECTED|CANCELLED|FAILED/.test(x.s) ? 'off' : '', name: (WST[x.s] ? say(WST[x.s]) : x.s) + (x.old ? ' · ' + say(['since', 'depuis le', 'منذ']) + ' ' + dShort(String(x.old).slice(0, 10)) : ''), text: ltr(n0(x.n) + (x.usd != null ? ' · ' + usd(x.usd) : '')) })))) +
        list(say(['Most active accounts', 'Comptes les plus actifs', 'الحسابات الأكثر نشاطاً']), '', rank((c.top || []).map(x => ({ v: x.n, au: x.id, ltr: 1, name: dispId(x.id), text: ltr(n0(x.n) + (x.usd != null ? ' · ' + usd(x.usd) : '')) })))) +
        panel('aw-mail', say(['E-mails sent per day', 'E-mails envoyés par jour', 'رسائل البريد المرسلة يومياً']), n0(sum(s, 'mail')), c.days, sum(s, 'mailBad') ? many(sum(s, 'mailBad'), ['not sent', 'not sent'], ['non envoyé', 'non envoyés'], 'لم تُرسل') : '') +
      '</div>' +
      '<details class="adm-card aw-data"><summary>' + esc(say(['Show the figures', 'Voir les chiffres', 'عرض الأرقام'])) + '</summary><div class="aw-scroll"><table><thead><tr>' + [say(['Day', 'Jour', 'اليوم']), say(['Operations', 'Opérations', 'العمليات']), say(['Volume', 'Volume', 'الحجم']), say(['Added by hand', 'Ajouté à la main', 'أُضيف يدوياً']), say(['New members', 'Nouveaux membres', 'أعضاء جدد']), say(['E-mails', 'E-mails', 'الرسائل'])].map(x => '<th scope="col">' + esc(x) + '</th>').join('') + '</tr></thead><tbody>' +
        s.slice().reverse().filter(r => r.n || r.cr || r.new || r.mail).map(r => '<tr><th scope="row">' + esc(dShort(r.d)) + '</th>' + [n0(r.n), usd(r.usd), usd(r.cr), n0(r.new), n0(r.mail)].map(v => '<td>' + ltr(v) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div></details>';
  }
  function dashDraw(G){
    const s = D.charts.series, any = k => s.some(r => Number(r[k]) > 0);
    plot('aw-usd', el => G.cols(el, { data: perDay(s, 'usd', r => n0(r.n) + ' ' + say(['operations', 'opérations', 'عملية'])), fmt: usd, axis: v => '$' + small(v), few: 1, gap: 64, label: say(['Volume per day in dollars', 'Volume par jour en dollars', 'الحجم اليومي بالدولار']) }), any('usd'));
    plot('aw-n', el => G.cols(el, { data: perDay(s, 'n', r => usd(r.usd)), fmt: n0, axis: small, whole: 1, few: 1, label: say(['Operations per day', 'Opérations par jour', 'العمليات اليومية']) }), any('n'));
    plot('aw-tot', el => G.area(el, { data: s.map(r => ({ v: Number(r.tot) || 0, name: dLong(r.d), short: dShort(r.d), sub: r.new ? '+' + r.new : '' })), fmt: n0, axis: small, whole: 1, few: 1, label: say(['Number of members', 'Nombre de membres', 'عدد الأعضاء']) }), any('tot'));
    plot('aw-heat', el => G.heat(el, { rows: WD(), cells: grid7(D.charts.heat), fmt: v => n0(v), name: dayHour, label: say(['Operations by day and hour', 'Opérations par jour et par heure', 'العمليات حسب اليوم والساعة']) }), (D.charts.heat || []).length);
    plot('aw-cr', el => G.cols(el, { data: perDay(s, 'cr'), fmt: usd, axis: v => '$' + small(v), few: 1, label: say(['Balances added by hand per day', 'Soldes ajoutés à la main par jour', 'الأرصدة المضافة يدوياً يومياً']) }), any('cr'));
    plot('aw-mail', el => G.cols(el, { data: perDay(s, 'mail', r => r.mailBad ? r.mailBad + ' ' + say(['not sent', 'non envoyés', 'لم تُرسل']) : ''), fmt: n0, axis: small, whole: 1, few: 1, label: say(['E-mails sent per day', 'E-mails envoyés par jour', 'رسائل البريد المرسلة يومياً']) }), any('mail'));
  }

  /* ---------- sentinelles ---------- */
  const GUARD = {
    signup: ['user', ['Sign-ups', 'Inscriptions', 'التسجيلات'], ['Gmail and iCloud only. Blocks any account outside the rule.', 'Gmail et iCloud seulement. Bloque tout compte hors règle.', 'Gmail و iCloud فقط. يحظر أي حساب مخالف.']],
    login: ['device', ['Sign-ins', 'Connexions', 'عمليات الدخول'], ['New device, repeated wrong passwords, several accounts on one address.', 'Nouvel appareil, mots de passe faux répétés, plusieurs comptes sur une adresse.', 'جهاز جديد، كلمات مرور خاطئة متكررة، عدة حسابات من عنوان واحد.']],
    code: ['key', ['Personal codes', 'Codes personnels', 'الرموز الشخصية'], ['Three wrong codes, or a locked code.', 'Trois codes faux, ou un code bloqué.', 'ثلاثة رموز خاطئة، أو رمز مقفل.']],
    withdraw: ['bank', ['Withdrawals', 'Retraits', 'السحوبات'], ['Large amount, burst, new device, address shared by two accounts, more than 24 hours of waiting.', 'Gros montant, rafale, nouvel appareil, adresse commune à deux comptes, plus de 24 heures d’attente.', 'مبلغ كبير، تتابع، جهاز جديد، عنوان مشترك بين حسابين، انتظار أكثر من 24 ساعة.']],
    money: ['wallet', ['Money movements', 'Mouvements d’argent', 'حركات الأموال'], ['Balance added by hand, large operation, burst.', 'Solde ajouté à la main, grosse opération, rafale.', 'رصيد أُضيف يدوياً، عملية كبيرة، تتابع.']],
    ledger: ['network', ['Ledger and balances', 'Registre et soldes', 'السجل والأرصدة'], ['Recalculates the whole chain and compares every balance with the entries.', 'Recalcule toute la chaîne et compare chaque solde aux écritures.', 'يعيد حساب السلسلة كاملة ويقارن كل رصيد بالقيود.']],
    admin: ['shield', ['Administrators', 'Administrateurs', 'المديرون'], ['Rights, password, code and settings that change.', 'Droits, mot de passe, code et réglages qui changent.', 'الصلاحيات وكلمة المرور والرمز والإعدادات عند تغيّرها.']],
    visit: ['globe', ['Visits', 'Visites', 'الزيارات'], ['An address that opens too many pages.', 'Une adresse qui ouvre trop de pages.', 'عنوان يفتح صفحات كثيرة.']],
    system: ['cpu', ['System', 'Système', 'النظام'], ['Tasks, e-mails, ledger and requests that are late.', 'Tâches, e-mails, registre et demandes en retard.', 'المهام والرسائل والسجل والطلبات المتأخرة.']]
  };
  const SEV = { 3: ['Serious', 'Grave', 'خطير'], 2: ['To look at', 'À regarder', 'للمراجعة'], 1: ['Information', 'Information', 'معلومة'] };
  const ago = iso => { const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000)); return s < 90 ? say([s + ' s ago', 'il y a ' + s + ' s', 'قبل ' + s + ' ث']) : s < 5400 ? say([Math.round(s / 60) + ' min ago', 'il y a ' + Math.round(s / 60) + ' min', 'قبل ' + Math.round(s / 60) + ' د']) : SENTINEL.time(iso); };
  const openOf = s => (s.alerts || []).filter(a => !a.seen && a.sev >= 2 && !D.seen[a.id]);
  /* une sentinelle qui n'est pas passée depuis 5 minutes est en panne : la page le dit au lieu d'afficher un vert trompeur */
  const late = (s, g) => !g.at || new Date(s.at).getTime() - new Date(g.at).getTime() > 3e5;
  function state(s){
    const g = s.guards || [], bad = g.filter(x => x.err || late(s, x)), open = openOf(s), grave = open.filter(a => a.sev >= 3).length, last = g.map(x => x.at).filter(Boolean).sort().pop();
    const tone = bad.length || grave ? 'bad' : open.length ? 'warn' : 'ok';
    const head = bad.length ? many(bad.length, ['sentinel stopped', 'sentinels stopped'], ['sentinelle en panne', 'sentinelles en panne'], 'حرّاس متوقفون') : say(['{n} sentinels on watch', '{n} sentinelles veillent', '{n} حرّاس في المراقبة']).replace('{n}', g.length);
    const what = open.length ? many(open.length, ['alert to look at', 'alerts to look at'], ['alerte à regarder', 'alertes à regarder'], 'تنبيهات للمراجعة') + (grave ? say([', ', ', dont ', '، منها ']) + many(grave, ['serious', 'serious'], ['grave', 'graves'], 'خطيرة') : '') : say(['No alert to look at', 'Aucune alerte à regarder', 'لا تنبيهات للمراجعة']);
    return '<section class="adm-card aw-state ' + tone + '" role="status"><span class="aw-ic">' + icon(tone === 'ok' ? 'shield' : 'warn', 26) + '</span><div><b>' + esc(head) + '</b><span>' + esc(what) + '</span></div><small>' + (last ? esc(say(['Last check', 'Dernier contrôle', 'آخر فحص']) + ' ' + ago(last)) : '') + '</small></section>';
  }
  function alertRow(a){
    const done = a.seen || D.seen[a.id], act = a.sev >= 2, txt = SENTINEL.parts(a.kind, a.detail).map(x => x.id ? idt(x.t) : '<bdi' + (x.ltr ? ' dir="ltr"' : '') + '>' + esc(x.t) + '</bdi>').join(' · '), who = [a.email, a.ip].filter(Boolean).map(idt).join(' · ');
    return '<li class="aw-al s' + a.sev + (done ? ' done' : '') + '" data-aw-al="' + a.id + '"><span class="aw-ic">' + icon(a.sev >= 2 ? 'warn' : 'info', 18) + '</span><div class="aw-at"><b>' + esc(SENTINEL.title(a.kind)) + '</b>' + (txt ? '<span>' + txt + '</span>' : '') + (who ? '<span>' + who + '</span>' : '') +
      '<small>' + esc(say(SEV[a.sev] || SEV[1]) + ' · ' + SENTINEL.time(a.at)) + '</small></div><div class="aw-ab">' + (a.yorId ? '<button type="button" class="aw-l" data-au="' + esc(a.yorId) + '">' + esc(say(['Account', 'Compte', 'الحساب'])) + '</button>' : '') +
      (!act ? '' : done ? '<span class="aw-ok">' + icon('check', 16) + esc(say(['Handled', 'Traitée', 'عولجت'])) + '</span>' : '<button type="button" class="aw-l go" data-aw="seen:' + a.id + '">' + esc(say(['Mark as handled', 'Marquer comme traitée', 'تمّت المعالجة'])) + '</button>') + '</div></li>';
  }
  function alerts(s){
    const l = s.alerts || [], n = D.more.al ? l.length : Math.max(5, openOf(s).length > 8 ? 8 : 5), open = openOf(s).length;
    return '<section class="adm-card aw-p"><header class="aw-h row"><h2>' + esc(say(['Alerts', 'Alertes', 'التنبيهات'])) + '</h2>' + (open > 1 ? '<button type="button" class="aw-l go" data-aw="seenall">' + esc(say(['Mark all as handled', 'Tout marquer comme traité', 'معالجة الكل'])) + '</button>' : '') + '</header>' +
      (l.length ? '<ul class="aw-als">' + l.slice(0, n).map(alertRow).join('') + '</ul>' + (l.length > n ? '<button type="button" class="aw-more" data-aw="more:al">' + esc(say(['Show all {n}', 'Voir les {n}', 'عرض الكل ({n})']).replace('{n}', l.length)) + '</button>' : '') : '<p class="aw-none">' + esc(say(['No alert.', 'Aucune alerte.', 'لا توجد تنبيهات.'])) + '</p>') + '</section>';
  }
  const guardNote = (s, g) => { const o = openOf(s).filter(a => GOF(a.kind) === g.id).length; return g.err ? [say(['Stopped: ', 'En panne : ', 'متوقف: ']) + g.err, 'bad'] : late(s, g) ? [say(['No longer running', 'Ne passe plus', 'لا يعمل']), 'bad'] : o ? [say(['{n} to look at', '{n} à regarder', '{n} للمراجعة']).replace('{n}', o), 'warn'] : [say(['Nothing to report', 'Rien à signaler', 'لا شيء يُذكر']), 'ok']; };
  const GOF = k => /^SIGNUP|^IP_|SENTINEL_BLOCK/.test(k) ? 'signup' : /^LOGIN|MULTI/.test(k) ? 'login' : /^PIN/.test(k) ? 'code' : /^WD/.test(k) ? 'withdraw' : /^TX|CREDIT_MANUAL/.test(k) ? 'money' : /CHAIN|BALANCE|LEDGER/.test(k) ? 'ledger' : /^ADMIN|SETTING/.test(k) ? 'admin' : /^VISIT/.test(k) ? 'visit' : 'system';
  function guards(s){
    const l = s.guards || [], m = g => GUARD[g.id] || ['shield', [g.id, g.id, g.id], ['', '', '']];
    return '<section class="aw-guards" aria-label="' + esc(t('adm.sec')) + '">' + l.map((g, i) => { const w = guardNote(s, g);
      return '<article class="adm-card aw-g ' + w[1] + '" data-aw-g="' + esc(g.id) + '" style="--i:' + i + '"><span class="aw-ic">' + icon(m(g)[0], 20) + '</span><h3>' + esc(say(m(g)[1])) + '</h3><p>' + esc(say(m(g)[2])) + '</p><footer><b>' + icon(w[1] === 'ok' ? 'check' : 'warn', 14) + '<span>' + esc(w[0]) + '</span></b><small>' + esc(say(['{n} read', '{n} lus', 'قُرئ {n}']).replace('{n}', n0(g.n)) + (g.at ? ' · ' + ago(g.at) : '')) + '</small></footer></article>'; }).join('') +
      '<details class="adm-card aw-what"' + (D.what ? ' open' : '') + '><summary>' + esc(say(['What each one watches', 'Ce que chacune surveille', 'ما الذي يراقبه كل حارس'])) + '</summary><dl>' + l.map(g => '<div><dt>' + esc(say(m(g)[1])) + '</dt><dd>' + esc(say(m(g)[2])) + '</dd></div>').join('') + '</dl></details></section>';
  }
  function secPlots(s){
    const r = s.series || [], k = (s.kinds || []).filter(x => x.k !== 'LOGIN_FAILED').slice(0, 8);
    return '<section class="adm-card aw-bar"><h2>' + esc(say(['Charts', 'Graphiques', 'الرسوم البيانية'])) + '</h2>' + pick('sdays', RANGES(), D.sDays) + '</section><div class="aw-grid">' +
      panel('aw-in', say(['Sign-ins accepted per day', 'Connexions acceptées par jour', 'عمليات الدخول المقبولة يومياً']), n0(sum(r, 'in')), s.days, '') +
      panel('aw-bad', say(['Sign-ins refused per day', 'Connexions refusées par jour', 'عمليات الدخول المرفوضة يومياً']), n0(sum(r, 'bad')), s.days, say(['Recorded since {d}', 'Notées depuis le {d}', 'مسجّلة منذ {d}']).replace('{d}', s.since ? SENTINEL.time(s.since) : '—'), 'tone-bad') +
      panel('aw-al', say(['Alerts per day', 'Alertes par jour', 'التنبيهات اليومية']), n0(sum(r, 'al')), s.days, '', 'tone-warn') +
      panel('aw-new', say(['Accounts created per day', 'Comptes créés par jour', 'الحسابات المنشأة يومياً']), n0(sum(r, 'new')), s.days, many(sum(r, 'no'), ['sign-up refused', 'sign-ups refused'], ['inscription refusée', 'inscriptions refusées'], 'تسجيلات مرفوضة')) +
      panel('aw-when', say(['When people sign in', 'Quand les gens se connectent', 'أوقات الدخول']), null, 0, say(['Muscat time', 'heure de Mascate', 'بتوقيت مسقط']), 'wide') +
      list(say(['Devices', 'Appareils', 'الأجهزة']), say(['sign-ins per device', 'connexions par appareil', 'عمليات الدخول لكل جهاز']), rank((s.devices || []).slice(0, 8).map(x => ({ v: x.n, ltr: x.k && x.k.charAt(0) !== '?', name: SENTINEL.device(x.k), text: ltr(n0(x.n)) + (x.u > 1 ? ' · ' + esc(say(['people: ', 'personnes : ', 'أشخاص: ']) + n0(x.u)) : '') })))) +
      list(say(['What the sentinels found', 'Ce que les sentinelles ont trouvé', 'ما وجده الحرّاس']), '', rank(k.map(x => ({ v: x.n, name: SENTINEL.title(x.k), text: ltr(n0(x.n)) })))) +
      panel('aw-vis', say(['Visits per day', 'Visites par jour', 'الزيارات اليومية']), n0(sum(r, 'vis')), s.days, say(['Amvora and Tartaros, one per page and device', 'Amvora et Tartaros, une par page et par appareil', 'Amvora و Tartaros، زيارة لكل صفحة وجهاز'])) +
      list(say(['Internet addresses', 'Adresses internet', 'عناوين الإنترنت']), say(['sign-ins per address', 'connexions par adresse', 'عمليات الدخول لكل عنوان']), rank((s.nets || []).map(x => ({ v: x.n, ltr: 1, tone: x.bad ? 'bad' : '', name: x.ip, text: ltr(n0(x.n)) + (x.bad ? ' · ' + esc(say(['refused: ', 'refusées : ', 'مرفوضة: ']) + n0(x.bad)) : '') + (x.u > 1 ? ' · ' + esc(say(['accounts: ', 'comptes : ', 'حسابات: ']) + n0(x.u)) : '') })))) + '</div>';
  }
  function secDraw(G){
    const s = D.sec.series || [], any = k => s.some(r => Number(r[k]) > 0), one = (id, k, title) => plot(id, el => G.cols(el, { data: perDay(s, k), fmt: n0, axis: small, whole: 1, few: 1, label: title }), any(k));
    one('aw-in', 'in', say(['Sign-ins accepted per day', 'Connexions acceptées par jour', 'عمليات الدخول المقبولة يومياً'])); one('aw-bad', 'bad', say(['Sign-ins refused per day', 'Connexions refusées par jour', 'عمليات الدخول المرفوضة يومياً'])); one('aw-al', 'al', say(['Alerts per day', 'Alertes par jour', 'التنبيهات اليومية']));
    one('aw-new', 'new', say(['Accounts created per day', 'Comptes créés par jour', 'الحسابات المنشأة يومياً'])); one('aw-vis', 'vis', say(['Visits per day', 'Visites par jour', 'الزيارات اليومية']));
    plot('aw-when', el => G.heat(el, { rows: WD(), cells: grid7(D.sec.heat), fmt: v => n0(v), name: dayHour, label: say(['Sign-ins by day and hour', 'Connexions par jour et par heure', 'عمليات الدخول حسب اليوم والساعة']) }), (D.sec.heat || []).length);
  }
  /* qui a essayé d'entrer : acceptées et refusées, avec l'adresse IP et l'appareil */
  function logins(s){
    const l = (s.logins || []).filter(x => D.only !== 'no' || !x.ok), n = D.more.lg ? l.length : 8, H = { p: say(['Account', 'Compte', 'الحساب']), d: say(['Device', 'Appareil', 'الجهاز']), i: say(['IP address', 'Adresse IP', 'عنوان IP']), w: say(['Date', 'Date', 'التاريخ']) };
    return '<section class="adm-card aw-p" id="aw-logins"><header class="aw-h row"><h2>' + esc(say(['Who tried to sign in', 'Qui a essayé de se connecter', 'من حاول الدخول'])) + '</h2>' + pick('only', [['all', say(['All', 'Toutes', 'الكل'])], ['no', say(['Refused', 'Refusées', 'المرفوضة'])]], D.only) + '</header>' +
      (l.length ? '<div class="aw-scroll"><table class="aw-logins"><thead><tr><th scope="col">' + esc(say(['Result', 'Résultat', 'النتيجة'])) + '</th><th scope="col">' + esc(H.p) + '</th><th scope="col">' + esc(H.d) + '</th><th scope="col">' + esc(H.i) + '</th><th scope="col">' + esc(H.w) + '</th></tr></thead><tbody>' +
        l.slice(0, n).map(x => '<tr' + (x.yorId ? ' role="button" tabindex="0" data-au="' + esc(x.yorId) + '"' : '') + '><td class="res ' + (x.ok ? 'ok' : 'no') + '">' + icon(x.ok ? 'check' : 'close', 15) + '<span>' + esc(x.ok ? say(['Accepted', 'Acceptée', 'مقبول']) : say(['Refused', 'Refusée', 'مرفوض'])) + '</span>' + (x.ok ? '' : '<small>' + esc([SENTINEL.WHY[x.why] && say(SENTINEL.WHY[x.why]), SENTINEL.SITE[x.site] && say(SENTINEL.SITE[x.site])].filter(Boolean).join(' · ')) + '</small>') + '</td>' +
          '<td>' + idt(x.email || '—') + (x.yorId ? '<small class="ltr" dir="ltr" data-latin>' + esc(dispId(x.yorId)) + '</small>' : x.ok ? '' : '<small>' + esc(say(['no account with this e-mail', 'aucun compte avec cet e-mail', 'لا حساب بهذا البريد'])) + '</small>') + '</td>' +
          '<td><bdi>' + esc(SENTINEL.device(x.device)) + '</bdi></td><td>' + idt(x.ip || '—') + '</td><td><time>' + esc(SENTINEL.time(x.at)) + '</time></td></tr>').join('') + '</tbody></table></div>' +
        (l.length > n ? '<button type="button" class="aw-more" data-aw="more:lg">' + esc(say(['Show all {n}', 'Voir les {n}', 'عرض الكل ({n})']).replace('{n}', l.length)) + '</button>' : '') : '<p class="aw-none">' + esc(D.only === 'no' ? say(['No refused sign-in.', 'Aucune connexion refusée.', 'لا توجد عمليات دخول مرفوضة.']) : NONE()) + '</p>') +
      '<p class="aw-foot">' + esc(say(['Refused sign-ins are those made on the Amvora app, the Amvora site and Tartaros.', 'Les connexions refusées sont celles faites sur l’application Amvora, le site Amvora et Tartaros.', 'عمليات الدخول المرفوضة هي التي جرت على تطبيق Amvora وموقع Amvora و Tartaros.'])) + '</p></section>';
  }
  function weak(s){
    const w = s.weak || {}, row = (name, v, all, good, extra) => ({ v: v, name: name, tone: good ? '' : 'warn', text: ltr(n0(v) + ' / ' + n0(all)) + (extra || ''), all: all });
    const rows = [row(say(['Administrators with two-step verification', 'Administrateurs avec la double vérification', 'مديرون لديهم التحقق بخطوتين']), w.adminMfa, w.admins, w.adminMfa >= w.admins), row(say(['Members with two-step verification', 'Membres avec la double vérification', 'أعضاء لديهم التحقق بخطوتين']), w.mfa, w.members, w.mfa >= w.members / 2),
      row(say(['Members with a personal code', 'Membres avec un code personnel', 'أعضاء لديهم رمز شخصي']), w.pin, w.members, w.pin >= w.members * .8), row(say(['E-mails not confirmed', 'E-mails non confirmés', 'بريد غير مؤكد']), w.unconfirmed, w.members, !w.unconfirmed), row(say(['Sessions unused for 30 days', 'Connexions sans usage depuis 30 jours', 'جلسات دون استخدام منذ 30 يوماً']), w.old, w.sessions, !w.old)];
    return list(say(['Weak points', 'Points faibles', 'نقاط الضعف']), '', '<ol class="aw-rank">' + rows.map((x, i) => '<li style="--i:' + i + '"><span class="r-n"><span>' + esc(x.name) + '</span></span><span class="r-v">' + x.text + '</span><span class="r-b"><i class="' + x.tone + '" style="width:' + (x.all ? Math.min(100, x.v / x.all * 100).toFixed(1) : 0) + '%"></i></span></li>').join('') + '</ol>' +
      (w.me ? '' : '<button type="button" class="btn btn-primary aw-mfa" data-aw="mfa">' + icon('shield', 18) + '<span>' + esc(say(['Turn on two-step verification', 'Activer ma double vérification', 'تفعيل التحقق بخطوتين'])) + '</span></button>'));
  }
  function quarantine(s){
    const q = s.quarantine || [];
    return '<section class="adm-card aw-p"><header class="aw-h"><h2>' + esc(t('sec.quarT')) + '</h2><small>' + esc(many(Number(s.blocked) || 0, ['blocked account', 'blocked accounts'], ['compte bloqué', 'comptes bloqués'], 'حسابات محظورة')) + '</small></header>' +
      (q.length ? q.map(x => '<article class="ad-item"><div class="ad-row"><div class="ad-who"><b class="ltr" dir="ltr" data-latin>' + esc(x.ip) + '</b><small>' + esc(t('sec.why.' + x.reason) || x.reason) + ' · ' + esc(t('sec.until')) + ' ' + esc(SENTINEL.time(x.until)) + '</small></div><button type="button" class="btn btn-secondary" data-sec-ip="' + esc(x.ip) + '">' + esc(t('sec.free')) + '</button></div></article>').join('') : '<p class="aw-none">' + esc(t('sec.noQuar')) + '</p>') +
      '<h3 class="aw-h3">' + esc(t('sec.rules')) + '</h3><ul class="sec-rules">' + ['sec.r1', 'sec.r2', 'sec.r3', 'sec.r4'].map(k => '<li>' + icon('check', 16) + '<span>' + esc(t(k)) + '</span></li>').join('') + '</ul></section>';
  }
  const secHtml = () => '<div id="aw-sec">' + (D.sec ? '' : '<section class="adm-card">' + skeletonRows(4) + '</section>') + '</div>';

  /* ---------- pose à l'écran ---------- */
  /* les graphiques déjà dessinés reviennent tels quels tant que leurs chiffres, la langue et la période sont les mêmes */
  function keep(name, host, key, html, draw){
    const k = D.keep[name];
    if (k && k.key === key){ host.replaceWith(k.node); return; }
    host.innerHTML = html(); D.keep[name] = { key: key, node: host };
    engine().then(G => { if (host.isConnected && D.keep[name] && D.keep[name].node === host) draw(G); }).catch(e => { console.error('[admin] graphiques', e); host.querySelectorAll('.x-plot').forEach(p => { p.className = 'aw-none'; p.textContent = t('ad.err'); }); delete D.keep[name]; });
  }
  function paintDash(){
    const h = document.getElementById('aw-dash'); if (!h) return;
    if (D.chartsBad){ h.innerHTML = '<section class="adm-card"><p class="aw-none">' + esc(t('ad.err')) + '</p><button type="button" class="btn btn-secondary" data-aw="charts">' + esc(t('ad.retry')) + '</button></section>'; return; }
    if (!D.charts){ h.innerHTML = '<section class="adm-card">' + skeletonRows(4) + '</section>'; return; }
    keep('dash', h, LANG + D.days + D.charts.key, dashInner, dashDraw);
  }
  function paintSec(){
    const h = document.getElementById('aw-sec'), s = D.sec; if (!h || !s) return;
    h.innerHTML = state(s) + guards(s) + alerts(s) + logins(s) + '<div id="aw-plots"></div><div class="aw-grid">' + weak(s) + quarantine(s) + '</div>';
    keep('sec', document.getElementById('aw-plots'), LANG + D.sDays + s.key, () => secPlots(s), secDraw);
  }
  const stamp = (o, ks) => { o.key = JSON.stringify(ks.map(k => o[k])); return o; };
  async function loadCharts(){
    try { D.charts = stamp(await rpc('admin_charts', { p_days: D.days }), ['series', 'heat', 'types', 'held', 'credits', 'wd', 'top']); D.chartsBad = false; } catch(e){ console.warn('[admin] charts', e); D.chartsBad = !D.charts; }
    paintDash();
  }
  async function loadSec(){ D.sec = stamp(await rpc('admin_sentinel', { p_days: D.sDays }), ['series', 'heat', 'kinds', 'devices', 'nets']); D.seen = {}; }
  /* toutes les 20 secondes : l'heure du dernier passage et l'état se mettent à jour sur place ; une alerte nouvelle s'annonce, la liste ne bouge pas */
  async function tick(){
    if (!D.sec || !document.getElementById('aw-sec')) return;
    let s; try { s = await rpc('admin_sentinel', { p_days: D.sDays }); } catch(e){ return; }
    const h = document.getElementById('aw-sec'); if (!h || !D.sec) return;
    const had = new Set((D.sec.alerts || []).map(a => a.id)), fresh = (s.alerts || []).filter(a => !a.seen && a.sev >= 2 && !had.has(a.id)).length;
    D.sec.guards = s.guards; D.sec.at = s.at;
    const st = h.querySelector('.aw-state'); if (st) st.outerHTML = state(D.sec);
    const gs = h.querySelector('.aw-guards'); if (gs) gs.outerHTML = guards(D.sec).replace('aw-guards"', 'aw-guards still"');
    let bar = h.parentNode.querySelector('.tx-new');
    if (fresh && !bar){ h.insertAdjacentHTML('beforebegin', '<button type="button" class="tx-new" data-ad="reload"></button>'); bar = h.parentNode.querySelector('.tx-new'); }
    if (bar && fresh) bar.textContent = say(['New alerts ({n}), refresh', 'Nouvelles alertes ({n}), actualiser', 'تنبيهات جديدة ({n})، تحديث']).replace('{n}', fresh);
  }
  async function seen(id, btn){
    btn.disabled = true;
    try {
      await rpc('admin_sentinel_seen', { p_id: id });
      (D.sec.alerts || []).forEach(a => { if (id == null || a.id === id) D.seen[a.id] = 1; });
      const h = document.getElementById('aw-sec'); if (!h) return;
      h.querySelectorAll('[data-aw-al]').forEach(li => { const a = D.sec.alerts.find(x => String(x.id) === li.getAttribute('data-aw-al')); if (a && (id == null || a.id === id)) li.outerHTML = alertRow(a); });
      const st = h.querySelector('.aw-state'), gs = h.querySelector('.aw-guards'); if (st) st.outerHTML = state(D.sec); if (gs) gs.outerHTML = guards(D.sec).replace('aw-guards"', 'aw-guards still"');
      if (id == null) btn.remove();
    } catch(e){ btn.disabled = false; toast(t('ad.e.generic'), 'error'); }
  }
  document.addEventListener('toggle', e => { if (e.target.matches && e.target.matches('.aw-what')) D.what = e.target.open; }, true);
  document.addEventListener('click', e => {
    const o = e.target.closest && e.target.closest('[data-aw-open]'); if (o) return AdminDY.open(o.getAttribute('data-aw-open'));
    const b = e.target.closest && e.target.closest('#dy-control [data-aw]'); if (!b) return;
    const [a, v] = b.getAttribute('data-aw').split(':');
    if (a === 'days'){ D.days = Number(v); press(b); loadCharts(); }
    else if (a === 'charts'){ D.chartsBad = false; paintDash(); loadCharts(); }
    else if (a === 'sdays'){ D.sDays = Number(v); press(b); loadSec().then(paintSec).catch(() => toast(t('ad.err'), 'error')); }
    else if (a === 'only' || a === 'more'){ if (a === 'only') D.only = v; else D.more[v] = 1; const h = document.getElementById(v === 'al' ? 'aw-sec' : 'aw-logins'); if (!h) return; if (v === 'al') h.querySelector('.aw-als').closest('section').outerHTML = alerts(D.sec); else h.outerHTML = logins(D.sec); }
    else if (a === 'seen') seen(Number(v), b);
    else if (a === 'seenall') seen(null, b);
    else if (a === 'mfa'){ R.go('settings'); requestAnimationFrame(() => { const x = document.getElementById('set-a-sec'); if (x) x.scrollIntoView({ block: 'start' }); }); }
  });
  const press = b => b.parentNode.querySelectorAll('[aria-pressed]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  return { dashHtml, secHtml, paintDash, paintSec, loadCharts, loadSec, tick, spark, series, state: D };
})();
