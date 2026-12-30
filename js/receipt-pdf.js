/* =====================================================================
   Amvora — reçu PDF au format téléphone (20.1.1.105, demandes du propriétaire du 30/12/2026 : « Intègre Adobe pour les reçus PDF… qu'on peut partager, générés chaque fois »,
   puis « un reçu PDF version mobile, une autre apparence, chiffres plus petits »). Une page de la largeur d'un téléphone, dont la hauteur suit le contenu.
   Le fond et la marque viennent d'Adobe Express (brand/receipt/, tools/receipt/) ; les valeurs et le motif (js/receipt-flow.js) sont écrits ICI, sur l'appareil : aucune donnée
   d'une personne ne part chez Adobe. Ni adresse du site, ni « reçu, pas une facture fiscale », ni montant en lettres (demandes du propriétaire).
   Chargé à la demande (jamais dans le paquet) :  AmvReceiptPdf.build(op, { lang, link, check }) -> Promise<Uint8Array>
   op = les données du reçu à l'écran (rcOperation) + { account, sender, proof, proofKind } ; une valeur absente n'a pas de ligne, rien n'est inventé.
   ===================================================================== */
(function (G) {
  'use strict';
  /* Identité de l'entreprise, imprimée sur chaque reçu. Vide = la ligne n'existe pas. Ne remplir qu'avec les données exactes données par le propriétaire (registre du commerce). */
  var COMPANY = { name: 'Amvora', legal: '', legalAr: '', cr: '', vat: '', licence: '', address: '', addressAr: '', phone: '', email: 'yordigitalefinance@gmail.com' };

  var HERE = (document.currentScript && document.currentScript.src) || '/js/receipt-pdf.js', ROOT = HERE.replace(/js\/receipt-pdf\.js.*$/, '');
  var NIGHT = [7, 10, 19], INK = '.957 .965 .984', SOFT = '.604 .655 .784', LINE = '.13 .165 .286', DARK = '.043 .071 .149';

  /* ---------------- Textes : arabe, anglais, français ---------------- */
  var L = {
    title: ['إيصال معاملة', 'Transaction receipt', 'Reçu de transaction'],
    ref: ['رقم الإيصال', 'Receipt No.', 'N° du reçu'], date: ['التاريخ والوقت', 'Date and time', 'Date et heure'], conf: ['تاريخ التأكيد', 'Confirmed on', 'Confirmé le'],
    from: ['من', 'From', 'De'], to: ['إلى', 'To', 'À'], account: ['حساب Amvora', 'Amvora account', 'Compte Amvora'], bank: ['البنك', 'Bank', 'Banque'], service: ['البنك أو الخدمة', 'Bank or service', 'Banque ou service'],
    operator: ['المشغل', 'Operator', 'Opérateur'],
    paid: ['المبلغ المدفوع', 'Amount paid', 'Montant payé'], got: ['المبلغ المستلم', 'Amount received', 'Montant reçu'], price: ['السعر', 'Price', 'Prix'], fee: ['الرسوم', 'Fee', 'Frais'], net: ['رسوم الشبكة', 'Network fee', 'Frais de réseau'],
    total: ['الإجمالي', 'Total', 'Total'], address: ['عنوان الوجهة', 'To address', 'Adresse de destination'], hash: ['معرف العملية', 'Transaction hash', 'Hash de transaction'],
    'p.bank': ['مرجع البنك', 'Bank reference', 'Référence de la banque'], 'p.tid': ['رقم العملية (TID)', 'Transaction ID (TID)', 'N° d’opération (TID)'], 'p.provider': ['مرجع المزود', 'Provider reference', 'Référence du prestataire'], 'p.bill': ['مرجع الفاتورة', 'Bill reference', 'Référence de la facture'],
    swap: ['تحويل عملات', 'Currency swap', 'Échange'], send: ['إرسال إلى مستخدم', 'Transfer to a user', 'Envoi à un utilisateur'], credit: ['أموال مستلمة', 'Funds received', 'Fonds reçus'], withdraw_bank: ['سحب بنكي', 'Bank withdrawal', 'Retrait bancaire'],
    withdraw_crypto: ['سحب عملة رقمية', 'Crypto withdrawal', 'Retrait crypto'], topup: ['تحويل رصيد', 'Credit transfer', 'Transfert de crédit'], transfer: ['تحويل أموال', 'Money transfer', 'Transfert d’argent'], bill: ['دفع فاتورة', 'Bill payment', 'Paiement de facture'], gift: ['بطاقة هدية', 'Gift card', 'Carte cadeau'],
    late: ['قد يتأخر البنك في إيداع المبلغ. تحقق من حسابك باستخدام مرجع البنك.', 'The bank may take time to credit the amount. Check your account with the bank reference.', 'La banque peut mettre du temps à verser le montant. Vérifiez votre compte avec la référence de la banque.'],
    open: ['افتح هذا الإيصال', 'Open this receipt', 'Ouvrir ce reçu'], same: ['من الحساب نفسه', 'From the same account', 'Depuis le même compte'],
    check: ['تحقق عبر الإنترنت', 'Verify online', 'Vérifier en ligne'], tap: ['امسح الرمز أو المسه', 'Scan or tap the code', 'Scannez ou touchez le code'],
    cr: ['السجل التجاري', 'C.R. No.', 'N° de registre (C.R.)'], vat: ['الرقم الضريبي', 'VAT No.', 'N° de TVA'], licence: ['الترخيص', 'Licence', 'Licence'],
    issued: ['صدر إلكترونيا', 'Issued electronically', 'Émis par voie électronique']
  };

  /* ---------------- Nombres et dates : la forme d'Oman, la même dans les deux langues ---------------- */
  function num(n, min, max) { return new Intl.NumberFormat('en-US', { minimumFractionDigits: min, maximumFractionDigits: Math.max(min, max == null ? 8 : max) }).format(n); }
  /* décimales affichées au moins (js/screens/receipt.js : rcDec) */
  function dec0(a, n) { var b = { BTC: 5, ETH: 4, LTC: 4, SOL: 3, BNB: 3 }[a] || 2, v = Math.abs(Number(n) || 0); return v > 0 && v < Math.pow(10, -b) ? Math.min(8, Math.ceil(-Math.log10(v)) + 1) : b; }
  function money(n, asset, dec) { var a = String(asset || ''); return a === 'OMR' ? num(n, 3, 3) : num(n, dec == null ? dec0(a, n) : dec, 8); }
  function when(t) { var p = {}; new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Muscat' }).formatToParts(new Date(t)).forEach(function (x) { p[x.type] = x.value; }); return p.day + '/' + p.month + '/' + p.year + '  ' + p.hour + ':' + p.minute + ' (GMT+4)'; }

  /* ---------------- Ce que dit le reçu : le trajet (de → à), le montant, les faits ---------------- */
  function model(d) {
    var r = [], add = function (k, v) { if (v != null && String(v).trim() !== '') r.push([k, String(v)]); }, amt = function (n, a, dec) { return money(n, a, dec) + ' ' + a; }, fee = Number(d.fee) || 0, fa = d.feeAsset || d.asset, me = d.sender || d.account || 'Amvora';
    /* une extrémité du trajet : deux lignes au plus, jamais deux fois la même chose */
    var end = function () { var o = []; for (var i = 0; i < arguments.length; i++) { var v = String(arguments[i] == null ? '' : arguments[i]).trim(); if (v && o.indexOf(v) < 0 && o.length < 2) o.push(v); } return o; }, short = function (v) { v = String(v || ''); return v.length > 18 ? v.slice(0, 8) + '…' + v.slice(-6) : v; };
    var from = end(me), to = [], ends = ['from', 'to'], who = d.recipient || {};
    add('ref', d.ref); if (d.times && d.times[0]) add('date', when(d.times[0]));
    if (d.times && d.times[2] && d.times[0] && Math.abs(d.times[2] - d.times[0]) > 60000) add('conf', when(d.times[2]));
    if (d.type === 'swap') { ends = ['paid', 'got']; from = d.pay ? end(amt(d.pay.amount, d.pay.asset, d.pay.decimals)) : from; to = end(amt(d.amount, d.asset, d.decimals)); add('account', d.account); if (d.price) add('price', '1 ' + (d.priceBase || d.asset) + ' = ' + money(d.price, d.priceAsset, d.priceDec) + ' ' + d.priceAsset); add('fee', amt(fee, fa, d.feeDec)); }
    if (d.type === 'send') { to = end(who.name, who.id); add('fee', amt(fee, fa, d.feeDec)); }
    if (d.type === 'credit') { from = end.apply(null, String(d.source || 'Amvora').split(' · ')); to = end(d.account); }
    if (d.type === 'withdraw_bank') { to = end(d.beneficiary || d.bank, d.iban); add('bank', d.bank); add('fee', amt(fee, fa, 3)); add('total', amt(d.amount + fee, d.asset, 3)); }
    if (d.type === 'withdraw_crypto') { to = end(short(d.to), d.network); add('net', amt(fee, fa, d.decimals)); add('total', amt(d.amount + fee, d.asset, d.decimals)); add('address', d.to); add('hash', d.hash); }
    if (d.type === 'topup') { to = end(d.name, d.number); add('operator', d.operator); }
    if (d.type === 'transfer') { to = end(d.name, d.number); add('service', d.service); if (fee > 0) add('fee', amt(fee, fa, d.feeDec)); if (d.total != null && Math.abs(d.total - d.amount) > 1e-9) add('total', amt(d.total, d.asset, d.decimals)); }
    if (d.type === 'bill') to = end(d.operator, d.number);
    if (d.type === 'gift') to = end(d.operator, d.card);
    if (d.proof) add(L['p.' + d.proofKind] ? 'p.' + d.proofKind : 'p.provider', d.proof);
    return { rows: r, ends: ends, from: from, to: to, amount: money(d.amount, d.asset, d.decimals), asset: d.asset, late: d.type === 'transfer' && d.proofKind === 'bank' && !!d.proof };
  }

  /* ---------------- Texte : sens de lecture, formes arabes, lettres -> glyphes ---------------- */
  var AR = /[\u0600-\u06FF]/, DIG = /[0-9]/;
  function clean(s) { return String(s).normalize('NFC').replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, '').replace(/[\u064B-\u065F\u0670]/g, '').replace(/[\u00A0\u202F\u2009\t\r\n]/g, ' '); }
  function kind(c) { return DIG.test(c) ? 'N' : /[\u061B\u061F\u060C]/.test(c) ? 'O' : AR.test(c) ? 'R' : /\p{L}/u.test(c) ? 'L' : 'O'; }
  /* règle Unicode du sens de lecture, réduite à ce qu'un reçu contient : arabe, latin, nombres, ponctuation */
  function visual(s, rtl) {
    var ch = Array.from(s), k = ch.map(kind), n = ch.length, base = rtl ? 'R' : 'L', i, j;
    for (i = 1; i < n - 1; i++) if (/[.,:\/\-]/.test(ch[i]) && k[i - 1] === 'N' && k[i + 1] === 'N') k[i] = 'N';
    for (i = 0; i < n; i++) if (/[%+#\u2212]/.test(ch[i]) && (k[i + 1] === 'N' || k[i - 1] === 'N')) k[i] = 'N';
    for (i = 0, j = base; i < n; i++) { if (k[i] === 'L' || k[i] === 'R') j = k[i]; else if (k[i] === 'N' && j === 'L') k[i] = 'L'; }
    var side = function (x) { return x === 'L' ? 'L' : x ? 'R' : base; };
    for (i = 0; i < n; i++) if (k[i] === 'O') { for (j = i; j < n && k[j] === 'O'; j++); var a = i ? side(k[i - 1]) : base, b = j < n ? side(k[j]) : base; for (; i < j; i++) k[i] = a === b ? a : base; i--; }
    var lv = k.map(function (x) { return rtl ? (x === 'R' ? 1 : 2) : (x === 'L' ? 0 : x === 'R' ? 1 : 2); }), idx = ch.map(function (_, q) { return q; }), top = Math.max.apply(null, lv.concat(0));
    for (var l = top; l > 0; l--) for (i = 0; i < n; i++) if (lv[idx[i]] >= l) { for (j = i; j < n && lv[idx[j]] >= l; j++); idx.splice.apply(idx, [i, j - i].concat(idx.slice(i, j).reverse())); i = j; }
    var mir = { '(': ')', ')': '(', '[': ']', ']': '[', '<': '>', '>': '<', '\u00AB': '\u00BB', '\u00BB': '\u00AB' };
    return idx.map(function (q) { return { c: lv[q] & 1 && mir[ch[q]] || ch[q], i: q, r: lv[q] & 1 }; });
  }
  /* un mot arabe -> glyphes, dans l'ordre visuel (droite à gauche) ; identique à HarfBuzz (tests/ux/receipt-shaping.json) */
  function shape(word, F) {
    var c = Array.from(word), g = [], pre = function (x) { return F.forms[x] && F.forms[x][2]; }, post = function (x) { return F.forms[x] && F.forms[x][1]; };
    c.forEach(function (x, i) { var f = F.forms[x], a = i > 0 && pre(c[i - 1]) && post(x), b = i < c.length - 1 && pre(x) && post(c[i + 1]); g.push(f ? (a && b ? f[3] : a ? f[1] : b ? f[2] : f[0]) || f[0] : F.map[x]); });
    for (var i = 0; i < g.length - 1; i++) F.lig.forEach(function (q) { if (g[i] === q[0] && g[i + 1] === q[1]) g.splice(i, 2, q[2]); });
    var last = null;
    F.calt.reduce(function (o, q) { if (q[3] !== last) { o.push([]); last = q[3]; } o[o.length - 1].push(q); return o; }, []).forEach(function (set) {
      for (var i = 0; i < g.length; i++) set.some(function (q) { var m = q[1].filter(function (z) { return z[0] === g[i]; })[0]; if (!m || q[0].length && q[0].indexOf(g[i - 1]) < 0 || q[2].length && q[2].indexOf(g[i + 1]) < 0) return false; g[i] = m[1]; return true; });
    });
    return g.reverse();
  }
  var hex4 = function (n) { return ('000' + n.toString(16)).slice(-4); }, f2 = function (n) { return String(Math.round(n * 100) / 100); };
  function utf16(s) { var o = 'FEFF'; for (var i = 0; i < s.length; i++) o += hex4(s.charCodeAt(i)); return o.toUpperCase(); }

  /* une ligne de texte prête à poser : morceaux par police + largeur pour un corps de 1 ; null = une lettre manque à nos polices */
  function line(M, str, bold, rtl) {
    var s = clean(str), A = M.fonts[bold ? 'b' : 'r'], N = M.fonts[bold ? 'B' : 'R'], out = [], w = 0, miss = false, v = visual(s, rtl);
    var put = function (f, ids, adv, k) { var p = out[out.length - 1]; if (!p || p.f !== f) out.push(p = { f: f, h: '', k: k }); ids.forEach(function (g) { p.h += hex4(g); w += adv[g] / 1000 * k; }); };
    for (var i = 0; i < v.length; i++) {
      if (v[i].r && AR.test(v[i].c) && A.map[v[i].c]) { var j = i; while (j < v.length && AR.test(v[j].c) && A.map[v[j].c]) j++; put(bold ? 'FC' : 'FA', shape(v.slice(i, j).map(function (x) { return x.c; }).reverse().join(''), A), A.adv, 1.06); i = j - 1; continue; }
      var g = N.map[v[i].c]; if (g == null) { miss = true; continue; }
      put(bold ? 'FB' : 'FR', [g], N.adv, 1);
    }
    return { parts: out, w: w, src: s, miss: miss, bold: bold, rtl: rtl };
  }

  /* ---------------- Le fichier ---------------- */
  var _model = null;
  function get(u, how) { return fetch(ROOT + 'assets/receipt/' + u, how || {}).then(function (r) { if (!r.ok) throw new Error('receipt ' + r.status); return r; }); }
  /* les deux fichiers vont ensemble (la table contient les adresses du modèle) : s'ils ne correspondent pas, ils sont relus sans mémoire */
  function load(again) {
    if (_model && !again) return _model;
    var how = again ? { cache: 'reload' } : {};
    return (_model = get('amvora-recu.json', how).then(function (r) { return r.json(); }).then(function (m) { return get('amvora-recu.pdf?v=' + m.id, how).then(function (r) { return r.arrayBuffer(); }).then(function (b) { return [m, b]; }); }).then(function (a) {
      var M = a[0]; M.bytes = new Uint8Array(a[1]); var tail = ''; for (var i = Math.max(0, M.bytes.length - 260); i < M.bytes.length; i++) tail += String.fromCharCode(M.bytes[i]);
      if (tail.indexOf(M.id) < 0 || tail.indexOf('startxref\n' + M.xref) < 0) { if (again) throw new Error('receipt template mismatch'); return load(true); }
      return M;
    }).catch(function (e) { _model = null; throw e; }));
  }
  function bytes(s) { var o = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) o[i] = s.charCodeAt(i) & 255; return o; }
  function join(a) { var n = 0; a.forEach(function (x) { n += x.length; }); var o = new Uint8Array(n); n = 0; a.forEach(function (x) { o.set(x, n); n += x.length; }); return o; }
  function pack(u) {
    if (typeof CompressionStream !== 'function') return Promise.resolve([u, '']);
    try { return new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer().then(function (b) { return [new Uint8Array(b), '/Filter/FlateDecode']; }, function () { return [u, '']; }); } catch (e) { return Promise.resolve([u, '']); }
  }

  /* la langue de la personne d'abord, l'arabe ensuite (l'anglais ensuite, sur un reçu en arabe) ; la page arabe est le miroir des deux autres */
  function build(d, o) {
    o = o || {}; var li = o.lang === 'ar' ? 0 : o.lang === 'fr' ? 2 : 1, rtl = !li, link = o.link || '';
    return load().then(function (M) {
      var out = [], pics = [], H = M.h, W = M.w, X0 = 24, X1 = W - X0, GAP = 16, COL = (X1 - X0 - GAP) / 2, FULL = X1 - X0, m = model(d), t = function (k) { return L[k][li]; }, a = function (k) { return L[k][rtl ? 1 : 0]; };
      var px = function (x) { return rtl ? W - x : x; }, py = function (y) { return f2(H - y); }, width = function (v, size, bold) { return line(M, v, bold, AR.test(v)).w * size; };
      /* un mot écrit dans une écriture que nos polices n'ont pas (bengali, cyrillique…) : dessiné par l'appareil, posé comme une image */
      function raster(ln, size, color) {
        var k = 6, c = document.createElement('canvas'), g = c.getContext('2d'), font = (ln.bold ? 600 : 400) + ' ' + size * k + 'px system-ui,sans-serif'; g.font = font; c.width = Math.max(1, Math.ceil(g.measureText(ln.src).width) + 2 * k); c.height = Math.ceil(size * k * 1.6);
        g.font = font; g.direction = ln.rtl ? 'rtl' : 'ltr'; g.textAlign = 'left'; g.fillText(ln.src, k, size * k * 1.15); var q = g.getImageData(0, 0, c.width, c.height).data, u = new Uint8Array(c.width * c.height); for (var i = 0; i < u.length; i++) u[i] = q[i * 4 + 3];
        pics.push({ w: c.width, h: c.height, a: u, rgb: color.split(' ').map(function (v) { return Math.round(v * 255); }) }); return { n: pics.length, w: c.width / k, h: c.height / k };
      }
      /* x se compte depuis le bord où commence la lecture ; at : 's' = posé au début, 'e' = à la fin */
      function text(str, x, y, size, z) {
        z = z || {}; var ln = line(M, str, z.bold, AR.test(str)), s = size, col = z.color || INK, right = (z.at === 'e') !== rtl, pos = function (w) { return right ? px(x) - w : px(x); };
        if (z.max && ln.w * s > z.max) s = Math.max(z.min || 5, z.max / ln.w);
        if (ln.miss) { var p = raster(ln, s, col); out.push('/Span<</ActualText<' + utf16(ln.src) + '>>>BDC q ' + f2(p.w) + ' 0 0 ' + f2(p.h) + ' ' + f2(pos(p.w)) + ' ' + f2(H - y - p.h + s * 1.15) + ' cm /P' + p.n + ' Do Q EMC'); return p.w; }
        out.push('BT ' + col + ' rg 1 0 0 1 ' + f2(pos(ln.w * s)) + ' ' + py(y) + ' Tm ' + ln.parts.map(function (q) { return '/' + q.f + ' ' + f2(s * q.k) + ' Tf<' + q.h + '>Tj'; }).join(' ') + ' ET');
        return ln.w * s;
      }
      /* un texte sur plusieurs lignes : coupé aux espaces ; une adresse ou une empreinte, en parts égales */
      function wrap(v, size, bold, room) {
        if (width(v, size, bold) <= room) return [v];
        var o = ['']; if (/\s/.test(v)) { v.split(/\s+/).forEach(function (q) { var c = o[o.length - 1]; if (c && width(c + ' ' + q, size, bold) > room) o.push(q); else o[o.length - 1] = c ? c + ' ' + q : q; }); return o; }
        var n = Math.ceil(v.length / Math.ceil(width(v, size, bold) * 1.02 / room)); return v.match(new RegExp('.{1,' + n + '}', 'gu'));
      }
      function lines(v, x, y, step, size, z, room) { var l = wrap(v, size, z.bold, room); l.forEach(function (q, i) { text(q, x, y + i * step, size, Object.assign({ max: room, min: 5 }, z)); }); return l.length; }
      var rule = function (y) { out.push(LINE + ' RG .5 w ' + X0 + ' ' + py(y) + ' m ' + X1 + ' ' + py(y) + ' l S'); };
      var disc = function (x, y, r, c) { var k = r * .5523, X = px(x), Y = H - y; out.push(c + ' rg ' + f2(X + r) + ' ' + f2(Y) + ' m ' + [[r, k, k, r, 0, r], [-k, r, -r, k, -r, 0], [-r, -k, -k, -r, 0, -r], [k, -r, r, -k, r, 0]].map(function (q) { return q.map(function (v, i) { return f2((i % 2 ? Y : X) + v); }).join(' ') + ' c'; }).join(' ') + ' f'); };
      var tint = function (v, k) { return G.AmvFlow.color(v).map(function (x, i) { return Math.round((x * k + NIGHT[i] * (1 - k)) / 255 * 1000) / 1000; }).join(' '); };

      /* titre, en face de la marque (qui reste à gauche dans les trois langues) */
      var tz = rtl ? { x: X0, at: 's' } : { x: X1, at: 'e' }; text(t('title'), tz.x, 36, 12, { bold: 1, at: tz.at }); text(a('title'), tz.x, 50, 9.6, { color: SOFT, at: tz.at });

      /* le trajet : une ligne pour chaque couleur, de l'expéditeur au destinataire */
      var way = G.AmvFlow.of(d.ref), n = G.AmvFlow.lines, S = 26, R = 3.2, xa = X0 + R, xb = X1 - R, cy = 121, amp = 43; out.push('q .45 w 1 J 1 j');
      for (var i = 0; i < n; i++) {
        var c = i / (n - 1), P = []; for (var k = 0; k <= S; k++) P.push([px(xa + (xb - xa) * k / S), H - cy + amp * way(k / S, c - .5, 0)]);
        out.push(tint(c, .84) + ' RG ' + f2(P[0][0]) + ' ' + f2(P[0][1]) + ' m ' + P.slice(1).map(function (e, k) { var b = P[k], u = P[Math.max(k - 1, 0)], g = P[Math.min(k + 2, S)]; return [b[0] + (e[0] - u[0]) / 6, b[1] + (e[1] - u[1]) / 6, e[0] - (g[0] - b[0]) / 6, e[1] - (g[1] - b[1]) / 6, e[0], e[1]].map(f2).join(' ') + ' c'; }).join(' ') + ' S');
      }
      out.push('Q'); disc(xa, cy, R, tint(0, 1)); disc(xb, cy, R, tint(1, 1));

      /* les deux extrémités */
      var y = 186, tall = Math.max.apply(null, [m.from, m.to].map(function (e, i) {
        var at = i ? 'e' : 's', x = i ? X1 : X0, w = text(t(m.ends[i]), x, y, 9.4, { color: SOFT, at: at }), h = 0; text(a(m.ends[i]), i ? x - w - 7 : x + w + 7, y, 9.4, { color: SOFT, at: at });
        if (e[0]) h = lines(e[0], x, y + 17, 14, 11.6, { bold: 1, at: at }, COL) * 14; if (e[1]) h += lines(e[1], x, y + 17 + h, 13, 10.2, { color: SOFT, at: at }, COL) * 13; return h;
      })); y += 17 + tall + 4;

      /* le montant, en chiffres seulement, et le type d'opération */
      rule(y); var kw = Math.max(width(t(d.type), 11, 1), width(a(d.type), 9.6)), uw = width(m.asset, 10.4), big = Math.min(19, (FULL - kw - uw - 24) / width(m.amount, 1, 1)), mw = width(m.amount, big, 1), x = rtl ? uw + 5 : 0;
      text(m.amount, X0 + x, y + 32, big, { bold: 1 }); text(m.asset, X0 + (rtl ? 0 : mw + 5), y + 32, 10.4, { color: SOFT });
      text(t(d.type), X1, y + 24, 11, { bold: 1, at: 'e' }); text(a(d.type), X1, y + 38, 9.6, { color: SOFT, at: 'e' }); y += 52; rule(y);

      /* les faits, deux par ligne ; une valeur longue (adresse, empreinte) prend toute la largeur */
      var one = [], wide = []; m.rows.forEach(function (r) { (width(r[1], 10.2, 1) > COL ? wide : one).push(r); }); if (one.length % 2) wide.unshift(one.pop());
      var fact = function (r, x, w) { var lw = width(t(r[0]), 9.4), aw = width(a(r[0]), 9.4), k = Math.min(1, (w - 6) / (lw + aw)); text(t(r[0]), x, y + 18, 9.4 * k, { color: SOFT }); text(a(r[0]), x + w, y + 18, 9.4 * k, { color: SOFT, at: 'e' }); return lines(r[1], x, y + 34, 14, 11, { bold: 1, max: w }, w * (width(r[1], 10.2, 1) > w ? 1 : 1.1)); };
      for (i = 0; i < one.length; i += 2) { fact(one[i], X0, COL); fact(one[i + 1], X0 + COL + GAP, COL); y += 46; rule(y); }
      wide.forEach(function (r) { y += 32 + fact(r, X0, FULL) * 14; rule(y); });
      if (m.late) { y += 18; y += lines(t('late'), X0, y, 13.5, 9.8, {}, FULL) * 13.5 + 2; y += lines(a('late'), X1, y, 13.5, 9.8, { color: SOFT, at: 'e' }, FULL) * 13.5 - 1; rule(y); }

      /* code : il ouvre la vérification en ligne, pour tout le monde (o.check) ; sans ce lien, le reçu dans l'application, pour la personne connectée au même compte */
      var box = null; if (link && typeof G.qrcode === 'function') {
        y += 20; var q = G.qrcode(0, 'M'), B = 88, bx = rtl ? X1 - B : X0, r = 11, z = r * .4477; q.addData(link); q.make(); var qn = q.getModuleCount(), u = (B - 18) / qn, p = [];
        out.push('1 1 1 rg ' + [[bx + r, y, 'm'], [bx + B - r, y, 'l'], [bx + B - z, y, bx + B, y + z, bx + B, y + r, 'c'], [bx + B, y + B - r, 'l'], [bx + B, y + B - z, bx + B - z, y + B, bx + B - r, y + B, 'c'], [bx + r, y + B, 'l'], [bx + z, y + B, bx, y + B - z, bx, y + B - r, 'c'], [bx, y + r, 'l'], [bx, y + z, bx + z, y, bx + r, y, 'c']].map(function (g) { return g.map(function (v, i) { return typeof v === 'string' ? v : f2(i % 2 ? H - v : v); }).join(' '); }).join(' ') + ' f');
        for (i = 0; i < qn; i++) for (k = 0; k < qn; k++) if (q.isDark(i, k)) { var e = k; while (e < qn && q.isDark(i, e)) e++; p.push(f2(bx + 9 + k * u) + ' ' + f2(H - y - 9 - (i + 1) * u) + ' ' + f2((e - k) * u) + ' ' + f2(u) + ' re'); k = e; } out.push(DARK + ' rg ' + p.join(' ') + ' f');
        var tx = X0 + B + 16; var w1 = o.check ? 'check' : 'open', w2 = o.check ? 'tap' : 'same'; text(t(w1), tx, y + 28, 12, { bold: 1 }); text(t(w2), tx, y + 43, 9.8, { color: SOFT }); text(a(w1), tx, y + 63, 11, {}); text(a(w2), tx, y + 77, 9.6, { color: SOFT });
        box = [X0, y, X1, y + B]; y += B;
      }
      /* émetteur */
      var C = COMPANY, both = function (l, r, size, col, bold) { if (l) text(l, X0, y, size, { color: col, bold: bold, max: r ? FULL * .56 : FULL }); if (r) text(r, X1, y, size, { color: col, bold: bold, at: 'e', max: FULL * (l ? .42 : 1) }); y += size + 5; };
      y += 24; if (C.legal || C.legalAr) { both(C.legal || C.name, C.legalAr, 10.4, INK, 1); both([C.phone, C.email].filter(Boolean).join('   '), '', 9.2, SOFT); } else { both(C.name, '', 10.4, INK, 1); y -= 15.4; both('', [C.phone, C.email].filter(Boolean).join('   '), 9.2, SOFT); y += 1.2; }
      [['cr', C.cr], ['vat', C.vat], ['licence', C.licence]].forEach(function (z) { if (z[1]) both(t(z[0]) + ' ' + z[1], a(z[0]) + ' ' + z[1], 9.2, SOFT); });
      if (C.address || C.addressAr) both(C.address, C.addressAr, 9.2, SOFT);
      var iw = text(t('issued'), X0, y, 8.6, { color: SOFT }); text(when(o.now || Date.now()), X0 + iw + 6, y, 8.6, { color: SOFT }); text(a('issued'), X1, y, 8.6, { color: SOFT, at: 'e' }); y += 13.6; var bottom = f2(H - y - 10);

      var now = new Date(o.now || Date.now()).toISOString().replace(/[-:T]/g, '').slice(0, 14), N = M.size, objs = [], esc = function (s) { return s.replace(/[\\()]/g, '\\$&'); };
      return pack(bytes(out.join('\n'))).then(function (z) {
        return Promise.all(pics.map(function (p) { return pack(p.a); })).then(function (ps) {
          var add = function (id, dict, stream) { objs.push([id, stream ? join([bytes(id + ' 0 obj\n<<' + dict + '/Length ' + stream.length + '>>\nstream\n'), stream, bytes('\nendstream\nendobj\n')]) : bytes(id + ' 0 obj\n<<' + dict + '>>\nendobj\n')]); }, xo = M.xo;
          pics.forEach(function (_, i) { xo += '/P' + (i + 1) + ' ' + (N + 2 + i * 2) + ' 0 R'; });
          add(M.page, '/Type/Page/Parent ' + M.pages + ' 0 R/MediaBox[0 ' + bottom + ' ' + W + ' ' + H + ']/Resources<<' + M.rd + '/XObject<<' + xo + '>>>>/Contents[' + M.art + ' 0 R ' + N + ' 0 R]' + (box ? '/Annots[<</Type/Annot/Subtype/Link/F 4/Border[0 0 0]/Rect[' + [box[0], py(box[3]), box[2], py(box[1])].join(' ') + ']/A<</S/URI/URI(' + esc(link) + ')>>>>]' : ''));
          add(N, z[1], z[0]);
          add(N + 1, '/Title<' + utf16(a('title') + ' ' + t('title') + ' ' + d.ref) + '>/Author(Amvora)/Creator(Amvora)/Producer(Amvora, Adobe Express template)/CreationDate(D:' + now + 'Z)');
          pics.forEach(function (p, i) { add(N + 2 + i * 2, '/Type/XObject/Subtype/Image/Width 1/Height 1/ColorSpace/DeviceRGB/BitsPerComponent 8/SMask ' + (N + 3 + i * 2) + ' 0 R', new Uint8Array(p.rgb)); add(N + 3 + i * 2, '/Type/XObject/Subtype/Image/Width ' + p.w + '/Height ' + p.h + '/ColorSpace/DeviceGray/BitsPerComponent 8' + ps[i][1], ps[i][0]); });
          var all = [M.bytes, bytes('\n')], at = M.bytes.length + 1, ref = 'xref\n', rid = ''; objs.forEach(function (x) { ref += x[0] + ' 1\n' + ('000000000' + at).slice(-10) + ' 00000 n \n'; all.push(x[1]); at += x[1].length; });
          for (var i = 0; i < 16; i++) rid += ('0' + (z[0][(i * 37) % z[0].length] ^ (i * 11)).toString(16)).slice(-2);
          all.push(bytes(ref + 'trailer\n<</Size ' + (N + 2 + pics.length * 2) + '/Root ' + M.root + ' 0 R/Info ' + (N + 1) + ' 0 R/Prev ' + M.xref + '/ID[<' + M.id + '><' + rid + '>]>>\nstartxref\n' + at + '\n%%EOF\n'));
          return join(all);
        });
      });
    });
  }
  G.AmvReceiptPdf = { build: build, load: load, model: model, shape: function (w, bold) { return load().then(function (M) { return shape(w, M.fonts[bold ? 'b' : 'r']); }); }, visual: function (s, rtl) { return visual(clean(s), rtl).map(function (x) { return x.c; }).join(''); }, labels: L, company: COMPANY };
})(window);
