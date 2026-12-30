'use strict';

/* ============================================================
   Amvora 19.3.4 — TRANSFERT D'ARGENT PAR L'ADMINISTRATEUR (banque ou numéro) — RÉSERVÉ À L'ADMINISTRATEUR
   Circuit voulu par le propriétaire (30/11/2026) : l'administrateur choisit « Banque » ou « Numéro », saisit le compte ou le numéro,
   le nom du bénéficiaire et le montant, puis appuie sur « Transférer » : l'opération est CONFIRMÉE tout de suite (admin_transfer_send).
   L'application ne déplace pas l'argent : l'administrateur l'a envoyé lui-même. Aucun autre compte ne voit ce service.
   ============================================================ */
Object.assign(TR.en, { 'at.country':'Country','at.service':'Service or bank','at.account':'Account number or IBAN' });
Object.assign(TR.fr, { 'at.country':'Pays','at.service':'Service ou banque','at.account':'Numéro de compte ou IBAN' });
Object.assign(TR.ar, { 'at.country':'الدولة','at.service':'الخدمة أو البنك','at.account':'رقم الحساب أو IBAN' });
Object.assign(TR.en, {
  'at.short':'Transfer','at.title':'Money transfer',
  'at.ch':'Send to','at.bank':'Bank account','at.number':'Mobile number',
  'at.bankName':'Bank name','at.account':'Account number or IBAN',
  'at.phone':'Mobile number','at.recipient':'Recipient name','at.recipientH':'As on the account','at.amount':'Amount (OMR)',
  
  'at.go':'Transfer','at.msg':'Transfer of {a} OMR to {r} recorded as confirmed.','at.done':'Done','at.again':'New transfer',
  'at.ok':'Transfer confirmed','at.ko':'Not recorded',
  'at.e.invalid_channel':'Choose bank account or number.','at.e.missing_field:recipient':'Enter the recipient name.','at.e.missing_field:bank':'Enter the bank name.',
  'at.e.invalid_account':'The account must be an IBAN (OM + 21 characters) or 6 to 20 digits.','at.e.invalid_phone':'Enter an Omani number (8 digits, starting with 7 or 9).',
  'at.e.invalid_amount':'Enter an amount.','at.e.limit_per_transaction':'The amount is above the limit.',
  'at.e.forbidden':'Your account is not allowed to do this.','at.e.unknown':'The transfer could not be recorded. Nothing was debited.','at.e.uncertain':'No answer from the server. Check the list before trying again.'
});
Object.assign(TR.fr, {
  'at.short':'Transfert','at.title':'Transfert d’argent',
  'at.ch':'Envoyer vers','at.bank':'Compte bancaire','at.number':'Numéro de mobile',
  'at.bankName':'Nom de la banque','at.account':'Numéro de compte ou IBAN',
  'at.phone':'Numéro de mobile','at.recipient':'Nom du bénéficiaire','at.recipientH':'Tel qu’il figure sur le compte','at.amount':'Montant (OMR)',
  
  'at.go':'Transférer','at.msg':'Transfert de {a} OMR à {r} enregistré comme confirmé.','at.done':'Terminé','at.again':'Nouveau transfert',
  'at.ok':'Transfert confirmé','at.ko':'Non enregistré',
  'at.e.invalid_channel':'Choisissez compte bancaire ou numéro.','at.e.missing_field:recipient':'Saisissez le nom du bénéficiaire.','at.e.missing_field:bank':'Saisissez le nom de la banque.',
  'at.e.invalid_account':'Le compte doit être un IBAN (OM + 21 caractères) ou 6 à 20 chiffres.','at.e.invalid_phone':'Saisissez un numéro omanais (8 chiffres, commence par 7 ou 9).',
  'at.e.invalid_amount':'Saisissez un montant.','at.e.limit_per_transaction':'Le montant dépasse la limite.',
  'at.e.forbidden':'Votre compte ne peut pas faire cette opération.','at.e.unknown':'Le transfert n’a pas pu être enregistré. Rien n’a été débité.','at.e.uncertain':'Pas de réponse du serveur. Vérifiez la liste avant de recommencer.'
});
Object.assign(TR.ar, {
  'at.short':'تحويل','at.title':'تحويل أموال',
  'at.ch':'الإرسال إلى','at.bank':'حساب بنكي','at.number':'رقم هاتف',
  'at.bankName':'اسم البنك','at.account':'رقم الحساب أو IBAN',
  'at.phone':'رقم الهاتف','at.recipient':'اسم المستلم','at.recipientH':'كما هو في الحساب','at.amount':'المبلغ (ريال)',
  
  'at.go':'تحويل','at.msg':'تم تسجيل تحويل {a} ريال إلى {r} كمؤكَّد.','at.done':'تم','at.again':'تحويل جديد',
  'at.ok':'تم تأكيد التحويل','at.ko':'لم يُسجَّل',
  'at.e.invalid_channel':'اختر حساباً بنكياً أو رقماً.','at.e.missing_field:recipient':'أدخل اسم المستلم.','at.e.missing_field:bank':'أدخل اسم البنك.',
  'at.e.invalid_account':'يجب أن يكون الحساب IBAN (OM + 21 حرفاً) أو من 6 إلى 20 رقماً.','at.e.invalid_phone':'أدخل رقماً عُمانياً (8 أرقام تبدأ بـ 7 أو 9).',
  'at.e.invalid_amount':'أدخل مبلغاً.','at.e.limit_per_transaction':'المبلغ يتجاوز الحد.',
  'at.e.forbidden':'حسابك غير مخوّل لهذه العملية.','at.e.unknown':'تعذّر تسجيل التحويل. لم يُخصم أي مبلغ.','at.e.uncertain':'لا رد من الخادم. تحقق من القائمة قبل المحاولة من جديد.'
});

Object.assign(TR.en, { 'at.clear':'Clear' });
Object.assign(TR.en, { 'at.bref':'Bank reference','at.brefPh':'Without it, no SMS is sent','at.e.invalid_tid':'Wrong reference: 6 to 32 letters or digits, as the bank gave it.' });
Object.assign(TR.fr, { 'at.bref':'Référence de la banque','at.brefPh':'Sans elle, aucun SMS envoyé','at.e.invalid_tid':'Référence incorrecte : 6 à 32 lettres ou chiffres, comme la banque l’a donnée.' });
Object.assign(TR.ar, { 'at.bref':'مرجع البنك','at.brefPh':'بدونه لا تُرسل أي رسالة SMS','at.e.invalid_tid':'مرجع غير صحيح: من 6 إلى 32 حرفاً أو رقماً كما أعطاه البنك.' });
Object.assign(TR.en, { 'at.pickT':'Countries and banks','at.pickS':'Change' });
Object.assign(TR.en, { 'at.next':'Next','at.change':'Change recipient','at.benef':'Beneficiaries','at.phoneH':'Enter the phone number' });
Object.assign(TR.en, { 'at.to':'To' }); Object.assign(TR.fr, { 'at.to':'Vers' }); Object.assign(TR.ar, { 'at.to':'إلى' });
Object.assign(TR.en, { 'at.when':'Date','at.receipt':'View receipt' });
Object.assign(TR.en, { 'at.sentTo':'Sent to','at.saved':'In your beneficiaries','at.amtSent':'Amount sent','at.share':'Share','at.copied':'Copied' });
Object.assign(TR.en, { 'tf.title':'Transfers','tf.link':'See transfers','tf.empty':'No transfer yet','tf.emptyD':'Credit and money transfers appear here, apart from the crypto operations.' });
Object.assign(TR.fr, { 'at.clear':'Effacer' });
Object.assign(TR.fr, { 'at.pickT':'Pays et banques','at.pickS':'Changer' });
Object.assign(TR.fr, { 'at.next':'Suivant','at.change':'Changer de bénéficiaire','at.benef':'Bénéficiaires','at.phoneH':'Saisissez le numéro' });
Object.assign(TR.fr, { 'at.when':'Date','at.receipt':'Voir le reçu' });
Object.assign(TR.fr, { 'at.sentTo':'Envoyé à','at.saved':'Dans vos bénéficiaires','at.amtSent':'Montant envoyé','at.share':'Partager','at.copied':'Copié' });
Object.assign(TR.fr, { 'tf.title':'Transferts','tf.link':'Voir les transferts','tf.empty':'Aucun transfert','tf.emptyD':'Les transferts de crédit et d’argent apparaissent ici, séparés des opérations crypto.' });
Object.assign(TR.ar, { 'at.clear':'مسح' });
Object.assign(TR.ar, { 'at.pickT':'الدول والبنوك','at.pickS':'تغيير' });
Object.assign(TR.ar, { 'at.next':'التالي','at.change':'تغيير المستفيد','at.benef':'المستفيدون','at.phoneH':'أدخل رقم الهاتف' });
Object.assign(TR.ar, { 'at.when':'التاريخ','at.receipt':'عرض الإيصال' });
Object.assign(TR.ar, { 'at.sentTo':'تم الإرسال إلى','at.saved':'ضمن المستفيدين','at.amtSent':'المبلغ المرسل','at.share':'مشاركة','at.copied':'تم النسخ' });
Object.assign(TR.ar, { 'tf.title':'التحويلات','tf.link':'عرض التحويلات','tf.empty':'لا توجد تحويلات','tf.emptyD':'تظهر تحويلات الرصيد والأموال هنا، منفصلة عن عمليات العملات الرقمية.' });

const AdminTransfer = (() => {
  const CAT = (typeof TransferCatalog !== 'undefined') ? TransferCatalog : { countries: [], services: [] };
  const S = { f: { country: 'OM', svc: '' }, step: 'num', done: null, busy: false, idem: '' };
  const top = title => refTop(title);
  const lang = () => ((typeof LANG !== 'undefined' && LANG) ? LANG : 'fr');
  const isAdmin = () => { try { return !!(Runtime && Runtime.ctx && Runtime.ctx.role === 'admin'); } catch (e) { return false; } };
  const isNetErr = e => { const m = String(e && e.message || e || ''); return /Failed to fetch|NetworkError|network|timeout|aborted|Load failed/i.test(m) && !/[a-z]+_[a-z_]+/.test(m); };
  /* 20.1.1.102 — référence donnée par la banque pour un paiement vraiment fait ; même règle que bankReference (credit-topup/lib.ts).
     Le SMS ne part que vers un numéro omanais, et seulement avec elle. */
  const refOf = BankRef.clean, refOk = BankRef.ok;                /* 20.1.1.106 : une seule règle, js/ui/bank-ref.js */
  const hasSms = (ch, iso) => ch === 'NUMBER' && iso === 'OM';
  const errText = c => { const k = String(c || ''); return t(TR.en['at.e.' + k] ? 'at.e.' + k : 'at.e.unknown'); };
  const omr = v => CurrencyEngine.format(Number(v), 'OMR');
  const nm = o => (o && o.n && (o.n[lang()] || o.n.en)) || '';

  /* ---------- catalogue : pays → services (portefeuilles mobiles, puis banques) ---------- */
  const OM_FALLBACK = { iso: 'OM', dial: '968', flag: 'om.png', n: { en: 'Oman', fr: 'Oman', ar: 'عُمان' } };
  const countries = () => (CAT.countries && CAT.countries.length ? CAT.countries : [OM_FALLBACK]);
  const countryOf = iso => countries().find(c => c.iso === iso) || countries()[0];
  /* 20.1.1.77 — « les services sans icône ni logo, enlève-les » : la liste à choisir n'a que des logos ; allOf garde tout pour un choix déjà fait */
  const logoFile = x => ((typeof BankLogos !== 'undefined' && BankLogos.files[x.id]) || x.logo || '');
  const servicesOf = iso => allOf(iso).filter(x => x.generic || logoFile(x));
  function allOf(iso) {
    const l = (CAT.services || []).filter(x => x.c === iso), w = l.filter(x => x.k === 'wallet'), b = l.filter(x => x.k === 'bank');
    const base = iso === 'OM' ? [{ id: 'om-number', c: 'OM', k: 'wallet', generic: true, n: { en: 'Mobile number', fr: 'Numéro de mobile', ar: 'رقم هاتف' } }] : [];
    return base.concat(w, b);
  }
  const svcOf = () => { return allOf(S.f.country).find(x => x.id === S.f.svc) || servicesOf(S.f.country)[0] || null; };
  const kindOf = svc => (svc && svc.k === 'bank') ? 'BANK' : 'NUMBER';

  /* ---------- numéros et comptes ---------- */
  function phoneOf(raw) {                                   /* Oman : 8 chiffres, 7 ou 9 en tête, avec ou sans 968 / +968 / 00968 */
    let d = String(raw || '').replace(/[^0-9]/g, '');
    if (/^00968[79][0-9]{7}$/.test(d)) d = d.slice(2);
    if (/^[79][0-9]{7}$/.test(d)) d = '968' + d;
    return /^968[79][0-9]{7}$/.test(d) ? d : '';
  }
  function fullPhone(iso, raw) {                            /* autres pays : indicatif + numéro, 8 à 14 chiffres en tout */
    if (iso === 'OM') return phoneOf(raw);
    const dial = countryOf(iso).dial; let d = String(raw || '').replace(/[^0-9]/g, '');
    if (d.startsWith('00')) d = d.slice(2);
    if (!(d.startsWith(dial) && d.length >= dial.length + 6)) d = dial + (iso === 'CI' ? d : d.replace(/^0+/, ''));
    return /^[0-9]{8,14}$/.test(d) ? d : '';
  }
  const accOf = raw => String(raw || '').replace(/[\s+-]/g, '').toUpperCase();
  const accOk = a => /^[A-Z]{2}[0-9A-Z]{13,32}$/.test(a) || /^[0-9]{6,20}$/.test(a);
  const phoneShow = (iso, p) => !p ? '' : (iso === 'OM' ? '+' + p.slice(0, 3) + ' ' + p.slice(3, 7) + ' ' + p.slice(7) : '+' + p);
  const nameOf = c => String((c && (c.name || c.fullName)) || '').trim();
  const digitsOf = v => String(v || '').replace(/\D/g, '');
  function savedOf(ch, iso, key) {                          /* the administrator's saved beneficiaries: exact match only */
    try {
      if (!key) return null;
      if (ch === 'NUMBER') return iso === 'OM' ? ContactsEngine.byExactNumber(key) : (ContactsEngine.all().find(c => digitsOf(c.digits || c.number) === key) || null);
      if (!/[A-Z]/.test(key) && key.length < 9) return null;      /* a short numeric account could be mistaken for a phone number */
      return ContactsEngine.all().find(c => accOf(c.number) === key) || null;
    } catch (e) { return null; }
  }
  const idOf = () => { const svc = svcOf(), ch = kindOf(svc), f = S.f; return { svc, ch, key: ch === 'NUMBER' ? fullPhone(f.country, f.phone) : (accOk(accOf(f.account)) ? accOf(f.account) : '') }; };

  /* 20.1.1.21 — the field only takes the number (or the account): a saved beneficiary shows its EXACT name at once,
     a complete number without a name shows « Account not found » (and can be added on the spot) */
  function paintWho() {
    const who = document.getElementById('at-who'); if (!who) return 'empty';
    const f = S.f, { ch, key } = idOf();
    const st = Recipient.paint(who, { key, show: ch === 'NUMBER' ? phoneShow(f.country, key) : key, prefix: 'at', account: ch === 'BANK',
      find: k => savedOf(ch, f.country, k),
      add: name => ContactsEngine.add({ number: key, name, fullName: name, country: f.country }),
      onChange: () => paintWho() });
    f.name = st === 'found' ? Recipient.nameIn(who) : '';
    if (st === 'found' && S.last !== 'found' + key) { try { UIKit.haptic('tap'); } catch (e) {} }
    S.last = st + key;
    const loc = ch === 'NUMBER' && key ? (f.country === 'OM' ? key.slice(3) : key.slice(countryOf(f.country).dial.length)) : '';
    document.querySelectorAll('#admin-transfer [data-at-ben]').forEach(b => { const on = !!loc && b.getAttribute('data-at-ben') === loc; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    const clr = document.querySelector('#admin-transfer [data-at-clr]'); if (clr) clr.hidden = !String(f.phone || '').trim();
    const e = document.getElementById(ch === 'BANK' ? 'at-e-acc' : 'at-e-phone'); if (e && st !== 'empty') e.textContent = '';
    const nx = document.getElementById('at-next'); if (nx) { nx.disabled = st !== 'found'; nx.setAttribute('aria-disabled', String(st !== 'found')); }
    return st;
  }

  /* ---------- drapeaux : vrais fichiers (assets/flags, Wikimedia Commons), jamais d'emoji (propriétaire, 06/12/2026) ---------- */
  function flagImg(iso) {
    return '<img class="xp-flag" src="assets/flags/' + escapeHtml(String(iso || '').toLowerCase()) + '.png" alt="" width="24" height="16" decoding="async" onerror="this.remove()">';
  }

  /* ---------- tuiles : logo officiel (BankLogos : encart Wikipédia, sinon icône du site), sinon une pastille au nom (jamais un faux logo) ---------- */
  function logoHtml(svc) {
    const name = (svc.n && svc.n.en) || nm(svc), ini = svc.generic ? '+' : (name.replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '·');
    const col = svc.color || '#4B5563', BL = typeof BankLogos !== 'undefined' ? BankLogos : null, file = (BL && BL.files[svc.id]) || svc.logo;
    const dark = !!(file && BL && BL.dark.includes(svc.id));  /* logo publié pour fond sombre (texte blanc) : plaque sombre */
    return '<span class="xp-logo' + (file ? ' has-img' : '') + (dark ? ' on-dark' : '') + (file && /^(kit|mark)\//.test(file) ? ' is-kit' : '') + '" style="--xp:' + escapeHtml(col) + '"><i class="xp-mono" aria-hidden="true">' + (svc.generic ? icon('mobile', 20) : escapeHtml(ini)) + '</i>' +
      (file ? '<img src="assets/logos/' + escapeHtml(file) + '" alt="" loading="lazy" decoding="async" onerror="this.remove()">' : '') + '</span>';
  }
  /* beneficiaries of this country (saved names only), as round initials — a tap writes the number (screenshot of the owner, 09/12/2026) */
  function benefHtml(iso) {
    let l = []; try { l = ContactsEngine.all(); } catch (e) {}
    const dial = countryOf(iso).dial;
    l = l.filter(x => nameOf(x)).map(x => ({ x, d: digitsOf(x.digits || x.number) })).filter(o => iso === 'OM' ? /^(968)?[79][0-9]{7}$/.test(o.d) : (o.d.startsWith(dial) && o.d.length > dial.length + 5))
      .sort((p, q) => Number(q.x.createdAt || 0) - Number(p.x.createdAt || 0)).slice(0, 12);
    if (!l.length) return '';
    const show = d => iso === 'OM' ? phoneShow('OM', phoneOf(d)) : '+' + d;
    const local = d => iso === 'OM' ? phoneOf(d).slice(3) : d.slice(dial.length);
    return '<section class="omx-card omx-sec at-bf"><div class="omx-sh"><h2>' + escapeHtml(t('at.benef')) + ' · ' + l.length + '</h2></div><div class="at-bf-row" role="list">' +
      l.map(o => '<button type="button" class="at-bf-it" role="listitem" data-at-ben="' + escapeHtml(local(o.d)) + '" aria-label="' + escapeHtml(maskName(nameOf(o.x)) + ' ' + show(o.d)) + '"><span class="rc-av">' + escapeHtml(Recipient.initials(nameOf(o.x))) + '</span><b dir="ltr">' + escapeHtml(maskName(nameOf(o.x))) + '</b><small class="ltr" dir="ltr">' + escapeHtml(show(o.d)) + '</small></button>').join('') + '</div></section>';
  }
  function renderForm() {
    if (!isAdmin()) { setTimeout(() => R.go('home', { replace: true }), 0); return ''; }
    return S.step === 'amt' && S.f.name ? renderAmt() : renderNum();
  }
  function renderNum() {
    const f = S.f, svc = svcOf(), ch = kindOf(svc), c = countryOf(f.country), bank = ch === 'BANK';
    /* 20.1.1.21 — the number has its own page; countries and banks are on a separate page (admin-transfer-pick), reached by this bar */
    const cur = '<button type="button" class="at-svc" data-nav="admin-transfer-pick" aria-label="' + escapeHtml(t('at.pickT')) + '">' + (svc ? logoHtml(svc) : '') +
      '<span class="at-svc-tx"><b>' + escapeHtml(svc && !svc.generic ? nm(svc) : t('at.number')) + '</b><small>' + flagImg(c.iso) + escapeHtml(nm(c)) + '</small></span>' +
      '<span class="at-svc-go">' + escapeHtml(t('at.pickS')) + icon('chev', 16) + '</span></button>';
    return top(t('at.title')) + '<div class="screen-body omx-page wd-form at-num">' + cur +
      (bank
        ? '<section class="omx-card wd-fields at-field"><label for="at-acc">' + escapeHtml(t('at.account')) + '</label><input id="at-acc" class="input ltr" dir="ltr" maxlength="40" autocomplete="off" spellcheck="false" value="' + escapeHtml(f.account || '') + '"><div id="at-who" class="tp-who" aria-live="polite"></div><p class="wd-err" id="at-e-acc" role="alert"></p></section>'
        : '<section class="omx-card wd-fields at-field"><label for="at-phone">' + escapeHtml(t('at.phone')) + '</label><div class="tp-ph ltr" dir="ltr"><span aria-hidden="true">+' + escapeHtml(c.dial) + '</span><input id="at-phone" class="input ltr" dir="ltr" type="tel" inputmode="tel" maxlength="18" autocomplete="off" placeholder="' + escapeHtml(t('at.phoneH')) + '" value="' + escapeHtml(f.phone || '') + '"><button type="button" class="at-clr" data-at-clr aria-label="' + escapeHtml(t('at.clear')) + '"' + (f.phone ? '' : ' hidden') + '>' + icon('close', 14) + '</button></div><div id="at-who" class="tp-who" aria-live="polite"></div><p class="wd-err" id="at-e-phone" role="alert"></p></section>') +
      '<button class="btn btn-primary btn-block" id="at-next" disabled aria-disabled="true"><span>' + escapeHtml(t('at.next')) + '</span>' + icon('arrowRight', 18) + '</button>' +
      (bank ? '' : benefHtml(c.iso)) +
      '<button type="button" class="btn btn-secondary btn-block" data-nav="transfers">' + escapeHtml(t('tf.link')) + '</button></div>';
  }
  /* separate page: countries, then the services (mobile wallets, then banks) of the chosen country; a tap goes back to the number page */
  function tilesHtml() {
    const svc = svcOf(), c = countryOf(S.f.country);
    return servicesOf(c.iso).map(x => '<button type="button" class="omx-pick xp-tile' + (svc && x.id === svc.id ? ' on' : '') + '" data-xp-s="' + escapeHtml(x.id) + '" data-xp-k="' + (x.k === 'bank' ? 'bank' : 'wallet') + '" aria-pressed="' + !!(svc && x.id === svc.id) + '">' + logoHtml(x) + '<b>' + escapeHtml(nm(x)) + '</b></button>').join('');
  }
  /* 20.1.1.64 : un pays choisi ne reconstruit plus la page (la bande garde sa position, rien ne clignote) */
  function paintPick() {
    const grid = document.querySelector('#admin-transfer-pick .xp-grid'); if (!grid) return;
    const iso = countryOf(S.f.country).iso;
    document.querySelectorAll('#admin-transfer-pick [data-xp-c]').forEach(b => { const on = b.getAttribute('data-xp-c') === iso; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    grid.innerHTML = tilesHtml();
    if (grid.animate && !matchMedia('(prefers-reduced-motion:reduce)').matches) grid.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' });
    const on = document.querySelector('#admin-transfer-pick .xp-chip.on'); if (on) { try { on.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); } catch (e) {} }
  }
  function renderPick() {
    if (!isAdmin()) { setTimeout(() => R.go('home', { replace: true }), 0); return ''; }
    const c = countryOf(S.f.country);
    const chips = countries().map(x => '<button type="button" class="omx-pick xp-chip' + (x.iso === c.iso ? ' on' : '') + '" data-xp-c="' + x.iso + '" aria-pressed="' + (x.iso === c.iso) + '">' + flagImg(x.iso) + '<b>' + escapeHtml(nm(x)) + '</b></button>').join('');
    const tiles = tilesHtml();
    return top(t('at.pickT')) + '<div class="screen-body omx-page wd-form">' +
      '<section class="omx-card omx-sec"><div class="omx-sh"><h2>' + escapeHtml(t('at.country')) + '</h2></div><div class="xp-countries" role="group" aria-label="' + escapeHtml(t('at.country')) + '">' + chips + '</div></section>' +
      '<section class="omx-card omx-sec"><div class="omx-sh"><h2>' + escapeHtml(t('at.service')) + '</h2></div><div class="xp-grid" role="group" aria-label="' + escapeHtml(t('at.service')) + '">' + tiles + '</div></section></div>';
  }
  /* step 2 — 20.1.1.36 : à l'identique de l'écran du montant d'OMPay (capture du propriétaire, 16/12/2026) : rond blanc aux deux premiers chiffres,
     numéro en gras, nom masqué, grand montant avec le symbole du rial, « Mon portefeuille » = le vrai solde OMR disponible, puis la grande barre
     indigo (glisser pour confirmer, demande du 09/12/2026, à la place du bouton « Envoyer »). Pas de « note » : le serveur n'en garde pas. */
  /* icônes des lignes (dessinées pour Amvora, grille de 24) */
  const RI = {
    pen: 'M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19zM13.5 7l3.5 3.5', user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.5 20.5c.7-4 3.5-6 7.5-6s6.800 2 7.5 6',
    phone: 'M9 2.5h6A2.5 2.5 0 0 1 17.5 5v14a2.5 2.5 0 0 1-2.5 2.5H9A2.5 2.5 0 0 1 6.5 19V5A2.5 2.5 0 0 1 9 2.5zM11 18.5h2',
    cash: 'M3 7h18v10H3zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM6 12h.01M18 12h.01', pin: 'M12 21s7-6.200 7-11.5a7 7 0 0 0-14 0C5 14.800 12 21 12 21zM12 7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
    bank: 'M3 9.5 12 4l9 5.5zM6 12.5V17M12 12.5V17M18 12.5V17M3.5 20.5h17', hash: 'M9.5 4 7.5 20M16.5 4l-2 16M4.5 9h16M3.5 15h16', cal: 'M4 6.5h16V20H4zM4 10.5h16M8 3.5V8M16 3.5V8'
  };
  const rowIc = n => '<span class="at-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="' + RI[n] + '"/></svg></span>';
  function renderAmt() {
    const f = S.f, svc = svcOf(), ch = kindOf(svc), c = countryOf(f.country), { key } = idOf();
    const show = ch === 'NUMBER' ? phoneShow(f.country, key) : key;
    const loc = ch === 'NUMBER' ? (c.iso === 'OM' ? key.slice(3) : key.slice(String(c.dial).length)) : '';
    const av = ch === 'NUMBER' && loc ? loc.slice(0, 2) : Recipient.initials(f.name);
    const acc = (Runtime.accounts || []).find(a => String(a.currency || '').toUpperCase() === 'OMR'), avail = acc ? Number(acc.availableBalance != null ? acc.availableBalance : acc.balance) || 0 : null;
    return top('') + '<div class="screen-body omx-page wd-form at-amtp at-om-amtp">' +
      /* 20.1.1.77 : carte du destinataire (numéro, nom entier, service au logo officiel) ; le crayon change le destinataire */
      '<section class="at-head at-rcp" aria-live="polite"><div class="at-rcp-t"><span class="at-om-av" aria-hidden="true">' + escapeHtml(av) + '</span>' +
        '<span class="at-rcp-n"><small>' + escapeHtml(t('at.to')) + '</small><b class="at-hnum ltr" dir="ltr">' + escapeHtml(show) + '</b></span>' +
        '<button type="button" class="at-rcp-e" data-at-back aria-label="' + escapeHtml(t('at.change')) + '">' + rowIc('pen') + '</button></div>' +
        '<div class="at-rcp-r">' + rowIc('user') + '<span class="at-hname" dir="ltr" style="--nl:' + maskName(f.name).length + '">' + escapeHtml(maskName(f.name)) + '</span></div>' +
        '<div class="at-rcp-r">' + (svc && !svc.generic ? logoHtml(svc) : rowIc('phone')) + '<span class="at-hsvc">' + escapeHtml(nm(svc)) + '</span><span class="at-rcp-c">' + flagImg(c.iso) + escapeHtml(nm(c)) + '</span></div></section>' +
      '<section class="wd-amt at-amt at-om-amt"><label for="at-amt" class="sr-only">' + escapeHtml(t('at.amount')) + '</label><div class="wd-amt-in at-big ltr" dir="ltr"><span class="rv-cur at-cur" data-cur="OMR">OMR</span><input id="at-amt" inputmode="decimal" autocomplete="off" placeholder="0.000" value="' + escapeHtml(f.amount || '') + '"></div>' +
        (avail != null ? '<span class="at-om-wal">' + icon('wallet', 16) + '<span>' + escapeHtml(t('om.myWallet')) + '</span><b class="ltr" dir="ltr">' + moneyHtml(omr(avail)) + '</b></span>' : '') +
        '<div class="tp-chips at-chips" role="group" aria-label="' + escapeHtml(t('at.amount')) + '">' + [5, 10, 20, 50, 100].map(a => '<button type="button" class="chip" data-at-amt="' + a + '">' + a + '</button>').join('') + '</div><p class="wd-err" id="at-e-amt" role="alert"></p><p class="wd-err" id="at-e-phone" role="alert"></p></section>' +
      (hasSms(ch, c.iso) ? '<section class="at-bref"><div class="at-bref-in">' + rowIc('hash') + '<span class="at-bref-f"><label for="at-tid">' + escapeHtml(t('at.bref')) + '</label><input id="at-tid" class="ltr" dir="ltr" maxlength="40" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="' + escapeHtml(t('at.brefPh')) + '" value="' + escapeHtml(f.tid || '') + '"></span></div>' +
        '<p class="wd-err" id="at-e-tid" role="alert"></p></section>' : '') +
      SlideConfirm.html('at-go', t('sc.transfer'), t('sc.run')) + '</div>';   /* 20.1.1.28 : glisser pour confirmer */
  }

  async function send(btn) {
    if (S.busy) return;
    /* the values are read from the fields at the moment of sending (the state can lag behind a re-render) */
    const fld = (id, key) => { const e = document.getElementById(id); if (e) S.f[key] = e.value; };
    fld('at-acc', 'account'); fld('at-phone', 'phone'); fld('at-amt', 'amount'); fld('at-tid', 'tid');
    const f = S.f, svc = svcOf(), ch = kindOf(svc), bank = ch === 'BANK', c = countryOf(f.country);
    const acc = accOf(f.account), p = fullPhone(c.iso, f.phone);
    { const c0 = savedOf(ch, c.iso, bank ? (accOk(acc) ? acc : '') : p); f.name = c0 ? nameOf(c0) : ''; }          /* the name is ALWAYS the saved one: no saved name, no transfer */
    const name = String(f.name || '').trim(), raw = String(f.amount || '').trim().replace(',', '.'), amt = Number(raw);
    const eAcc = bank ? (!accOk(acc) ? t('at.e.invalid_account') : (name.length < 2 ? t('rc.need') : '')) : '';
    const ePh = !bank ? (!p ? t('at.e.invalid_phone') : (name.length < 2 ? t('rc.need') : '')) : '';
    const eAmt = !(amt > 0) || !/^\d+(\.\d{0,3})?$/.test(raw) ? t('at.e.invalid_amount') : '';
    const tid = hasSms(ch, c.iso) ? refOf(f.tid) : '', eRef = tid && !refOk(tid) ? t(BankRef.own(tid) ? 'br.own' : 'at.e.invalid_tid') : '';
    [['at-e-acc', eAcc], ['at-e-phone', ePh], ['at-e-amt', eAmt], ['at-e-tid', eRef]].forEach(([id, m]) => { const el = document.getElementById(id); if (el) el.textContent = m; });
    if (eAcc || ePh || eAmt || eRef || !svc) { SlideConfirm.reset(btn); return; }
    if (navigator.onLine === false) { SlideConfirm.reset(btn); toast(t('px.offlineSend'), 'error'); return; }
    if (!S.idem) S.idem = uuid();                       /* the same transfer is never counted twice, even if the answer is lost */
    S.busy = true; const anim = SlideConfirm.start(btn);       /* 3 s d'animation légère pendant l'envoi */
    const bankName = svc.generic ? '' : nm(svc);
    const review = { ch, country: c.iso, countryName: nm(c), svc: bankName, phone: p, account: acc, name, amount: Math.round(amt * 1000) / 1000, tid };
    let res;
    try {
      res = await sb.rpc('admin_transfer_send', { p_channel: ch, p_bank: bankName || null, p_account: bank ? acc : null, p_phone: bank ? null : p,
        p_recipient: name, p_amount: review.amount, p_tid: tid || null, p_idempotency_key: S.idem, p_country: c.iso, p_service: svc.generic ? null : svc.id });
    } catch (e) { res = { error: e }; }
    await anim; S.busy = false;
    if (res.error || !res.data || res.data.ok === false) {
      const e = res.error;
      if (e && isNetErr(e)) { SlideConfirm.reset(btn); toast(t('at.e.uncertain'), 'error'); return; }
      const m = String((e && (e.message || e.code)) || (res.data && res.data.error) || ''), k = (m.match(/[a-z]+(?:_[a-z]+)+(?::[a-z_]+)?/) || [])[0];
      S.idem = '';
      S.done = { review, error: errText(k) };
      try { UIKit.haptic('error'); } catch (x) {}
    } else {
      const d = res.data; S.idem = '';
      S.done = { review, id: d.transaction_id, reference: d.reference, at: Date.now() };
      try { UIKit.haptic('success'); } catch (x) {}
      /* 20.1.1.36 — bannière façon iOS : montant + numéro, seulement après la réponse confirmée du serveur */
      try { if (typeof OMBanner !== 'undefined') OMBanner.show({ title: t('om.sentT'), body: omr(review.amount) + ' · ' + (bank ? (acc || '') : '+' + p) + (name ? ' · ' + maskName(name) : '') }); } catch (x) {}
      S.f = { country: f.country, svc: S.f.svc }; S.step = 'num';
      Promise.resolve().then(() => AuthEngine.hydrateRuntime()).then(() => { const p = ReceiptView.pdfOf(d.transaction_id); if (p) ReceiptPdf.soon(p); }).catch(() => {});      /* the receipt shows at once; the lists refresh behind it, and the PDF is ready before the « Partager » button is touched */
    }
    R.go('admin-transfer-done', { reset: true });
  }

  /* 20.1.1.35 — écran final sur le modèle du reçu OMPay (capture du propriétaire, 15/12/2026) : partage en haut, coche (20.1.1.36 : sans rond vert ni animation),
     « Envoyé à » (numéro + nom masqué), carte des détails en lignes, marque, gros bouton « Terminé ». Uniquement des valeurs réelles :
     pas de ligne « frais » ni « TVA » (ce transfert n'en a pas côté serveur) ; pas de bouton « enregistrer le bénéficiaire »
     (rien ne part sans bénéficiaire déjà enregistré) : à la place, la mention vraie « Dans vos bénéficiaires ». */
  function renderDone() {
    const d = S.done; if (!d) { setTimeout(() => R.go('home', { replace: true }), 0); return ''; }
    const r = d.review || {}, ok = !d.error, bank = r.ch === 'BANK', bref = r.tid || BankRef.tidOf(d.id);
    const to = bank ? (r.account || '') : phoneShow(r.country, r.phone);
    const row = (ic, k, v, cls) => '<div><dt>' + rowIc(ic) + '<span>' + escapeHtml(k) + '</span></dt><dd' + (cls ? ' class="' + cls + '"' : '') + '>' + escapeHtml(v) + '</dd></div>';
    let when = ''; try { when = new Date(d.at || Date.now()).toLocaleString(lang() === 'ar' ? 'ar-OM' : lang() === 'fr' ? 'fr-FR' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Muscat' }); } catch (e) {}
    return '<div class="screen-body at-done at-om' + (ok ? ' ok' : ' ko') + '">' +
      '<div class="at-om-bar">' + (ok ? '<button type="button" class="at-om-share" data-at="share" aria-label="' + escapeHtml(t('at.share')) + '">' + icon('share', 24) + '</button>' : '') + '</div>' +
      '<div class="at-om-mark" aria-hidden="true">' + icon(ok ? 'check' : 'close', 30) + '</div>' +      /* 20.1.1.36 : plus de rond vert ni d'animation (demande du propriétaire) */
      '<h2 class="at-st" aria-live="polite">' + escapeHtml(ok ? t('at.ok') : t('at.ko')) + '</h2>' +
      '<div class="at-om-amt ltr">' + moneyHtml(escapeHtml(omr(r.amount))) + '</div>' +
      (ok ? '<p class="at-om-lbl">' + escapeHtml(t('at.sentTo')) + '</p>' +
        '<section class="at-om-card at-om-to"><span class="at-om-av" aria-hidden="true">' + escapeHtml(Recipient.initials(r.name)) + '</span><div class="at-om-who"><b class="ltr" dir="ltr">' + escapeHtml(to) + '</b><span class="at-om-name" dir="ltr" style="--nl:' + maskName(r.name).length + '">' + escapeHtml(maskName(r.name)) + '</span></div>' +
          '<span class="at-om-saved">' + icon('check', 16) + '<span>' + escapeHtml(t('at.saved')) + '</span></span></section>' +
        '<section class="at-om-card at-om-rows' + (bref ? ' has-ref' : '') + '"><dl>' + row('cash', t('at.amtSent'), omr(r.amount), 'ltr') + row('pin', t('at.country'), r.countryName || '') + (r.svc ? row('bank', t('at.service'), r.svc) : '') +
          (d.reference ? row('hash', t('wd.ref'), d.reference, 'ltr') : '') + (bref ? row('bank', t('at.bref'), bref, 'ltr at-om-ref" style="--rl:' + bref.length) : '') + (when ? row('cal', t('at.when'), when) : '') + '</dl></section>' +
          BankRef.html({ id: d.id, tid: r.tid, sms: hasSms(r.ch, r.country), at: 'done' })          /* 20.1.1.106 : la référence peut être donnée ici ; ensuite l'état réel des SMS */
        : '<p class="wd-msg at-om-err">' + escapeHtml(d.error) + '</p>') +
      '<div class="at-om-brand">' + amvLogo(30) + '<b>AMVORA</b></div>' +
      '<button type="button" class="btn btn-primary btn-block at-om-done" data-at="home">' + escapeHtml(t('at.done')) + '</button>' +
      '<div class="at-om-links">' + (ok && d.id ? '<button type="button" data-at="receipt">' + escapeHtml(t('at.receipt')) + '</button>' : '') +
        '<button type="button" data-at="again">' + escapeHtml(t('at.again')) + '</button><button type="button" data-nav="transfers">' + escapeHtml(t('tf.link')) + '</button></div></div>';
  }
  async function shareDone() {
    const d = S.done; if (!d || d.error) return; const r = d.review || {}, pdf = d.id ? ReceiptView.pdfOf(d.id) : null;
    if (pdf) { try { if (await ReceiptPdf.give(pdf, true) === 'saved') toast(t('rc.pdfSaved'), 'success'); return; } catch (e) { /* le résumé en texte, comme avant */ } }      /* 20.1.1.103 : le reçu PDF, quand la référence de la banque est enregistrée */
    const to = r.ch === 'BANK' ? (r.account || '') : phoneShow(r.country, r.phone);
    const txt = [t('at.ok'), omr(r.amount), maskName(r.name), to, d.reference ? t('wd.ref') + ' ' + d.reference : ''].filter(Boolean).join(' · ');
    try { if (navigator.share) { await navigator.share({ title: 'Amvora', text: txt }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(txt); toast(t('at.copied'), 'success'); } catch (e) { toast(txt, 'info'); }
  }

  function next() {
    const f = S.f, { ch, key } = idOf(), c0 = savedOf(ch, f.country, key);
    const fld = document.getElementById(ch === 'BANK' ? 'at-e-acc' : 'at-e-phone');
    if (!key) { if (fld) fld.textContent = t(ch === 'BANK' ? 'at.e.invalid_account' : 'at.e.invalid_phone'); return; }
    if (!c0 || !nameOf(c0)) { if (fld) fld.textContent = t('rc.need'); return; }
    f.name = nameOf(c0); S.step = 'amt'; S.idem = '';
    if (f.tidFor !== key) { f.tid = ''; f.tidFor = key; }          /* une référence appartient à UN paiement : jamais gardée pour un autre destinataire */
    R.go('admin-transfer', { force: true });
  }
  function chipsOn() {
    const v = Number(String(S.f.amount || '').replace(',', '.'));
    document.querySelectorAll('#admin-transfer [data-at-amt]').forEach(b => { const on = Number(b.getAttribute('data-at-amt')) === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  }
  function bind(info) {
    if (info && info.id === 'admin-transfer-pick') {          /* 28 pays : la bande défile, le pays choisi doit s'y trouver à l'ouverture et après chaque choix */
      const on = document.querySelector('#admin-transfer-pick .xp-chip.on'); if (on) { try { on.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch (e) {} }
      return;
    }
    if (!info || info.id !== 'admin-transfer') return;
    const ids = { 'at-acc': 'account', 'at-amt': 'amount' };
    Object.keys(ids).forEach(k => { const i = document.getElementById(k); if (i) i.oninput = () => { S.f[ids[k]] = i.value; }; });
    const ph = document.getElementById('at-phone');
    if (ph) {
      ph.oninput = () => { if (S.f.country === 'OM') Recipient.groupInput(ph); S.f.phone = ph.value; paintWho(); };
      ph.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); next(); } };
    }
    const ac = document.getElementById('at-acc'); if (ac) ac.oninput = () => { S.f.account = ac.value; paintWho(); };
    if (S.step !== 'amt') paintWho();
    const rf = document.getElementById('at-tid');
    if (rf) {
      rf.oninput = () => { const v = refOf(rf.value); if (v !== rf.value) rf.value = v; S.f.tid = v; const e = document.getElementById('at-e-tid'); if (e) e.textContent = ''; };
      rf.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); rf.blur(); } };
    }
    const go = document.getElementById('at-go'); if (go) SlideConfirm.bind(go, send);
    const nx = document.getElementById('at-next'); if (nx) nx.onclick = () => next();
    const am = document.getElementById('at-amt');
    if (am) {
      const fit = () => { if (am.closest('.at-om-amtp')) am.style.width = Math.max(4.2, String(am.value || am.placeholder || '').length + .6) + 'ch'; };   /* 20.1.1.36 : le montant reste centré avec le symbole */
      am.oninput = () => { Recipient.amountInput(am); S.f.amount = am.value; chipsOn(); fit(); const e = document.getElementById('at-e-amt'); if (e) e.textContent = ''; };
      fit();
      am.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (go) send(go); } };
      chipsOn();
      if (S.step === 'amt' && !am.value) { try { am.focus({ preventScroll: true }); } catch (e) {} }
    }
  }
  /* the header « back » of step 2 goes back to step 1 (same page), not to the home screen */
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('#admin-transfer [data-action="back"]');
    if (!b || S.step !== 'amt') return;
    e.preventDefault(); e.stopImmediatePropagation(); S.step = 'num'; R.go('admin-transfer', { force: true });
  }, true);
  /* the taps of the screens go through the document: the screens are replaced on each step */
  document.addEventListener('click', e => {
    const q = sel => e.target.closest && e.target.closest(sel);
    const cn = q('#admin-transfer-pick [data-xp-c]');
    if (cn) { if (S.f.country !== cn.getAttribute('data-xp-c')) { S.f.country = cn.getAttribute('data-xp-c'); S.f.svc = ''; S.f.phone = ''; S.f.account = ''; S.f.name = ''; paintPick(); } return; }
    const sv = q('#admin-transfer-pick [data-xp-s]');
    if (sv) { if (S.f.svc !== sv.getAttribute('data-xp-s')) { S.f.svc = sv.getAttribute('data-xp-s'); S.f.account = ''; } S.step = 'num'; R.go('admin-transfer', { replace: true }); return; }
    const bn = q('#admin-transfer [data-at-ben]');
    if (bn) { S.f.phone = bn.getAttribute('data-at-ben'); const i = document.getElementById('at-phone'); if (i) i.value = S.f.phone; paintWho(); return; }
    if (q('#admin-transfer [data-at-back]')) { S.step = 'num'; R.go('admin-transfer', { force: true }); return; }
    const am = q('#admin-transfer [data-at-amt]');
    if (am) { S.f.amount = am.getAttribute('data-at-amt'); const i = document.getElementById('at-amt'); if (i) { i.value = S.f.amount; if (i.closest('.at-om-amtp')) i.style.width = Math.max(4.2, i.value.length + .6) + 'ch'; } const e = document.getElementById('at-e-amt'); if (e) e.textContent = ''; chipsOn(); try { UIKit.haptic('tap'); } catch (x) {} return; }
    const cl = q('#admin-transfer [data-at-clr]');
    if (cl) { S.f.phone = ''; const i = document.getElementById('at-phone'); if (i) { i.value = ''; try { i.focus(); } catch (x) {} } paintWho(); return; }
    const b = q('#admin-transfer-done [data-at]'); if (!b) return;
    if (b.getAttribute('data-at') === 'share') { shareDone(); return; }
    if (b.getAttribute('data-at') === 'receipt') { if (S.done && S.done.id && typeof openTxReceipt === 'function') openTxReceipt(S.done.id); return; }
    if (b.getAttribute('data-at') === 'again') { S.step = 'num'; R.go('admin-transfer', { replace: true }); }
    else if (b.getAttribute('data-at') === 'home') R.go('home', { reset: true });
  });

  /* 19.3.7 — the transfers have their OWN page (credit and money transfers, newest first), apart from the crypto operations of the « Actifs » tab */
  function renderTransfers() {
    if (!isAdmin()) { setTimeout(() => R.go('home', { replace: true }), 0); return ''; }
    const list = (Runtime.transactions || []).filter(x => !isCryptoTx(x));
    return top(t('tf.title')) + '<div class="screen-body omx-page lt-recent" id="tf-list">' +
      '<button type="button" class="btn btn-secondary btn-block" data-nav="admin-bills">' + escapeHtml(t('bl.short')) + '</button>' +
      (list.length ? txGroupedHtml(list, !!Runtime.hideBalance) : '<div class="rv-list">' + emptyState('history', t('tf.empty'), t('tf.emptyD')) + '</div>') + '</div>';
  }
  R.register({ 'admin-transfer': renderForm, 'admin-transfer-pick': renderPick, 'admin-transfer-done': renderDone, transfers: renderTransfers });
  R.on(info => { try { bind(info); } catch (e) { console.error('[admin-transfer]', e); } });
  return { phoneOf, state: S, countries, servicesOf, logoHtml };
})();
