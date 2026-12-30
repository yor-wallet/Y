/* =====================================================================
   Amvora — reçu PDF (20.1.1.103, demande du propriétaire du 30/12/2026 : « Intègre Adobe pour les reçus PDF, bien designés, avec la forme légale d'Oman, qu'on peut partager, générés chaque fois »)
   Le dessin vient d'Adobe Express (brand/receipt/, tools/receipt/) ; les valeurs sont écrites ICI, sur l'appareil : aucune donnée d'une personne ne part chez Adobe.
   Chargé à la demande (jamais dans le paquet) :  AmvReceiptPdf.build(op, { lang, link }) -> Promise<Uint8Array>
   op = les données du reçu à l'écran (rcOperation) + { account, sender, proof, proofKind } ; une valeur absente n'a pas de ligne, rien n'est inventé.
   ===================================================================== */
(function (G) {
  'use strict';
  /* Identité de l'entreprise, imprimée sur chaque reçu. Vide = la ligne n'existe pas. Ne remplir qu'avec les données exactes données par le propriétaire (registre du commerce). */
  var COMPANY = { name: 'Amvora', legal: '', legalAr: '', cr: '', vat: '', licence: '', address: '', addressAr: '', phone: '', email: 'yordigitalefinance@gmail.com' };

  var HERE = (document.currentScript && document.currentScript.src) || '/js/receipt-pdf.js', ROOT = HERE.replace(/js\/receipt-pdf\.js.*$/, '');
  var INK = '.043 .071 .149', SOFT = '.31 .365 .478', LINE = '.867 .894 .965', BLUE = '.176 .31 .91';

  /* ---------------- Textes : arabe, anglais, français ---------------- */
  var L = {
    title: ['إيصال معاملة', 'Transaction receipt', 'Reçu de transaction'],
    ref: ['رقم الإيصال', 'Receipt No.', 'N° du reçu'], date: ['التاريخ والوقت', 'Date and time', 'Date et heure'], conf: ['تاريخ التأكيد', 'Confirmed on', 'Confirmé le'],
    account: ['حساب Amvora', 'Amvora account', 'Compte Amvora'], sender: ['المرسل', 'Sender', 'Expéditeur'], recipient: ['المستلم', 'Recipient', 'Destinataire'],
    beneficiary: ['المستفيد', 'Beneficiary', 'Bénéficiaire'], bank: ['البنك', 'Bank', 'Banque'], service: ['البنك أو الخدمة', 'Bank or service', 'Banque ou service'], iban: ['الحساب', 'Account', 'Compte'],
    number: ['الرقم', 'Number', 'Numéro'], name: ['الاسم', 'Name', 'Nom'], operator: ['المشغل', 'Operator', 'Opérateur'], shop: ['الخدمة', 'Service', 'Service'], card: ['البطاقة', 'Card', 'Carte'],
    paid: ['المبلغ المدفوع', 'Amount paid', 'Montant payé'], got: ['المبلغ المستلم', 'Amount received', 'Montant reçu'], price: ['السعر', 'Price', 'Prix'], fee: ['الرسوم', 'Fee', 'Frais'], net: ['رسوم الشبكة', 'Network fee', 'Frais de réseau'],
    total: ['الإجمالي', 'Total', 'Total'], network: ['الشبكة', 'Network', 'Réseau'], to: ['عنوان الوجهة', 'To address', 'Adresse de destination'], hash: ['معرف العملية', 'Transaction hash', 'Hash de transaction'],
    'p.bank': ['مرجع البنك', 'Bank reference', 'Référence de la banque'], 'p.tid': ['رقم العملية (TID)', 'Transaction ID (TID)', 'N° d’opération (TID)'], 'p.provider': ['مرجع المزود', 'Provider reference', 'Référence du prestataire'], 'p.bill': ['مرجع الفاتورة', 'Bill reference', 'Référence de la facture'],
    swap: ['تحويل عملات', 'Currency swap', 'Échange'], send: ['إرسال إلى مستخدم', 'Transfer to a user', 'Envoi à un utilisateur'], credit: ['أموال مستلمة', 'Funds received', 'Fonds reçus'], withdraw_bank: ['سحب بنكي', 'Bank withdrawal', 'Retrait bancaire'],
    withdraw_crypto: ['سحب عملة رقمية', 'Crypto withdrawal', 'Retrait crypto'], topup: ['تحويل رصيد', 'Credit transfer', 'Transfert de crédit'], transfer: ['تحويل أموال', 'Money transfer', 'Transfert d’argent'], bill: ['دفع فاتورة', 'Bill payment', 'Paiement de facture'], gift: ['بطاقة هدية', 'Gift card', 'Carte cadeau'],
    late: ['قد يتأخر البنك في إيداع المبلغ. تحقق من حسابك باستخدام مرجع البنك.', 'The bank may take time to credit the amount. Check your account with the bank reference.', 'La banque peut mettre du temps à verser le montant. Vérifiez votre compte avec la référence de la banque.'],
    scan: ['امسح الرمز لفتح هذا الإيصال من الحساب نفسه', 'Scan to open this receipt from the same account', 'Scannez pour ouvrir ce reçu depuis le même compte'],
    cr: ['السجل التجاري', 'C.R. No.', 'N° de registre (C.R.)'], vat: ['الرقم الضريبي', 'VAT No.', 'N° de TVA'], licence: ['الترخيص', 'Licence', 'Licence'],
    issued: ['صدر إلكترونيا', 'Issued electronically', 'Émis par voie électronique']
  };

  /* ---------------- Nombres et dates : la forme d'Oman, la même dans les deux langues ---------------- */
  function num(n, min, max) { return new Intl.NumberFormat('en-US', { minimumFractionDigits: min, maximumFractionDigits: Math.max(min, max == null ? 8 : max) }).format(n); }
  /* décimales affichées au moins (js/screens/receipt.js : rcDec) */
  function dec0(a, n) { var b = { BTC: 5, ETH: 4, LTC: 4, SOL: 3, BNB: 3 }[a] || 2, v = Math.abs(Number(n) || 0); return v > 0 && v < Math.pow(10, -b) ? Math.min(8, Math.ceil(-Math.log10(v)) + 1) : b; }
  function money(n, asset, dec) { var a = String(asset || ''); return a === 'OMR' ? num(n, 3, 3) : num(n, dec == null ? dec0(a, n) : dec, 8); }
  function when(t) { var p = {}; new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Muscat' }).formatToParts(new Date(t)).forEach(function (x) { p[x.type] = x.value; }); return p.day + '/' + p.month + '/' + p.year + '  ' + p.hour + ':' + p.minute + ' (GMT+4)'; }

  /* ---------------- Ce que dit le reçu ---------------- */
  function model(d) {
    var r = [], add = function (k, v) { if (v != null && String(v).trim() !== '') r.push([k, String(v)]); }, amt = function (n, a, dec) { return money(n, a, dec) + ' ' + a; }, fee = Number(d.fee) || 0, fa = d.feeAsset || d.asset;
    add('ref', d.ref); if (d.times && d.times[0]) add('date', when(d.times[0]));
    if (d.times && d.times[2] && d.times[0] && Math.abs(d.times[2] - d.times[0]) > 60000) add('conf', when(d.times[2]));
    add('account', d.account); add('sender', d.sender);
    var P = function (x) { return x ? [x.name, x.id && x.id !== x.name ? x.id : ''].filter(Boolean).join('  ') : ''; };
    if (d.type === 'swap') { if (d.pay) add('paid', amt(d.pay.amount, d.pay.asset, d.pay.decimals)); add('got', amt(d.amount, d.asset, d.decimals)); if (d.price) add('price', '1 ' + (d.priceBase || d.asset) + ' = ' + money(d.price, d.priceAsset, d.priceDec) + ' ' + d.priceAsset); add('fee', amt(fee, fa, d.feeDec)); }
    if (d.type === 'send') { add('recipient', P(d.recipient)); add('fee', amt(fee, fa, d.feeDec)); }
    if (d.type === 'credit') add('sender', d.source);
    if (d.type === 'withdraw_bank') { add('beneficiary', d.beneficiary); add('bank', d.bank); add('iban', d.iban); add('fee', amt(fee, fa, 3)); add('total', amt(d.amount + fee, d.asset, 3)); }
    if (d.type === 'withdraw_crypto') { add('network', d.network); add('to', d.to); add('net', amt(fee, fa, d.decimals)); add('total', amt(d.amount + fee, d.asset, d.decimals)); add('hash', d.hash); }
    if (d.type === 'topup') { add('operator', d.operator); add('number', d.number); add('name', d.name); }
    if (d.type === 'transfer') { add('beneficiary', d.name); add('number', d.number); add('service', d.service); if (fee > 0) add('fee', amt(fee, fa, d.feeDec)); if (d.total != null && Math.abs(d.total - d.amount) > 1e-9) add('total', amt(d.total, d.asset, d.decimals)); }
    if (d.type === 'bill') { add('operator', d.operator); add('number', d.number); }
    if (d.type === 'gift') { add('shop', d.operator); add('card', d.card); }
    if (d.proof) add(L['p.' + d.proofKind] ? 'p.' + d.proofKind : 'p.provider', d.proof);
    return { rows: r, amount: money(d.amount, d.asset, d.decimals), asset: d.asset, late: d.type === 'transfer' && d.proofKind === 'bank' && !!d.proof };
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

  function build(d, o) {
    o = o || {}; var li = o.lang === 'fr' ? 2 : 1, link = o.link || '';
    return load().then(function (M) {
      var out = [], pics = [], H = M.h, X0 = 27, X1 = M.w - 27, MID = M.w / 2, m = model(d), t = function (k) { return L[k][li]; }, a = function (k) { return L[k][0]; };
      /* un mot écrit dans une écriture que nos polices n'ont pas (bengali, cyrillique…) : dessiné par l'appareil, posé comme une image */
      function raster(ln, size, color) {
        var k = 5, c = document.createElement('canvas'), g = c.getContext('2d'), font = (ln.bold ? 650 : 400) + ' ' + size * k + 'px system-ui,sans-serif'; g.font = font; c.width = Math.max(1, Math.ceil(g.measureText(ln.src).width) + 2 * k); c.height = Math.ceil(size * k * 1.6);
        g.font = font; g.direction = ln.rtl ? 'rtl' : 'ltr'; g.textAlign = 'left'; g.fillText(ln.src, k, size * k * 1.15); var q = g.getImageData(0, 0, c.width, c.height).data, u = new Uint8Array(c.width * c.height); for (var i = 0; i < u.length; i++) u[i] = q[i * 4 + 3];
        pics.push({ w: c.width, h: c.height, a: u, rgb: color.split(' ').map(function (v) { return Math.round(v * 255); }) }); return { n: pics.length, w: c.width / k, h: c.height / k };
      }
      function text(str, x, y, size, z) {
        z = z || {}; var ln = line(M, str, z.bold, !!z.rtl), s = size, col = z.color || INK, pos = function (w) { return z.at === 'r' ? x - w : z.at === 'c' ? x - w / 2 : x; };
        if (z.max && ln.w * s > z.max) s = Math.max(z.min || 5, z.max / ln.w);
        if (ln.miss) {
          var tag = '/Span<</ActualText<' + utf16(ln.src) + '>>>BDC '; var p = raster(ln, s, col); out.push(tag + 'q ' + f2(p.w) + ' 0 0 ' + f2(p.h) + ' ' + f2(pos(p.w)) + ' ' + f2(H - y - p.h + s * 1.15) + ' cm /P' + p.n + ' Do Q EMC'); return p.w; }
        out.push('BT ' + col + ' rg 1 0 0 1 ' + f2(pos(ln.w * s)) + ' ' + f2(H - y) + ' Tm ' + ln.parts.map(function (q) { return '/' + q.f + ' ' + f2(s * q.k) + ' Tf<' + q.h + '>Tj'; }).join(' ') + ' ET');
        return ln.w * s;
      }
      var width = function (str, size, bold, rtl) { return line(M, str, bold, rtl).w * size; };
      /* titre */
      text(a('title'), X1, 45, 15.5, { bold: 1, rtl: 1, at: 'r' }); text(t('title'), X1, 60.5, 8.6, { color: SOFT, at: 'r' });
      /* montant : en chiffres seulement (demande du propriétaire, 30/12/2026) */
      var ta = width(a(d.type), 9.6, 1, 1), tl = width(t(d.type), 9.2, 1), gap = 14, x = MID - (ta + tl + gap) / 2;
      text(t(d.type), x, 132, 9.2, { bold: 1, color: BLUE }); out.push(BLUE + ' rg ' + f2(x + tl + gap / 2 - .9) + ' ' + f2(H - 129.6) + ' 1.8 1.8 re f'); text(a(d.type), x + tl + gap, 132, 9.6, { bold: 1, color: BLUE, rtl: 1 });
      var big = 33, uw = width(m.asset, 14, 1), aw = width(m.amount, big, 1); if (aw + uw + 8 > 330) { big = Math.max(15, big * (330 - uw - 8) / aw); aw = width(m.amount, big, 1); }
      x = MID - (aw + 8 + uw) / 2; text(m.amount, x, 168, big, { bold: 1 }); text(m.asset, x + aw + 8, 168, 14, { bold: 1, color: SOFT });
      /* lignes : libellé — valeur — libellé arabe */
      var rows = m.rows.map(function (r) {
        var lw = width(t(r[0]), 8), rw = width(a(r[0]), 8.6, 0, 1), room = X1 - X0 - 2 * Math.max(lw, rw) - 18, ln = line(M, r[1], 1, AR.test(r[1])), v = [r[1]], size = 9.4;
        if (ln.w * size > room) { size = Math.max(7.6, room / ln.w); if (ln.w * size > room) { var s = r[1], cut = Math.ceil(s.length / Math.ceil(ln.w * size / room)); if (/\s/.test(s)) { v = ['']; s.split(/\s+/).forEach(function (q) { var c = v[v.length - 1]; if (c && line(M, c + ' ' + q, 1, AR.test(s)).w * size > room) v.push(q); else v[v.length - 1] = c ? c + ' ' + q : q; }); } else { v = []; for (var i = 0; i < s.length; i += cut) v.push(s.slice(i, i + cut)); } } }
        return { k: r[0], v: v, size: size, room: room, h: v.length };
      }), units = rows.reduce(function (s, r) { return s + 1 + (r.h - 1) * .46; }, 0), top = 226, unit = Math.min(25, ((m.late ? 444 : 470) - top) / units), y = top;
      rows.forEach(function (r, i) {
        var h = unit * (1 + (r.h - 1) * .46), mid = y + h / 2, lh = unit * .46;
        if (i) out.push(LINE + ' RG .5 w ' + X0 + ' ' + f2(H - y) + ' m ' + f2(X1) + ' ' + f2(H - y) + ' l S');
        text(t(r.k), X0, mid + 2.8, 8, { color: SOFT }); text(a(r.k), X1, mid + 3, 8.6, { color: SOFT, rtl: 1, at: 'r' });
        r.v.forEach(function (v, j) { text(v, MID, mid + 3.3 + (j - (r.v.length - 1) / 2) * lh, r.size, { bold: 1, at: 'c', rtl: AR.test(v), max: r.room, min: 5.5 }); });
        y += h;
      });
      out.push(LINE + ' RG .5 w ' + X0 + ' ' + f2(H - y) + ' m ' + f2(X1) + ' ' + f2(H - y) + ' l S');
      if (m.late) { text(a('late'), MID, y + 17, 8.8, { bold: 1, rtl: 1, at: 'c', max: X1 - X0 }); text(t('late'), MID, y + 29, 7.8, { color: SOFT, at: 'c', max: X1 - X0 }); }
      /* code : il ouvre ce reçu, pour la personne connectée au même compte */
      var box = [X0, 484.5, 66];
      if (link && typeof G.qrcode === 'function') { var q = G.qrcode(0, 'M'); q.addData(link); q.make(); var n = q.getModuleCount(), u = 54 / n, p = [INK + ' rg']; for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) if (q.isDark(i, j)) { var e = j; while (e < n && q.isDark(i, e)) e++; p.push(f2(box[0] + 6 + j * u) + ' ' + f2(H - box[1] - 6 - (i + 1) * u) + ' ' + f2((e - j) * u) + ' ' + f2(u) + ' re'); j = e; } out.push(p.join(' ') + ' f'); }
      /* émetteur ; ni adresse du site, ni « reçu, pas une facture fiscale », ni montant en lettres (demandes du propriétaire, 30/12/2026) */
      var C = COMPANY, cx = X0 + 78, cw = X1 - cx, yy = 492, both = function (l, r, size, col, bold) { if (l) text(l, cx, yy, size, { color: col, bold: bold, max: cw * (r ? .56 : 1) }); if (r) text(r, X1, yy, size + .4, { color: col, bold: bold, rtl: 1, at: 'r', max: cw * (l ? .42 : 1) }); };
      both(C.legal || C.name, C.legalAr, 9.4, INK, 1); yy += 11.5;
      [['cr', C.cr], ['vat', C.vat], ['licence', C.licence]].forEach(function (z) { if (z[1]) { both(t(z[0]) + ' ' + z[1], a(z[0]) + ' ' + z[1], 7.2, SOFT); yy += 9.4; } });
      if (C.address || C.addressAr) { both(C.address, C.addressAr, 7.2, SOFT); yy += 9.4; }
      both([C.phone, C.email].filter(Boolean).join('   '), '', 7.2, SOFT); yy = Math.max(yy + 14, 524);
      if (link) both(t('scan'), a('scan'), 7, SOFT);
      text(t('issued') + '  ' + when(o.now || Date.now()) + '  ' + a('issued'), MID, 567, 6.6, { color: SOFT, at: 'c' });

      var now = new Date(o.now || Date.now()).toISOString().replace(/[-:T]/g, '').slice(0, 14), N = M.size, objs = [], esc = function (s) { return s.replace(/[\\()]/g, '\\$&'); };
      return pack(bytes(out.join('\n'))).then(function (z) {
        return Promise.all(pics.map(function (p) { return pack(p.a); })).then(function (ps) {
          var add = function (id, dict, stream) { objs.push([id, stream ? join([bytes(id + ' 0 obj\n<<' + dict + '/Length ' + stream.length + '>>\nstream\n'), stream, bytes('\nendstream\nendobj\n')]) : bytes(id + ' 0 obj\n<<' + dict + '>>\nendobj\n')]); }, xo = M.xo;
          pics.forEach(function (_, i) { xo += '/P' + (i + 1) + ' ' + (N + 2 + i * 2) + ' 0 R'; });
          add(M.page, '/Type/Page/Parent ' + M.pages + ' 0 R/MediaBox[0 0 ' + M.w + ' ' + M.h + ']/Resources<<' + M.rd + '/XObject<<' + xo + '>>>>/Contents[' + M.art + ' 0 R ' + N + ' 0 R]' + (link ? '/Annots[<</Type/Annot/Subtype/Link/F 4/Border[0 0 0]/Rect[' + [box[0], f2(H - box[1] - box[2]), box[0] + box[2], f2(H - box[1])].join(' ') + ']/A<</S/URI/URI(' + esc(link) + ')>>>>]' : ''));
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
