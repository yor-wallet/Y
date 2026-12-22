'use strict';

/* ============================================================
   Amvora 20.1.1.19 — SERVICES : factures Ooredoo / Omantel / Awasr, mobile money Orange Money / Wave, cartes cadeaux Likecard
   Demande du propriétaire (09/12/2026) : « ajoute les boutons logos Ooredoo, Omantel, Awasr, Orange Money, Wave, Likecard dans le site et
   l'application ; la confirmation vient de l'administrateur ».
   Circuit : la personne envoie une demande (service, numéro, montant) ; le serveur met le montant de côté (disponible -> réservé) et la demande
   est « En cours ». L'administrateur la traite hors de l'application puis la CONFIRME (le montant est débité, une opération « Confirmée » est écrite)
   ou la REFUSE avec un message (le montant revient). L'application n'envoie rien à l'opérateur et ne dit « Confirmé » que si le serveur l'a dit.
   La personne ne voit que « En cours », puis « Confirmé » ou « Refusé » (jamais qui traite la demande).
   Serveur : supabase/migrations/20261212_service_requests.sql — service_request_create / _cancel / _list, admin_service_list / _decide.
   Logos : fichiers officiels de assets/logos (Wikimedia / site du service, voir SOURCES*.md). Likecard : aucun logo officiel disponible -> pastille au nom,
   jamais un logo inventé.
   ============================================================ */
Object.assign(TR.en, {
  'sv.title':'Services','sv.intro':'Pay a bill, send mobile money or buy a gift card from your OMR balance.',
  'sv.c.BILL':'Bill','sv.c.MOBILE_MONEY':'Mobile money','sv.c.GIFT_CARD':'Gift card',
  'sv.k.BILL':'Bill','sv.k.MOBILE_MONEY':'Mobile money','sv.k.GIFT_CARD':'Gift card',
  'sv.f.omNum':'Mobile number (Oman)','sv.f.awasr':'Number or account reference','sv.f.country':'Country','sv.f.mmNum':'Mobile number',
  'sv.f.recipient':'Recipient name (optional)','sv.f.card':'Card (name and value)','sv.f.cardPh':'e.g. PlayStation 25 USD','sv.f.amount':'Amount (OMR)','sv.f.avail':'Available',
  'sv.next':'Continue','sv.send':'Send the request','sv.edit':'Edit','sv.mine':'My requests','sv.new':'New request','sv.view':'See my requests',
  'sv.cancel':'Cancel the request','sv.cancelSure':'Tap again to cancel','sv.none':'No request yet','sv.noneD':'Your requests appear here.','sv.msg':'Message',
  'sv.r.service':'Service','sv.r.type':'Type','sv.r.number':'Number','sv.r.country':'Country','sv.r.recipient':'Recipient','sv.r.card':'Card','sv.r.amount':'Amount','sv.r.ref':'Reference','sv.r.date':'Date',
  'sv.reserve':'The amount is set aside from your balance as soon as you send the request. It returns to your balance if the request is declined or cancelled.',
  'sv.done.t':'Request in progress','sv.done.d':'You will be notified as soon as it is confirmed.',
  'sv.st.sent':'Sent','sv.st.wait':'In progress','sv.st.done':'Confirmed',
  'sv.s.PENDING':'In progress','sv.s.CONFIRMED':'Confirmed','sv.s.REFUSED':'Declined','sv.s.CANCELLED':'Cancelled',
  'sv.t.confirmed':'Request confirmed','sv.t.refused':'Request declined','sv.t.cancelled':'Request cancelled','sv.t.sent':'Request sent',
  'sv.cc.CI':'Côte d’Ivoire','sv.cc.SN':'Senegal','sv.cc.ML':'Mali','sv.cc.NG':'Nigeria','sv.cc.US':'United States',
  'sv.e.invalid_phone':'Enter a valid number.','sv.e.invalid_country':'Choose a country.','sv.e.invalid_card':'Enter the name of the card.','sv.e.invalid_amount':'Enter an amount.',
  'sv.e.amount_out_of_range':'This amount is outside the limits for this service.','sv.e.too_many_open':'You already have 5 requests in progress. Wait for one to be confirmed or cancel one.',
  'sv.e.insufficient_balance':'Insufficient balance. Nothing was set aside.','sv.e.services_disabled':'Services are not available right now.','sv.e.kyc_required':'Verify your identity to use services.',
  'sv.e.invalid_state':'This request can no longer be changed.','sv.e.not_found':'Request not found.','sv.e.unknown':'The request could not be sent. Nothing was set aside.',
  'sv.e.uncertain':'No answer from the server. Check your requests before trying again.',
  'sv.nt.confirmed':'Your {service} request of {amount} was confirmed.','sv.nt.refused':'Your {service} request of {amount} was declined.','sv.nt.request':'{from} requests {service} for {amount}.',
  'op.SERVICE_BILL':'Bill payment','op.SERVICE_MOBILE_MONEY':'Mobile money','op.SERVICE_GIFT_CARD':'Gift card'
});
Object.assign(TR.fr, {
  'sv.title':'Services','sv.intro':'Payez une facture, envoyez du mobile money ou achetez une carte cadeau depuis votre solde en OMR.',
  'sv.c.BILL':'Facture','sv.c.MOBILE_MONEY':'Mobile money','sv.c.GIFT_CARD':'Carte cadeau',
  'sv.k.BILL':'Facture','sv.k.MOBILE_MONEY':'Mobile money','sv.k.GIFT_CARD':'Carte cadeau',
  'sv.f.omNum':'Numéro de mobile (Oman)','sv.f.awasr':'Numéro ou référence du compte','sv.f.country':'Pays','sv.f.mmNum':'Numéro de mobile',
  'sv.f.recipient':'Nom du bénéficiaire (facultatif)','sv.f.card':'Carte (nom et valeur)','sv.f.cardPh':'ex. PlayStation 25 USD','sv.f.amount':'Montant (OMR)','sv.f.avail':'Disponible',
  'sv.next':'Continuer','sv.send':'Envoyer la demande','sv.edit':'Modifier','sv.mine':'Mes demandes','sv.new':'Nouvelle demande','sv.view':'Voir mes demandes',
  'sv.cancel':'Annuler la demande','sv.cancelSure':'Touchez encore pour annuler','sv.none':'Aucune demande','sv.noneD':'Vos demandes apparaissent ici.','sv.msg':'Message',
  'sv.r.service':'Service','sv.r.type':'Type','sv.r.number':'Numéro','sv.r.country':'Pays','sv.r.recipient':'Bénéficiaire','sv.r.card':'Carte','sv.r.amount':'Montant','sv.r.ref':'Référence','sv.r.date':'Date',
  'sv.reserve':'Le montant est mis de côté sur votre solde dès l’envoi de la demande. Il revient sur votre solde si la demande est refusée ou annulée.',
  'sv.done.t':'Demande en cours','sv.done.d':'Vous serez averti dès qu’elle est confirmée.',
  'sv.st.sent':'Envoyée','sv.st.wait':'En cours','sv.st.done':'Confirmée',
  'sv.s.PENDING':'En cours','sv.s.CONFIRMED':'Confirmé','sv.s.REFUSED':'Refusé','sv.s.CANCELLED':'Annulé',
  'sv.t.confirmed':'Demande confirmée','sv.t.refused':'Demande refusée','sv.t.cancelled':'Demande annulée','sv.t.sent':'Demande envoyée',
  'sv.cc.CI':'Côte d’Ivoire','sv.cc.SN':'Sénégal','sv.cc.ML':'Mali','sv.cc.NG':'Nigeria','sv.cc.US':'États-Unis',
  'sv.e.invalid_phone':'Saisissez un numéro valide.','sv.e.invalid_country':'Choisissez un pays.','sv.e.invalid_card':'Saisissez le nom de la carte.','sv.e.invalid_amount':'Saisissez un montant.',
  'sv.e.amount_out_of_range':'Ce montant est hors des limites de ce service.','sv.e.too_many_open':'Vous avez déjà 5 demandes en cours. Attendez qu’une soit confirmée ou annulez-en une.',
  'sv.e.insufficient_balance':'Solde insuffisant. Rien n’a été mis de côté.','sv.e.services_disabled':'Les services ne sont pas disponibles pour le moment.','sv.e.kyc_required':'Vérifiez votre identité pour utiliser les services.',
  'sv.e.invalid_state':'Cette demande ne peut plus être modifiée.','sv.e.not_found':'Demande introuvable.','sv.e.unknown':'La demande n’a pas pu être envoyée. Rien n’a été mis de côté.',
  'sv.e.uncertain':'Pas de réponse du serveur. Vérifiez vos demandes avant de recommencer.',
  'sv.nt.confirmed':'Votre demande {service} de {amount} a été confirmée.','sv.nt.refused':'Votre demande {service} de {amount} a été refusée.','sv.nt.request':'{from} demande {service} pour {amount}.',
  'op.SERVICE_BILL':'Paiement de facture','op.SERVICE_MOBILE_MONEY':'Mobile money','op.SERVICE_GIFT_CARD':'Carte cadeau'
});
Object.assign(TR.ar, {
  'sv.title':'الخدمات','sv.intro':'ادفع فاتورة أو أرسل عبر المحفظة المتنقلة أو اشترِ بطاقة هدية من رصيدك بالريال العُماني.',
  'sv.c.BILL':'فاتورة','sv.c.MOBILE_MONEY':'المحفظة المتنقلة','sv.c.GIFT_CARD':'بطاقة هدية',
  'sv.k.BILL':'فاتورة','sv.k.MOBILE_MONEY':'المحفظة المتنقلة','sv.k.GIFT_CARD':'بطاقة هدية',
  'sv.f.omNum':'رقم الهاتف (عُمان)','sv.f.awasr':'رقم الهاتف أو مرجع الحساب','sv.f.country':'الدولة','sv.f.mmNum':'رقم الهاتف',
  'sv.f.recipient':'اسم المستفيد (اختياري)','sv.f.card':'البطاقة (الاسم والقيمة)','sv.f.cardPh':'مثال: PlayStation 25 USD','sv.f.amount':'المبلغ (ريال)','sv.f.avail':'المتاح',
  'sv.next':'متابعة','sv.send':'إرسال الطلب','sv.edit':'تعديل','sv.mine':'طلباتي','sv.new':'طلب جديد','sv.view':'عرض طلباتي',
  'sv.cancel':'إلغاء الطلب','sv.cancelSure':'اضغط مرة أخرى للإلغاء','sv.none':'لا توجد طلبات','sv.noneD':'تظهر طلباتك هنا.','sv.msg':'رسالة',
  'sv.r.service':'الخدمة','sv.r.type':'النوع','sv.r.number':'الرقم','sv.r.country':'الدولة','sv.r.recipient':'المستفيد','sv.r.card':'البطاقة','sv.r.amount':'المبلغ','sv.r.ref':'المرجع','sv.r.date':'التاريخ',
  'sv.reserve':'يُحجز المبلغ من رصيدك فور إرسال الطلب، ويعود إلى رصيدك إذا رُفض الطلب أو أُلغي.',
  'sv.done.t':'الطلب قيد التنفيذ','sv.done.d':'سنُشعرك فور تأكيده.',
  'sv.st.sent':'أُرسل','sv.st.wait':'قيد التنفيذ','sv.st.done':'تم التأكيد',
  'sv.s.PENDING':'قيد التنفيذ','sv.s.CONFIRMED':'تم التأكيد','sv.s.REFUSED':'مرفوض','sv.s.CANCELLED':'ملغى',
  'sv.t.confirmed':'تم تأكيد الطلب','sv.t.refused':'تم رفض الطلب','sv.t.cancelled':'تم إلغاء الطلب','sv.t.sent':'تم إرسال الطلب',
  'sv.cc.CI':'ساحل العاج','sv.cc.SN':'السنغال','sv.cc.ML':'مالي','sv.cc.NG':'نيجيريا','sv.cc.US':'الولايات المتحدة',
  'sv.e.invalid_phone':'أدخل رقمًا صحيحًا.','sv.e.invalid_country':'اختر الدولة.','sv.e.invalid_card':'أدخل اسم البطاقة.','sv.e.invalid_amount':'أدخل مبلغًا.',
  'sv.e.amount_out_of_range':'هذا المبلغ خارج حدود هذه الخدمة.','sv.e.too_many_open':'لديك 5 طلبات قيد التنفيذ. انتظر تأكيد أحدها أو ألغِ أحدها.',
  'sv.e.insufficient_balance':'الرصيد غير كافٍ. لم يُحجز أي مبلغ.','sv.e.services_disabled':'الخدمات غير متاحة حاليًا.','sv.e.kyc_required':'وثّق هويتك لاستخدام الخدمات.',
  'sv.e.invalid_state':'لم يعد بالإمكان تعديل هذا الطلب.','sv.e.not_found':'الطلب غير موجود.','sv.e.unknown':'تعذّر إرسال الطلب. لم يُحجز أي مبلغ.',
  'sv.e.uncertain':'لا رد من الخادم. تحقق من طلباتك قبل المحاولة مجددًا.',
  'sv.nt.confirmed':'تم تأكيد طلبك {service} بمبلغ {amount}.','sv.nt.refused':'تم رفض طلبك {service} بمبلغ {amount}.','sv.nt.request':'{from} يطلب {service} بمبلغ {amount}.',
  'op.SERVICE_BILL':'دفع فاتورة','op.SERVICE_MOBILE_MONEY':'المحفظة المتنقلة','op.SERVICE_GIFT_CARD':'بطاقة هدية'
});

Object.assign(TR.fr, { 'sv.fam.BILL':'Factures', 'sv.fam.WA':'Afrique de l’Ouest', 'sv.fam.NG':'Nigeria', 'sv.fam.INTL':'International', 'sv.fam.GIFT_CARD':'Cartes cadeaux' });
Object.assign(TR.en, { 'sv.fam.BILL':'Bills', 'sv.fam.WA':'West Africa', 'sv.fam.NG':'Nigeria', 'sv.fam.INTL':'International', 'sv.fam.GIFT_CARD':'Gift cards' });
Object.assign(TR.ar, { 'sv.fam.BILL':'الفواتير', 'sv.fam.WA':'غرب أفريقيا', 'sv.fam.NG':'نيجيريا', 'sv.fam.INTL':'دولي', 'sv.fam.GIFT_CARD':'بطاقات الهدايا' });
const SvcHub = (() => {
  /* the six services; logo = file under assets/logos (null : name pill, never an invented logo) */
  const bl = k => (typeof BankLogos !== 'undefined' && BankLogos.files && BankLogos.files[k]) || '';
  const SV = {
    OOREDOO: { kind: 'BILL', name: 'Ooredoo', file: 'om-ooredoo.svg', alt: 'om-ooredoo.png' },
    OMANTEL: { kind: 'BILL', name: 'Omantel', file: 'om-omantel.svg', alt: 'om-omantel.png' },
    AWASR: { kind: 'BILL', name: 'Awasr', file: 'om-awasr.png', wd: 1 },
    ORANGE_MONEY: { kind: 'MOBILE_MONEY', name: 'Orange Money', file: 'om-orange.svg', alt: 'om-orange.png', sq: 1 },
    WAVE: { kind: 'MOBILE_MONEY', name: 'Wave', file: bl('ci-wave') || 'ci-wave.png', sq: 1 },
    LIKECARD: { kind: 'GIFT_CARD', name: 'Likecard', file: '' },
    /* Nigeria + transferts internationaux (20.1.1.30) : logos officiels fournis par le propriétaire (Zelle, MoneyGram, Airtel) ; sans fichier = pastille au nom */
    OPAY: { kind: 'MOBILE_MONEY', name: 'OPay', file: '', cc: ['NG'] },
    PALMPAY: { kind: 'MOBILE_MONEY', name: 'PalmPay', file: '', cc: ['NG'] },
    PAGA: { kind: 'MOBILE_MONEY', name: 'Paga', file: '', cc: ['NG'] },
    MONIEPOINT: { kind: 'MOBILE_MONEY', name: 'Moniepoint', file: '', cc: ['NG'] },
    KUDA: { kind: 'MOBILE_MONEY', name: 'Kuda', file: '', cc: ['NG'] },
    MTN_MOMO: { kind: 'MOBILE_MONEY', name: 'MTN MoMo', file: '', cc: ['NG'] },
    AIRTEL_MONEY: { kind: 'MOBILE_MONEY', name: 'Airtel Money', file: 'ng-airtel.svg', cc: ['NG'] },
    ZELLE: { kind: 'MOBILE_MONEY', name: 'Zelle', file: 'us-zelle.png', sq: 1, cc: ['US'] },
    MONEYGRAM: { kind: 'MOBILE_MONEY', name: 'MoneyGram', file: 'mg-moneygram.png', sq: 1, cc: ['US', 'NG', 'CI', 'SN', 'ML'] }
  };
  SV.ORANGE_MONEY.cc = ['CI', 'SN', 'ML']; SV.WAVE.cc = ['CI', 'SN', 'ML'];
  const ORDER = ['OOREDOO', 'OMANTEL', 'AWASR', 'ORANGE_MONEY', 'WAVE', 'LIKECARD', 'OPAY', 'PALMPAY', 'PAGA', 'MONIEPOINT', 'KUDA', 'MTN_MOMO', 'AIRTEL_MONEY', 'ZELLE', 'MONEYGRAM'];
  const KIND_IC = { BILL: 'doc', MOBILE_MONEY: 'mobile', GIFT_CARD: 'cards' };
  const CC = { CI: { dial: '225', len: 10, flag: 'ci' }, SN: { dial: '221', len: 9, flag: 'sn' }, ML: { dial: '223', len: 8, flag: 'ml' }, NG: { dial: '234', len: 10, flag: 'ng' }, US: { dial: '1', len: 10, flag: 'us' } };
  const ccOf = svc => ((SV[svc] && SV[svc].cc) || ['CI', 'SN', 'ML']);
  const CODES = ['invalid_phone', 'invalid_country', 'invalid_card', 'amount_out_of_range', 'too_many_open', 'insufficient_balance', 'services_disabled', 'kyc_required', 'invalid_state', 'not_found'];

  const S = { list: null, loadErr: false, f: null, busy: false, timer: 0, arm: '', armT: 0 };
  const top = title => refTop(title);
  const E = s => escapeHtml(String(s == null ? '' : s));
  const omr = v => CurrencyEngine.format(Number(v), 'OMR');
  const nameOf = id => (SV[id] && SV[id].name) || String(id || '');
  const isNetErr = e => { const m = String(e && e.message || e || ''); return /Failed to fetch|NetworkError|network|timeout|aborted|Load failed/i.test(m) && !/[a-z]+_[a-z_]+/.test(m); };
  const codeOf = e => { const m = String(e && (e.message || e.code) || e || ''); return CODES.find(c => m.indexOf(c) !== -1) || 'unknown'; };
  const errText = c => t(TR.en['sv.e.' + c] ? 'sv.e.' + c : 'sv.e.unknown');
  const when = ms => { try { return new Date(ms).toLocaleString(LANG === 'ar' ? 'ar-OM-u-nu-latn' : LANG === 'fr' ? 'fr-FR' : 'en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
  const phoneOf = raw => {                                    /* Oman : 8 chiffres, 7 ou 9 en tête, avec ou sans 968 / +968 / 00968 (même règle que le serveur) */
    let d = String(raw || '').replace(/[^0-9]/g, '');
    if (/^00968[79][0-9]{7}$/.test(d)) d = d.slice(2);
    if (/^[79][0-9]{7}$/.test(d)) d = '968' + d;
    return /^968[79][0-9]{7}$/.test(d) ? d : '';
  };
  const phoneShow = p => p ? '+' + p.slice(0, 3) + ' ' + p.slice(3, 7) + ' ' + p.slice(7) : '';

  /* ---------- logos (plaque blanche, fichier officiel ; pastille au nom sans fichier) ---------- */
  function logoHtml(id, cls) {
    const s = SV[id] || { name: String(id || ''), file: '' };
    if (!s.file) return '<span class="sv-logo sv-nm ' + (cls || '') + '" aria-hidden="true"><b>' + E(s.name) + '</b></span>';
    return '<span class="sv-logo' + (s.sq ? ' sv-sq' : '') + (s.wd ? ' sv-wd' : '') + ' ' + (cls || '') + '" aria-hidden="true"><img src="assets/logos/' + E(s.file) + '" alt="" decoding="async"' +
      (s.alt ? ' onerror="this.onerror=null;this.src=\'assets/logos/' + E(s.alt) + '\'"' : '') + '></span>';
  }
  const kindIc = (k, n) => '<span class="sv-ki" aria-hidden="true">' + icon(KIND_IC[k] || 'doc', n || 16) + '</span>';

  /* ---------- home : the strip of logo buttons (under the four round actions) ---------- */
  function strip() {
    return '<div class="am-sh mq-sec-h sv-sh"><h3>' + E(t('sv.title')) + '</h3><span class="am-link mq-link" role="button" tabindex="0" data-nav="svc">' + E(t('px.seeAll')) +
      (typeof mqI === 'function' ? mqI('chev', 'am-chev') : '') + '</span></div>' +
      '<div class="sv-strip" role="group" aria-label="' + E(t('sv.title')) + '">' +
      ORDER.map((id, i) => '<button type="button" class="sv-chip" data-svc-open="' + id + '" style="--i:' + i + '">' + logoHtml(id) + '<span>' + E(SV[id].name) + '</span></button>').join('') + '</div>';
  }

  /* ---------- hub : the six tiles + my requests ---------- */
  function tile(id, i) {
    const s = SV[id];
    return '<button type="button" class="sv-tile k-' + s.kind + (s.file ? '' : ' sv-nl') + '" data-svc-open="' + id + '" style="--i:' + i + '">' + logoHtml(id) + '<b>' + E(s.name) + '</b></button>';
  }
  /* 20.1.1.65 — les quinze services rangés par famille ; un service qui couvre plusieurs régions est dans « International » */
  const famOf = id => { const s = SV[id]; if (s.kind !== 'MOBILE_MONEY') return s.kind; const cc = ccOf(id); return cc.includes('US') ? 'INTL' : cc[0] === 'NG' ? 'NG' : 'WA'; };
  const FAMS = ['BILL', 'WA', 'NG', 'INTL', 'GIFT_CARD'];
  function families() {
    let n = 0;
    return FAMS.map(f => { const ids = ORDER.filter(id => famOf(id) === f); return ids.length ? '<section class="sv-fam"><h2>' + E(t('sv.fam.' + f)) + '</h2><div class="sv-grid">' + ids.map(id => tile(id, n++)).join('') + '</div></section>' : ''; }).join('');
  }
  function targetShow(r) {
    if (r.kind === 'GIFT_CARD') return r.detail || '';
    if (r.kind === 'MOBILE_MONEY') return (r.recipient ? r.recipient + ' · ' : '') + (r.target ? '+' + r.target : '');
    return /^968[79][0-9]{7}$/.test(r.target || '') ? phoneShow(r.target) : (r.target || '');
  }
  function rowHtml(r, i) {
    const st = String(r.status || 'PENDING').toUpperCase(), cls = st.toLowerCase();
    const note = (st === 'CONFIRMED' || st === 'REFUSED') && r.admin_note ? '<p class="sv-msg"><b>' + E(t('sv.msg')) + '</b> ' + E(r.admin_note) + '</p>' : '';
    const armed = S.arm === r.id;
    return '<li class="sv-row s-' + cls + '" style="--i:' + i + '"><div class="sv-r1">' + logoHtml(r.service, 'sv-sm') +
      '<span class="sv-rt"><b>' + E(nameOf(r.service)) + '</b><small class="ltr" dir="ltr">' + E(targetShow(r)) + '</small></span>' +
      '<span class="sv-ra"><b class="ltr" dir="ltr">' + E(omr(r.amount)) + '</b><em class="sv-st"><i class="sv-dot" aria-hidden="true"></i>' + E(t('sv.s.' + st)) + '</em></span></div>' +
      '<div class="sv-r2"><small class="ltr" dir="ltr">' + E(r.reference) + ' · ' + E(when(r.created_at)) + '</small>' +
      (st === 'PENDING' ? '<button type="button" class="sv-cancel' + (armed ? ' armed' : '') + '" data-svc-cancel="' + E(r.id) + '">' + E(t(armed ? 'sv.cancelSure' : 'sv.cancel')) + '</button>' : '') + '</div>' + note + '</li>';
  }
  const listHtml = () => S.list === null ? skeletonRows(2)
    : S.list.length ? S.list.map(rowHtml).join('')
    : '<li class="sv-empty">' + E(t('sv.none')) + ' — ' + E(t('sv.noneD')) + '</li>';
  function paintList() { const el = document.getElementById('sv-list'); if (el) el.innerHTML = listHtml(); }

  function renderHub() {
    return top(t('sv.title')) + '<div class="screen-body omx-page sv-page">' +      /* 20.1.1.37 : plus de paragraphe d'explication en tête (demande du propriétaire) */
      families() +
      '<section class="omx-card omx-sec sv-mine"><div class="omx-sh"><h2>' + E(t('sv.mine')) + '</h2></div><ul class="sv-list" id="sv-list">' + listHtml() + '</ul></section></div>';
  }

  async function load(silent) {
    try {
      const { data, error } = await sb.rpc('service_request_list', { p_limit: 50 });
      if (error) throw error;
      const prev = S.list, next = Array.isArray(data) ? data : [];
      S.loadErr = false;
      /* a request that was « En cours » and is now decided: tell the person (and refresh the balance, which the server changed) */
      let decided = false;
      if (prev) next.forEach(n => { const o = prev.find(x => x.id === n.id); if (o && o.status === 'PENDING' && n.status !== 'PENDING') { decided = true; if (n.status === 'CONFIRMED') toast(t('sv.t.confirmed'), 'success'); else if (n.status === 'REFUSED') toast(t('sv.t.refused'), 'error'); } });
      const changed = !prev || JSON.stringify(prev) !== JSON.stringify(next);
      S.list = next;
      if (decided) { try { await AuthEngine.hydrateRuntime(); } catch (e) {} }
      if (changed && R.current() === 'svc') paintList();
    } catch (e) { S.loadErr = true; if (S.list === null) S.list = []; if (!silent && R.current() === 'svc') paintList(); }
  }
  const stopPoll = () => { if (S.timer) { clearInterval(S.timer); S.timer = 0; } if (S.armT) { clearTimeout(S.armT); S.armT = 0; } S.arm = ''; };
  function startPoll() {
    stopPoll();
    S.timer = setInterval(() => { if (document.hidden || R.current() !== 'svc' || navigator.onLine === false) return; load(true); }, 15000);
    R.onLeave(stopPoll);
  }

  /* ---------- form ---------- */
  const blank = svc => ({ svc, step: 'form', target: '', country: ccOf(svc)[0], recipient: '', detail: '', amount: '', idem: '', err: {}, ref: '', amt: 0 });
  function open(svc) {
    if (!SV[svc]) return;
    S.f = blank(svc);
    R.go('svc-form');
  }
  function cleanTarget(f) {
    const kind = SV[f.svc].kind, raw = String(f.target || '').trim();
    if (kind === 'BILL') {
      const p = phoneOf(raw); if (p) return { ok: true, value: p, show: phoneShow(p) };
      if (f.svc === 'AWASR' && /^[0-9A-Za-z-]{6,20}$/.test(raw)) return { ok: true, value: raw.toUpperCase(), show: raw.toUpperCase() };
      return { ok: false };
    }
    if (kind === 'MOBILE_MONEY') {
      const c = CC[f.country]; if (!c) return { ok: false };
      let d = raw.replace(/[^0-9]/g, '');
      if (f.country === 'NG' && /^0[0-9]{10}$/.test(d)) d = d.slice(1);       /* 0803… -> 803… (même règle que le serveur) */
      if (d.indexOf(c.dial) === 0 && d.length === c.dial.length + c.len) d = d.slice(c.dial.length);
      if (d.length !== c.len) return { ok: false };
      return { ok: true, value: c.dial + d, show: '+' + c.dial + ' ' + d };
    }
    return { ok: true, value: null, show: '' };
  }
  function amountOf(f) {
    const raw = String(f.amount || '').trim().replace(',', '.'), n = Number(raw);
    return /^\d+(\.\d{0,3})?$/.test(raw) && n > 0 ? Math.round(n * 1000) / 1000 : 0;
  }
  function validate(f) {
    const kind = SV[f.svc].kind, e = {};
    if (kind !== 'GIFT_CARD' && !cleanTarget(f).ok) e.target = 'invalid_phone';
    if (kind === 'GIFT_CARD' && String(f.detail || '').trim().length < 3) e.card = 'invalid_card';
    const a = amountOf(f);
    if (!a) e.amount = 'invalid_amount';
    else { const acc = mainAccount(); if (a > Number(acc.availableBalance != null ? acc.availableBalance : acc.balance || 0)) e.amount = 'insufficient_balance'; }
    return e;
  }
  const errP = (id, code) => '<p class="wd-err" id="sv-e-' + id + '" role="alert">' + (code ? E(errText(code)) : '') + '</p>';
  const head = f => '<div class="sv-head">' + logoHtml(f.svc, 'sv-big') + '<div><b>' + E(nameOf(f.svc)) + '</b><small>' + kindIc(SV[f.svc].kind, 14) + '<span>' + E(t('sv.k.' + SV[f.svc].kind)) + '</span></small></div></div>';

  function formHtml() {
    const f = S.f, kind = SV[f.svc].kind, hide = !!Runtime.hideBalance, acc = mainAccount();
    const avail = hide ? '••••••' : omr(acc.availableBalance != null ? acc.availableBalance : acc.balance || 0);
    let fields = '';
    if (kind === 'BILL') {
      const aw = f.svc === 'AWASR';
      fields = '<section class="omx-card wd-fields"><label for="sv-target">' + E(t(aw ? 'sv.f.awasr' : 'sv.f.omNum')) + '</label>' +
        (aw ? '<input id="sv-target" class="input ltr" dir="ltr" inputmode="text" autocapitalize="characters" autocomplete="off" maxlength="24" data-sv-in="target" value="' + E(f.target) + '">'
          : '<div class="tp-ph ltr" dir="ltr"><span aria-hidden="true">+968</span><input id="sv-target" class="input ltr" dir="ltr" type="tel" inputmode="tel" autocomplete="off" maxlength="18" data-sv-in="target" value="' + E(f.target) + '"></div>') +
        errP('target', f.err.target) + '</section>';
    } else if (kind === 'MOBILE_MONEY') {
      fields = '<section class="omx-card omx-sec"><div class="omx-sh"><h2>' + E(t('sv.f.country')) + '</h2></div><div class="sv-ctry" role="group" aria-label="' + E(t('sv.f.country')) + '">' +
        ccOf(f.svc).map(k => '<button type="button" class="sv-c' + (f.country === k ? ' on' : '') + '" data-svc-country="' + k + '" aria-pressed="' + (f.country === k) + '"><img src="assets/flags/' + CC[k].flag + '.png" alt="" width="28" height="20" decoding="async"><b>' + E(t('sv.cc.' + k)) + '</b><small class="ltr" dir="ltr">+' + CC[k].dial + '</small></button>').join('') + '</div></section>' +
        '<section class="omx-card wd-fields"><label for="sv-target">' + E(t('sv.f.mmNum')) + '</label><div class="tp-ph ltr" dir="ltr"><span aria-hidden="true" id="sv-dial">+' + CC[f.country].dial + '</span>' +
        '<input id="sv-target" class="input ltr" dir="ltr" type="tel" inputmode="tel" autocomplete="off" maxlength="18" data-sv-in="target" value="' + E(f.target) + '"></div>' + errP('target', f.err.target) +
        '<label for="sv-rec" class="sv-l2">' + E(t('sv.f.recipient')) + '</label><input id="sv-rec" class="input" maxlength="80" autocomplete="off" data-sv-in="recipient" value="' + E(f.recipient) + '"></section>';
    } else {
      fields = '<section class="omx-card wd-fields"><label for="sv-card">' + E(t('sv.f.card')) + '</label><input id="sv-card" class="input" maxlength="60" autocomplete="off" placeholder="' + E(t('sv.f.cardPh')) + '" data-sv-in="detail" value="' + E(f.detail) + '">' + errP('card', f.err.card) + '</section>';
    }
    return top(nameOf(f.svc)) + '<div class="screen-body omx-page wd-form sv-form">' + head(f) + fields +
      '<section class="omx-card wd-amt"><label for="sv-amt">' + E(t('sv.f.amount')) + '</label><div class="wd-amt-in"><input id="sv-amt" inputmode="decimal" autocomplete="off" placeholder="0" data-sv-in="amount" value="' + E(f.amount) + '"><span>OMR</span></div>' +
      errP('amount', f.err.amount) + '<p class="sv-av">' + E(t('sv.f.avail')) + ' <b class="ltr" dir="ltr">' + E(avail) + '</b></p></section>' +
      '<button class="btn btn-primary btn-block" id="sv-next"><span class="dir-flip" style="display:inline-flex">' + icon('arrowRight', 18) + '</span><span>' + E(t('sv.next')) + '</span></button></div>';
  }

  function reviewHtml() {
    const f = S.f, kind = SV[f.svc].kind, tg = cleanTarget(f), a = amountOf(f);
    const row = (k, v, cls) => '<div><dt>' + E(k) + '</dt><dd class="' + (cls || '') + '" dir="auto">' + v + '</dd></div>';
    let rows = row(t('sv.r.service'), '<span class="sv-inl">' + logoHtml(f.svc, 'sv-xs') + E(nameOf(f.svc)) + '</span>') + row(t('sv.r.type'), E(t('sv.k.' + kind)));
    if (kind === 'MOBILE_MONEY') rows += row(t('sv.r.country'), E(t('sv.cc.' + f.country))) + row(t('sv.r.number'), E(tg.show), 'ltr');
    else if (kind === 'BILL') rows += row(t('sv.r.number'), E(tg.show), 'ltr');
    if (kind === 'MOBILE_MONEY' && String(f.recipient || '').trim()) rows += row(t('sv.r.recipient'), E(String(f.recipient).trim()));
    if (kind === 'GIFT_CARD') rows += row(t('sv.r.card'), E(String(f.detail).trim()));
    rows += row(t('sv.r.amount'), '<b>' + E(omr(a)) + '</b>', 'ltr');
    return top(nameOf(f.svc)) + '<div class="screen-body omx-page wd-form sv-form">' + head(f) +
      '<section class="omx-card"><dl class="wd-sum">' + rows + '</dl></section><p class="sv-note" role="note">' + E(t('sv.reserve')) + '</p>' +
      (f.sendErr ? '<p class="wd-err" role="alert">' + E(f.sendErr) + '</p>' : '') +
      '<div class="omx-btns"><button class="btn btn-primary" id="sv-send">' + icon('send', 18) + '<span>' + E(t('sv.send')) + '</span></button>' +
      '<button class="btn btn-secondary" data-svc-edit="1">' + E(t('sv.edit')) + '</button></div></div>';
  }

  function doneHtml() {
    const f = S.f, tg = cleanTarget(f), kind = SV[f.svc].kind;
    const steps = ['sent', 'wait', 'done'].map((k, i) => '<li class="sv-step ' + (i === 0 ? 'ok' : i === 1 ? 'now' : 'todo') + '"' + (i === 1 ? ' aria-current="step"' : '') + '><i aria-hidden="true"></i><span>' + E(t('sv.st.' + k)) + '</span></li>').join('');
    const who = kind === 'GIFT_CARD' ? String(f.detail).trim() : (kind === 'MOBILE_MONEY' ? (String(f.recipient || '').trim() ? String(f.recipient).trim() + ' · ' : '') + tg.show : tg.show);
    return top(nameOf(f.svc)) + '<div class="screen-body omx-page sv-form sv-done"><section class="omx-card sv-hero" aria-live="polite">' +
      '<div class="sv-anim" aria-hidden="true"><svg viewBox="0 0 80 80" width="96" height="96"><circle class="sv-a-ring" cx="40" cy="40" r="34"/><circle class="sv-a-face" cx="40" cy="40" r="27"/><path class="sv-a-h1" d="M40 40V24"/><path class="sv-a-h2" d="M40 40h11"/></svg></div>' +
      '<div class="sv-hamt ltr" dir="ltr">' + E(omr(f.amt)) + '</div><b>' + E(t('sv.done.t')) + '</b><p>' + E(t('sv.done.d')) + '</p></section>' +
      '<ol class="sv-steps" aria-label="' + E(t('sv.mine')) + '">' + steps + '</ol>' +
      '<section class="omx-card"><dl class="wd-sum"><div><dt>' + E(t('sv.r.service')) + '</dt><dd><span class="sv-inl">' + logoHtml(f.svc, 'sv-xs') + E(nameOf(f.svc)) + '</span></dd></div>' +
      (who ? '<div><dt>' + E(t(kind === 'GIFT_CARD' ? 'sv.r.card' : 'sv.r.number')) + '</dt><dd class="ltr" dir="auto">' + E(who) + '</dd></div>' : '') +
      '<div><dt>' + E(t('sv.r.ref')) + '</dt><dd class="ltr" dir="ltr">' + E(f.ref) + '</dd></div></dl></section>' +
      '<div class="omx-btns"><button class="btn btn-primary" data-svc-mine="1">' + E(t('sv.view')) + '</button><button class="btn btn-secondary" data-svc-again="1">' + E(t('sv.new')) + '</button></div></div>';
  }

  function renderForm() {
    const f = S.f;
    if (!f) { setTimeout(() => R.go('svc', { replace: true }), 0); return ''; }
    return f.step === 'done' ? doneHtml() : f.step === 'review' ? reviewHtml() : formHtml();
  }

  function setErr(id, code) { const el = document.getElementById('sv-e-' + id); if (el) el.textContent = code ? errText(code) : ''; }
  function next() {
    const f = S.f; if (!f) return;
    f.err = validate(f);
    ['target', 'card', 'amount'].forEach(k => setErr(k, f.err[k]));
    if (Object.keys(f.err).length) { const first = document.querySelector('.sv-form [role="alert"]:not(:empty)'); if (first && first.scrollIntoView) first.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    f.step = 'review'; f.sendErr = ''; f.idem = uuid();
    R.go('svc-form', { force: true });
  }
  async function send(btn) {
    const f = S.f; if (!f || S.busy) return;
    const kind = SV[f.svc].kind, tg = cleanTarget(f), a = amountOf(f);
    if (navigator.onLine === false) { toast(t('px.offlineSend'), 'error'); return; }
    S.busy = true; UIKit.loading(btn, true);
    let res;
    try {
      res = await sb.rpc('service_request_create', {
        p_service: f.svc, p_target: tg.value, p_amount: a, p_country: kind === 'MOBILE_MONEY' ? f.country : null,
        p_recipient: kind === 'MOBILE_MONEY' && String(f.recipient || '').trim() ? String(f.recipient).trim() : null,
        p_detail: kind === 'GIFT_CARD' ? String(f.detail).trim() : null, p_key: f.idem });
    } catch (e) { res = { error: e }; }
    S.busy = false; UIKit.loading(btn, false);
    if (res.error) {
      if (isNetErr(res.error)) { f.sendErr = t('sv.e.uncertain'); toast(f.sendErr, 'error'); R.go('svc-form', { force: true }); return; }   /* the same key is kept : a retry cannot create a second request */
      f.sendErr = errText(codeOf(res.error)); f.idem = uuid(); toast(f.sendErr, 'error'); R.go('svc-form', { force: true }); return;
    }
    const d = res.data || {};
    f.step = 'done'; f.ref = d.reference || ''; f.amt = a; f.sendErr = ''; f.idem = '';
    S.list = null;                                              /* the list is read again when the person opens it */
    try { await AuthEngine.hydrateRuntime(); } catch (e) {}
    toast(t('sv.t.sent'), 'success');
    R.go('svc-form', { force: true });
  }
  async function cancel(id) {
    if (S.arm !== id) {                                          /* first tap : arm (second tap within 4 s cancels) */
      S.arm = id; if (S.armT) clearTimeout(S.armT);
      S.armT = setTimeout(() => { S.arm = ''; S.armT = 0; paintList(); }, 4000); paintList(); return;
    }
    S.arm = ''; if (S.armT) { clearTimeout(S.armT); S.armT = 0; }
    let res; try { res = await sb.rpc('service_request_cancel', { p_id: id }); } catch (e) { res = { error: e }; }
    if (res.error) { toast(isNetErr(res.error) ? t('sv.e.uncertain') : errText(codeOf(res.error)), 'error'); await load(true); paintList(); return; }
    toast(t('sv.t.cancelled'), 'success');
    try { await AuthEngine.hydrateRuntime(); } catch (e) {}
    await load(true); paintList();
  }

  function bind(info) {
    if (!info) return;
    if (info.id === 'svc') { const first = S.list === null || S.loadErr; if (!first) paintList(); load(!first); startPoll(); return; }   /* first visit : skeleton, then the list ; otherwise the known list at once and a quiet refresh */
    if (info.id !== 'svc-form') return;
    const f = S.f; if (!f) return;
    const nx = document.getElementById('sv-next'); if (nx) nx.onclick = next;
    const sd = document.getElementById('sv-send'); if (sd) sd.onclick = () => send(sd);
  }
  document.addEventListener('input', e => {
    const el = e.target && e.target.closest && e.target.closest('#svc-form [data-sv-in]'); if (!el || !S.f) return;
    S.f[el.getAttribute('data-sv-in')] = el.value;
  });
  document.addEventListener('click', e => {
    const q = sel => e.target.closest && e.target.closest(sel);
    const o = q('[data-svc-open]'); if (o) { e.preventDefault(); open(o.getAttribute('data-svc-open')); return; }
    const c = q('#svc-form [data-svc-country]');
    if (c && S.f) {                                              /* in place : the country chip and the dial prefix change, nothing is redrawn */
      S.f.country = c.getAttribute('data-svc-country');
      document.querySelectorAll('#svc-form [data-svc-country]').forEach(b => { const on = b === c; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      const dl = document.getElementById('sv-dial'); if (dl) dl.textContent = '+' + CC[S.f.country].dial; return;
    }
    const ed = q('#svc-form [data-svc-edit]'); if (ed && S.f) { S.f.step = 'form'; S.f.idem = ''; R.go('svc-form', { force: true }); return; }
    const mine = q('#svc-form [data-svc-mine]'); if (mine) { S.f = null; S.list = null; R.go('svc'); return; }
    const again = q('#svc-form [data-svc-again]'); if (again) { S.f = null; R.go('svc', { replace: true }); return; }
    const cn = q('#svc [data-svc-cancel]'); if (cn) { cancel(cn.getAttribute('data-svc-cancel')); return; }
  });

  R.register({ svc: renderHub, 'svc-form': renderForm });
  R.on(info => { try { bind(info); } catch (e) { console.error('[services]', e); } });
  return { strip, open, logoHtml, phoneOf, SV, ORDER, state: S, load };
})();
