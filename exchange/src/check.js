'use strict';
/* ============================================================
   Vérifier un reçu en ligne (20.1.1.106, demande du propriétaire du 30/12/2026 : « ultra HD, animé en temps réel », « vérification de la transaction en ligne », « ultra moderne »).
   /r/<code> → /exchange/receipt/#<code> : le code imprimé sur le reçu PDF. Le serveur (receipt_check) relit la transaction et masque noms, numéros et comptes ; la page ne montre rien
   qu'il n'ait donné, sans compte, sur toute machine, et redemande toutes les 20 secondes tant qu'on la regarde.
   Elle dit ce qu'Amvora a enregistré, rien de plus : l'arrivée de l'argent dans une banque se vérifie auprès de la banque, un retrait crypto se vérifie aussi sur sa blockchain.
   Le dessin est le trajet du reçu (js/receipt-flow.js) : au repos, exactement celui du PDF ; il ondule, suit le doigt, et des points partent vers le destinataire à chaque vérification.
   ============================================================ */
const RCV = 20000, rcvCode = v => { const m = /(?:^|[/#=])([0-9a-f]{16})(?:$|[?&#/])/i.exec(String(v || '').trim()); return m ? m[1].toLowerCase() : ''; };
/* pas de compte ici : la bibliothèque Supabase n'est pas chargée, une simple demande suffit */
async function rcvAsk(code){
  const a = new AbortController(), k = setTimeout(() => a.abort(), 12000);
  try { const r = await fetch(SB_URL + '/rest/v1/rpc/receipt_check', { method: 'POST', headers: { apikey: SB_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ p_code: code }), signal: a.signal, cache: 'no-store' }); if (!r.ok) throw new Error('http ' + r.status); return await r.json(); } finally { clearTimeout(k); }
}
const RCT = { swap: () => L('Currency swap', 'Échange', 'تحويل عملات'), send: () => L('Transfer to a user', 'Envoi à un utilisateur', 'إرسال إلى مستخدم'), withdraw_bank: () => L('Bank withdrawal', 'Retrait bancaire', 'سحب بنكي'), withdraw_crypto: () => L('Crypto withdrawal', 'Retrait crypto', 'سحب عملة رقمية'),
  topup: () => L('Credit transfer', 'Transfert de crédit', 'تحويل رصيد'), transfer: () => L('Money transfer', 'Transfert d’argent', 'تحويل أموال'), bill: () => L('Bill payment', 'Paiement de facture', 'دفع فاتورة'), gift: () => L('Gift card', 'Carte cadeau', 'بطاقة هدية') };
/* la blockchain publique d'un retrait : [adresse de la page d'une transaction, nom du site] */
const RCX = { tron: ['https://tronscan.org/#/transaction/', 'TRONSCAN'], ethereum: ['https://etherscan.io/tx/', 'Etherscan'], bsc: ['https://bscscan.com/tx/', 'BscScan'], polygon: ['https://polygonscan.com/tx/', 'PolygonScan'], bitcoin: ['https://mempool.space/tx/', 'mempool.space'], solana: ['https://solscan.io/tx/', 'Solscan'], xrp: ['https://xrpscan.com/tx/', 'XRPSCAN'], litecoin: ['https://litecoinspace.org/tx/', 'litecoinspace.org'] };
const rcvWhen = v => { const d = new Date(v + 4 * 36e5); return ltr(two(d.getUTCDate()) + '/' + two(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear() + ' ' + two(d.getUTCHours()) + ':' + two(d.getUTCMinutes()) + ' <small>GMT+4</small>'); };
const rcvSum = (n, a) => a === 'OMR' ? nf(n, 3) : nf(n, 2, Math.abs(n) >= 1000 ? 2 : 8), rcvShort = v => v.length > 18 ? v.slice(0, 8) + '…' + v.slice(-6) : v;

/* ---------- le trajet, dessiné à la résolution de l'écran ---------- */
function rcvFlow(cv, rtl){
  const N = AmvFlow.lines, SEG = 52, C = Array.from({ length: N }, (_, i) => AmvFlow.color(i / (N - 1)).map(Math.round)), rgb = (c, a) => 'rgba(' + c.join(',') + ',' + a + ')', lit = C.map(c => c.map(x => Math.round(x + (255 - x) * .55)));
  let way = null, amp = 0, want = 0, show = 0, sway = 1, still = false, dim = 1, off = false, ring = 0, idle = 0, P = []; const T = { x: 0, y: 0, k: 0, v: 0, on: false };
  const L1 = loop(cv, (now, dt) => {
    const f = fit(cv, 3); if (!f) return true; const [g, W, H] = f, xa = 9, xb = W - 9, cy = H / 2, A = H * .42, s = dt / 1000; g.clearRect(0, 0, W, H);
    amp = near(amp, want, dt, 380); if (Math.abs(want - amp) < .0005) amp = want; show = calm() ? 1 : Math.min(1, show + dt / 1000); sway = near(sway, still ? 0 : 1, dt, 420); if (still && sway < .012) sway = 0; dim = near(dim, off ? .28 : 1, dt, 300); if (!off && dim > .999) dim = 1;
    /* le doigt tire les lignes comme des cordes ; lâchées, elles reviennent en vibrant */
    if (calm()){ T.k = 0; } else { T.v += ((T.on ? 1 : 0) - T.k) * 150 * s; T.v *= Math.exp(-7 * s); T.k += T.v * s; if (!T.on && Math.abs(T.k) < .002 && Math.abs(T.v) < .02) T.k = T.v = 0; }
    const t = calm() ? 0 : Math.sin(now / 4300) * .95 * sway, y = (u, i) => { const b = way ? way(u, i / (N - 1) - .5, t) * amp : 0, line = cy - b * A + (i / (N - 1) - .5) * 26 * (1 - amp) * Math.sin(Math.PI * u), x = xa + (xb - xa) * u; return Math.abs(T.k) > .002 ? line + T.k * (T.y - cy) * .62 * Math.exp(-Math.pow((x - T.x) / 52, 2)) * Math.sin(Math.PI * u) : line; }, X = u => { const x = xa + (xb - xa) * u; return rtl ? W - x : x; };
    const end = 1 - Math.pow(1 - show, 3); g.lineWidth = .8; g.lineCap = g.lineJoin = 'round';
    for (let i = 0; i < N; i++){ g.strokeStyle = rgb(C[i], .82 * dim); g.beginPath(); let px0 = X(0), py0 = y(0, i); g.moveTo(px0, py0); for (let k = 1; k <= SEG; k++){ const u = k / SEG * end, a = X(u), b = y(u, i); g.quadraticCurveTo(px0, py0, (px0 + a) / 2, (py0 + b) / 2); px0 = a; py0 = b; } g.lineTo(px0, py0); g.stroke(); }
    /* des points partent de l'expéditeur : quelques-uns toujours, une vague à chaque vérification */
    if (!calm() && !off && !still){ idle -= dt; if (idle < 0 && show >= 1){ idle = 420; P.push({ i: Math.floor(Math.random() * N), u: 0, v: .16 + Math.random() * .16, d: 0 }); } }
    P = P.filter(p => { if (p.d > 0){ p.d -= dt; return true; } p.u += p.v * s; if (p.u >= 1){ if (p.w) ring = Math.max(ring, .01); return false; } const a = Math.max(0, p.u - .045); g.strokeStyle = rgb(lit[p.i], Math.min(1, p.u * 12, (1 - p.u) * 12)); g.lineWidth = 1.7; g.beginPath(); g.moveTo(X(a), y(a, p.i)); for (let q = 1; q <= 4; q++){ const u = a + (p.u - a) * q / 4; g.lineTo(X(u), y(u, p.i)); } g.stroke(); return true; });
    if (ring > 0){ ring += dt / 620; if (ring < 1){ g.strokeStyle = rgb([38, 208, 190], 1 - ring); g.lineWidth = 1.4; g.beginPath(); g.arc(X(1), cy, 4 + ring * 11 > 9 ? 9 : 4 + ring * 11, 0, 7); g.stroke(); } else ring = 0; }
    g.fillStyle = rgb([139, 108, 255], dim); g.beginPath(); g.arc(X(0), cy, 3.6, 0, 7); g.fill(); if (end > .98){ g.fillStyle = rgb([38, 208, 190], dim); g.beginPath(); g.arc(X(1), cy, 3.6, 0, 7); g.fill(); }
    return !rest();      /* figé et posé : plus rien à redessiner */
  });
  const rest = () => still && !off && !sway && !T.on && !T.k && !T.v && amp === 1 && dim === 1 && show >= 1 && !P.length && !ring;
  const at = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left; T.x = rtl ? r.width - x : x; T.y = e.clientY - r.top; }, down = e => { at(e); T.on = true; L1.kick(); }, move = e => { if (e.pointerType === 'mouse' || T.on){ at(e); T.on = true; L1.kick(); } }, up = () => { T.on = false; };
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => cv.addEventListener(n, up)); addEventListener('resize', L1.kick);
  return { ref: r => { way = AmvFlow.of(r); want = 1; off = false; L1.kick(); }, gone: () => { want = 0; off = true; L1.kick(); }, freeze: v => { still = v; if (v) P = []; L1.kick(); }, wave: () => { if (calm() || off || still || D.hidden) return; for (let i = 0; i < N; i++) P.push({ i, u: 0, v: 1.15, d: Math.abs(i - N / 2) * 9, w: i === N / 2 }); L1.kick(); }, get state(){ return { amp, still, points: P.length, pull: T.k, rest: rest() }; }, end: () => { removeEventListener('resize', L1.kick); L1.end(); } };
}

/* ---------- la page ---------- */
/* un montant dont chaque chiffre monte à sa place ; le texte lu est entier dès le début */
const rcvRise = v => calm() ? '<b dir="ltr">' + esc(v) + '</b>' : '<b dir="ltr" class="rcv-a"><span class="sr">' + esc(v) + '</span><span aria-hidden="true">' + Array.from(v).map((c, i) => '<i style="--i:' + i + '">' + esc(c) + '</i>').join('') + '</span></b>';
function rcvCard(r){
  const usb = L('USB key', 'Clé USB', 'مفتاح USB'), id = v => /^YOR-/.test(v) ? v.replace('YOR-', 'FRD-') : v, side = (l, k) => { const o = (l || []).filter(Boolean).map(id); if (r.usb === k) o.unshift(usb); return o.slice(0, 2); };
  let ends = [L('From', 'De', 'من'), L('To', 'À', 'إلى')], a = side(r.from, 'from'), b = side(r.to, 'to'); const F = [], add = (k, v, w) => { if (v != null && v !== '') F.push([k, v, w]); }, op = { OMANTEL: 'Omantel', OOREDOO: 'Ooredoo', VODAFONE: 'Vodafone', AWASR: 'Awasr' }[String(r.service || '').toUpperCase()] || r.service, net = NETS[r.network];
  if (r.type === 'swap'){ ends = [L('Amount paid', 'Montant payé', 'المبلغ المدفوع'), L('Amount received', 'Montant reçu', 'المبلغ المستلم')]; add(L('Amvora account', 'Compte Amvora', 'حساب Amvora'), ltr(esc(a[0] || ''))); a = [rcvSum(r.paid.amount, r.paid.asset) + ' ' + r.paid.asset]; b = [rcvSum(r.amount, r.asset) + ' ' + r.asset]; }
  if (r.type === 'withdraw_crypto') b = [rcvShort(String(r.address || '')), net ? net[0] : r.network].filter(Boolean);
  if (r.type === 'withdraw_bank' && !b.length) b = [op]; if (/^(topup|bill|gift)$/.test(r.type)) b = [op].concat(b).filter(Boolean).slice(0, 2); if (!a.length) a = ['Amvora'];
  add(L('Receipt No.', 'N° du reçu', 'رقم الإيصال'), ltr(esc(id(r.ref)))); add(L('Date and time', 'Date et heure', 'التاريخ والوقت'), rcvWhen(r.at)); if (r.done && r.done - r.at > 60000) add(L('Confirmed on', 'Confirmé le', 'تاريخ التأكيد'), rcvWhen(r.done));
  if (r.type === 'transfer' || r.type === 'withdraw_bank') add(L('Bank or service', 'Banque ou service', 'البنك أو الخدمة'), '<bdi>' + esc(op || '') + '</bdi>'); if (r.fee > 0) add(L('Fee', 'Frais', 'الرسوم'), ltr(esc(rcvSum(r.fee, r.type === 'swap' ? r.paid.asset : r.asset) + ' ' + (r.type === 'swap' ? r.paid.asset : r.asset))));
  const end = (l, t) => '<div><small>' + esc(t) + '</small>' + l.map((v, i) => i ? '<span><bdi>' + esc(v) + '</bdi></span>' : '<b><bdi>' + esc(v) + '</bdi></b>').join('') + '</div>';
  return '<div class="rcv-e">' + end(a, ends[0]) + end(b, ends[1]) + '</div><div class="rcv-m"><p>' + rcvRise(rcvSum(r.amount, r.asset)) + '<em>' + esc(r.asset) + '</em>' + (r.asset !== 'OMR' && coin(r.asset) ? '<small id="rcvu"></small>' : '') + '</p><span>' + esc(RCT[r.type] ? RCT[r.type]() : '') + '</span></div><dl class="rcv-f">' + F.map(f => '<div><dt>' + esc(f[0]) + '</dt><dd>' + f[1] + '</dd></div>').join('') + '</dl>';
}
function rcvSteps(r){
  const tick = '<svg class="rcv-t" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="10.5"/><path d="M7.4 12.4l3.1 3.1 6.2-6.7"/></svg>', S1 = [], ok = (t, s) => S1.push('<li class="ok">' + tick + '<div><b>' + esc(t) + '</b>' + (s ? '<span>' + s + '</span>' : '') + '</div></li>'), ask = (i, t, s, x) => S1.push('<li>' + ic(i, 22) + '<div><b>' + esc(t) + '</b><span>' + s + '</span>' + (x || '') + '</div></li>');
  const cp = v => '<button type="button" class="rcv-c" data-cp="' + esc(v) + '"><bdi dir="ltr">' + esc(v) + '</bdi>' + ic('copy', 16) + '</button>';
  ok(L('Registered with Amvora', 'Enregistrée chez Amvora', 'مسجلة لدى Amvora'), ltr(esc(String(r.ref).replace(/^YOR-/, 'FRD-')))); ok(L('Confirmed', 'Confirmée', 'مؤكدة'), rcvWhen(r.done || r.at));
  if (r.block) ok(L('Written in the Amvora register', 'Inscrite au registre d’Amvora', 'مدوّنة في سجل Amvora'), esc(L('Block', 'Bloc', 'الكتلة')) + ' ' + ltr(nf(r.block)));
  const x = RCX[r.network]; if (r.hash) ask('layers', L('On the public blockchain', 'Sur la blockchain publique', 'على سلسلة الكتل العامة'), x ? '<a href="' + esc(x[0] + encodeURIComponent(r.hash)) + '" target="_blank" rel="noopener noreferrer">' + esc(L('See it on', 'La voir sur', 'عرضها على')) + ' ' + ltr(x[1]) + ' ' + ic('ext', 15) + '</a>' : esc(L('Transaction hash', 'Hash de transaction', 'معرف العملية')), cp(r.hash));
  if (r.proof && r.proof_kind === 'bank') ask('bank', L('Arrival at the bank', 'Arrivée à la banque', 'الوصول إلى البنك'), esc(L('Only the bank can confirm it. Give it this reference:', 'Seule la banque peut la confirmer. Donnez-lui cette référence :', 'البنك وحده يؤكد ذلك. أعطه هذا المرجع:')), cp(r.proof));
  else if (r.proof) ask('doc', r.proof_kind === 'bill' ? L('Bill reference', 'Référence de la facture', 'مرجع الفاتورة') : L('Provider reference', 'Référence du prestataire', 'مرجع المزود'), esc(L('To ask the provider about it:', 'Pour interroger le prestataire :', 'للاستفسار لدى المزود:')), cp(r.proof));
  return S1.map((s, i) => s.replace('<li', '<li style="--i:' + i + '"')).join('');
}
const rcvForm = (t, x) => '<form class="rcv-q"><h2>' + esc(t) + '</h2>' + (x ? '<p>' + esc(x) + '</p>' : '') + '<label for="rcvi">' + esc(L('Link of the receipt', 'Lien du reçu', 'رابط الإيصال')) + '</label><div><input id="rcvi" dir="ltr" autocomplete="off" spellcheck="false" inputmode="url" placeholder="' + esc(location.host + '/r/…') + '"><button class="b pri">' + esc(L('Check', 'Vérifier', 'تحقق')) + '</button></div><p class="err" role="alert"></p></form>';
/* ouverte depuis l'application posée sur l'écran : pas de bouton « précédent » dans cette fenêtre, la page en donne un */
const rcvApp = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
PAGES.receipt = { t: () => L('Check a receipt', 'Vérifier un reçu', 'التحقق من إيصال'),
  html: () => '<div class="wrap rcv">' + (rcvApp() ? '<button type="button" class="rcv-x">' + ic('arrow', 18) + esc(L('Back to the app', 'Retour à l’application', 'العودة إلى التطبيق')) + '</button>' : '') + '<h1 class="sr">' + esc(L('Check a receipt', 'Vérifier un reçu', 'التحقق من إيصال')) + '</h1><section class="rcv-k" aria-label="' + esc(L('Receipt', 'Reçu', 'الإيصال')) + '"><header><span class="rcv-lg" dir="ltr">' + LOGO(30, true) + '</span><p>' + esc(L('Transaction receipt', 'Reçu de transaction', 'إيصال معاملة')) + '</p></header><div class="rcv-w"><canvas aria-hidden="true"></canvas></div><div class="rcv-b"></div><button type="button" class="rcv-p" aria-pressed="false" hidden>' + ic('pause', 18) + '<span>' + esc(L('Compare with the PDF', 'Comparer au PDF', 'قارن مع ملف PDF')) + '</span></button></section><section class="rcv-s" aria-live="polite"></section></div>',
  on: (v, p) => {
    const code = rcvCode(p.hash), k = $('.rcv', v), B = $('.rcv-b', v), Z = $('.rcv-s', v), W = rcvFlow($('canvas', v), LANG === 'ar'), cmp = $('.rcv-p', v); let last = null, dead = false, timer = 0, busy = false, run = null, unsub = null, was = '';
    const X = $('.rcv-x', v); if (X) X.onclick = () => { if (history.length > 1) history.back(); else location.href = '/#/login'; };
    window.__rcv = W;                                        /* lu par les essais (exchange.test.mjs) */
    const st = s => { k.dataset.st = s; }, usd = () => { const e = $('#rcvu', v), c = last && M.usd(last.asset); if (e && c > 0) put(e, '≈ ' + money(c * last.amount)); };
    const wrong = (t, x) => { st('none'); W.gone(); cmp.hidden = true; B.innerHTML = ''; Z.innerHTML = rcvForm(t, x); $('form', Z).onsubmit = e => { e.preventDefault(); const c = rcvCode($('#rcvi').value); if (!c){ $('.err', Z).textContent = L('This is not the link of an Amvora receipt.', 'Ce n’est pas le lien d’un reçu Amvora.', 'هذا ليس رابط إيصال من Amvora.'); return; } if (c === code) ask(); else go(u('receipt') + '#' + c); }; };
    const foot = () => '<div class="rcv-l"><button type="button" class="rcv-g" aria-label="' + esc(L('Check again now', 'Vérifier à nouveau maintenant', 'التحقق مجدداً الآن')) + '"><svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true"><circle cx="22" cy="22" r="19"/><circle class="r" cx="22" cy="22" r="19" pathLength="100"/></svg>' + ic('refresh', 20) + '</button><p><b id="rcvs"></b><span id="rcvh"></span></p></div>';
    const wait = ms => { clearTimeout(timer); if (run){ run.cancel(); run = null; } if (dead || D.hidden) return; timer = setTimeout(ask, ms); const c = $('.rcv-g .r', v); if (c && c.animate && !calm()) run = c.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: 100 }], { duration: ms, fill: 'forwards' }); };
    const say = (t, h, bad) => { const s = $('#rcvs'), e = $('#rcvh'); if (s){ put(s, t); s.classList.toggle('dn', !!bad); } if (e && h != null){ if (e.textContent && !bad) roll(e, h, true); else put(e, h); } };
    async function ask(){
      if (busy || dead) return; busy = true; clearTimeout(timer); W.wave(); k.classList.add('busy'); let r = null; const t0 = performance.now();
      try { r = await rcvAsk(code); } catch(e){ r = null; }
      /* la vague a le temps d'arriver : la réponse ne coupe pas son trajet */
      const left = calm() ? 0 : 900 - (performance.now() - t0); if (left > 0) await new Promise(q => setTimeout(q, left));
      busy = false; if (dead) return; k.classList.remove('busy');
      if (!r){ if (!last && !$('.rcv-l', v)){ st('wait'); Z.innerHTML = foot(); $('.rcv-g', Z).onclick = ask; } say(L('No answer. Trying again.', 'Pas de réponse. Nouvel essai.', 'لا يوجد رد. تجري إعادة المحاولة.'), null, true); return wait(5000); }
      if (!r.found) return wrong(L('No receipt behind this link', 'Aucun reçu derrière ce lien', 'لا يوجد إيصال لهذا الرابط'), L('Check that it is complete, or ask for it again.', 'Vérifiez qu’il est complet, ou redemandez-le.', 'تأكد من أنه كامل، أو اطلبه من جديد.'));
      const now = JSON.stringify(Object.assign({}, r, { now: 0 }));
      if (now !== was){
        was = now; last = r.confirmed ? r : null; st(r.confirmed ? 'ok' : 'off'); if (r.confirmed) W.ref(String(r.ref).replace(/^YOR-/, 'FRD-')); else W.gone(); cmp.hidden = !r.confirmed;
        B.innerHTML = r.confirmed ? rcvCard(r) : ''; Z.innerHTML = '<h2>' + esc(r.confirmed ? L('Online check', 'Vérification en ligne', 'التحقق عبر الإنترنت') : L('This transaction is no longer confirmed', 'Cette transaction n’est plus confirmée', 'لم تعد هذه المعاملة مؤكدة')) + '</h2>' + (r.confirmed ? '<ol class="rcv-o">' + rcvSteps(r) + '</ol>' : '<p class="rcv-n">' + ltr(esc(String(r.ref).replace(/^YOR-/, 'FRD-'))) + '</p>') + foot() + (r.confirmed ? '<button type="button" class="b gry" id="rcvx">' + ic('share', 18) + esc(L('Share this page', 'Partager cette page', 'مشاركة هذه الصفحة')) + '</button>' : '');
        $('.rcv-g', Z).onclick = ask; const x = $('#rcvx', Z); if (x) x.onclick = async () => { const link = location.origin + '/r/' + code; if (navigator.share) try { await navigator.share({ url: link }); return; } catch(e){ if (e && e.name === 'AbortError') return; } await copy(link); };
        $$('[data-cp]', Z).forEach(b => { b.onclick = () => copy(b.dataset.cp); }); usd();
      }
      say(L('Checked at', 'Vérifié à', 'تم التحقق في'), (d => two(d.getUTCHours()) + ':' + two(d.getUTCMinutes()) + ':' + two(d.getUTCSeconds()))(new Date(r.now + 4 * 36e5))); wait(RCV);
    }
    cmp.onclick = () => { const on = cmp.getAttribute('aria-pressed') !== 'true'; cmp.setAttribute('aria-pressed', String(on)); cmp.innerHTML = ic(on ? 'play' : 'pause', 18) + '<span>' + esc(on ? L('Same drawing as on the PDF', 'Même dessin que sur le PDF', 'الرسم نفسه في ملف PDF') : L('Compare with the PDF', 'Comparer au PDF', 'قارن مع ملف PDF')) + '</span>'; W.freeze(on); };
    const vis = () => { if (D.hidden){ clearTimeout(timer); if (run){ run.cancel(); run = null; } } else if (last || k.dataset.st === 'wait') ask(); }; D.addEventListener('visibilitychange', vis); unsub = M.sub(usd);
    st('wait'); if (code) ask(); else wrong(L('Check a receipt', 'Vérifier un reçu', 'التحقق من إيصال'), L('Scan the code printed on the receipt, or paste its link.', 'Scannez le code imprimé sur le reçu, ou collez son lien.', 'امسح الرمز المطبوع على الإيصال، أو الصق رابطه.'));
    return () => { dead = true; clearTimeout(timer); if (run) run.cancel(); D.removeEventListener('visibilitychange', vis); if (unsub) unsub(); W.end(); delete window.__rcv; };
  } };
