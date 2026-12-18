'use strict';

/* ============================================================
   Amvora 15.0 — TRANSFERT DE CRÉDIT (Omantel · Ooredoo · Vodafone) — RÉSERVÉ À L'ADMINISTRATEUR
   Circuit voulu par le propriétaire : l'administrateur choisit le service « Crédit », saisit l'opérateur, le numéro et le montant, et appuie
   sur Envoyer : l'opération est CONFIRMÉE tout de suite (admin_topup_send), et le SMS part aussitôt (fonction credit-topup) avec le message :
   « تمت عملية تحويل مبلغ 1.000 ريال بنجاح إلى الرقم 96892888435. (TID: ...) ». Rien d'autre n'est obligatoire (ni code, ni deuxième validation).
   Le TID est celui de l'opérateur si l'administrateur le saisit ; sinon l'opération reçoit son propre numéro Amvora.
   ============================================================ */
Object.assign(TR.en, { 'tp.savedAs':'Saved as', 'tp.nameL':'Name of the recipient', 'tp.save':'Save this number', 'tp.nameShort':'Enter the name (2 characters at least).', 'tp.saved':'Number saved.' });
Object.assign(TR.fr, { 'tp.savedAs':'Enregistré sous', 'tp.nameL':'Nom du destinataire', 'tp.save':'Enregistrer ce numéro', 'tp.nameShort':'Saisissez le nom (2 caractères minimum).', 'tp.saved':'Numéro enregistré.' });
Object.assign(TR.ar, { 'tp.savedAs':'مسجّل باسم', 'tp.nameL':'اسم المستلم', 'tp.save':'حفظ هذا الرقم', 'tp.nameShort':'أدخل الاسم (حرفان على الأقل).', 'tp.saved':'تم حفظ الرقم.' });
Object.assign(TR.en, {
  'tp.short':'Credit','tp.title':'Credit transfer','tp.lead':'Send mobile credit to an Omani number (Omantel, Ooredoo, Vodafone).',
  'tp.op':'Operator','tp.phone':'Phone number','tp.phonePh':'e.g. 9288 8435','tp.amount':'Amount (OMR)','tp.tid':'Operator TID (optional)','tp.tidHint':'Leave empty: the operation gets its own Amvora number.',
  'tp.go':'Send','tp.rule':'Confirmed right away. A confirmation SMS is sent to your phone number and to the credited number.',
  'tp.to':'To','tp.opL':'Operator',
  'tp.s.CONFIRMED':'Transfer confirmed','tp.s.FAILED':'Not sent','tp.again':'New transfer','tp.done':'Back to Home',
  'tp.msg':'Transfer of {a} OMR to {p} completed. (TID: {tid}).','tp.smsNote':'A confirmation SMS is sent to your phone number and to the credited number.',
  'tp.e.invalid_phone':'Enter a valid Omani mobile number (8 digits starting with 7 or 9).','tp.e.invalid_amount':'The amount is not valid.','tp.e.invalid_operator':'Choose an operator.',
  'tp.e.limit_per_transaction':'The amount is above the limit for one transfer.','tp.e.invalid_tid':'The TID is not valid (4 to 32 letters, digits, . _ -).','tp.e.tid_in_use':'This TID is already used by another transfer.',
  'tp.e.forbidden':'This service is reserved for the administrator.','tp.e.unauthenticated':'Sign in again.',
  'tp.e.unknown':'The transfer could not be recorded.','tp.e.uncertain':'No answer from the server. Check Activity before trying again: the same transfer is never counted twice.'
});
Object.assign(TR.fr, {
  'tp.short':'Crédit','tp.title':'Transfert de crédit','tp.lead':'Envoyez du crédit mobile à un numéro omanais (Omantel, Ooredoo, Vodafone).',
  'tp.op':'Opérateur','tp.phone':'Numéro de téléphone','tp.phonePh':'ex. 9288 8435','tp.amount':'Montant (OMR)','tp.tid':'TID de l’opérateur (facultatif)','tp.tidHint':'Laissé vide : l’opération reçoit son propre numéro Amvora.',
  'tp.go':'Envoyer','tp.rule':'Confirmé tout de suite. Un SMS de confirmation est envoyé à votre numéro et au numéro crédité.',
  'tp.to':'Vers','tp.opL':'Opérateur',
  'tp.s.CONFIRMED':'Transfert confirmé','tp.s.FAILED':'Non envoyé','tp.again':'Nouveau transfert','tp.done':'Retour à l’accueil',
  'tp.msg':'Transfert de {a} OMR vers le {p} effectué. (TID : {tid}).','tp.smsNote':'Un SMS de confirmation est envoyé à votre numéro et au numéro crédité.',
  'tp.e.invalid_phone':'Saisissez un numéro mobile omanais valide (8 chiffres commençant par 7 ou 9).','tp.e.invalid_amount':'Le montant n’est pas valide.','tp.e.invalid_operator':'Choisissez un opérateur.',
  'tp.e.limit_per_transaction':'Le montant dépasse la limite d’un transfert.','tp.e.invalid_tid':'Le TID n’est pas valide (4 à 32 lettres, chiffres, . _ -).','tp.e.tid_in_use':'Ce TID est déjà utilisé par un autre transfert.',
  'tp.e.forbidden':'Ce service est réservé à l’administrateur.','tp.e.unauthenticated':'Reconnectez-vous.',
  'tp.e.unknown':'Le transfert n’a pas pu être enregistré.','tp.e.uncertain':'Aucune réponse du serveur. Vérifiez l’Activité avant de réessayer : le même transfert n’est jamais compté deux fois.'
});
Object.assign(TR.ar, {
  'tp.short':'رصيد','tp.title':'تحويل رصيد','tp.lead':'أرسل رصيداً لهاتف عُماني (عُمانتل، أوريدو، فودافون).',
  'tp.op':'المشغّل','tp.phone':'رقم الهاتف','tp.phonePh':'مثال 9288 8435','tp.amount':'المبلغ (ريال عُماني)','tp.tid':'رقم العملية لدى المشغّل (اختياري)','tp.tidHint':'إن تُرك فارغاً: تحصل العملية على رقمها الخاص من Amvora.',
  'tp.go':'إرسال','tp.rule':'يتم التأكيد فوراً. تُرسل رسالة SMS للتأكيد إلى رقم هاتفك وإلى الرقم المستفيد.',
  'tp.to':'إلى','tp.opL':'المشغّل',
  'tp.s.CONFIRMED':'تم تأكيد التحويل','tp.s.FAILED':'لم يُرسل','tp.again':'تحويل جديد','tp.done':'العودة إلى الرئيسية',
  'tp.msg':'تمت عملية تحويل مبلغ {a} ريال بنجاح إلى الرقم {p}. (TID: {tid}).','tp.smsNote':'تُرسل رسالة SMS للتأكيد إلى رقم هاتفك وإلى الرقم المستفيد.',
  'tp.e.invalid_phone':'أدخل رقم هاتف عُماني صحيحاً (8 أرقام تبدأ بـ 7 أو 9).','tp.e.invalid_amount':'المبلغ غير صحيح.','tp.e.invalid_operator':'اختر مشغّلاً.',
  'tp.e.limit_per_transaction':'المبلغ أعلى من حد التحويل الواحد.','tp.e.invalid_tid':'رقم العملية غير صحيح (من 4 إلى 32 حرفاً أو رقماً أو . _ -).','tp.e.tid_in_use':'رقم العملية هذا مستخدم في تحويل آخر.',
  'tp.e.forbidden':'هذه الخدمة مخصصة للمسؤول.','tp.e.unauthenticated':'سجّل الدخول من جديد.',
  'tp.e.unknown':'تعذّر تسجيل التحويل.','tp.e.uncertain':'لا يوجد رد من الخادم. تحقق من النشاط قبل إعادة المحاولة: لن يُحتسب التحويل نفسه مرتين أبداً.'
});
Object.assign(TR.en, { 'op.CREDIT_TOPUP':'Credit transfer' });
Object.assign(TR.fr, { 'op.CREDIT_TOPUP':'Transfert de crédit' });
Object.assign(TR.ar, { 'op.CREDIT_TOPUP':'تحويل رصيد' });

Object.assign(TR.en, { 'tp.recent':'Recent contacts', 'tp.numL':'Number to credit', 'tp.amtL':'Amount', 'tp.sent':'Credit sent', 'tp.line':'Credited number', 'tp.recip':'Recipient', 'tp.now':'Immediate sending. No confirmation step: the TID is kept and the SMS leave automatically.' });
Object.assign(TR.fr, { 'tp.recent':'Contacts récents', 'tp.numL':'Numéro à créditer', 'tp.amtL':'Montant', 'tp.sent':'Crédit envoyé', 'tp.line':'Numéro crédité', 'tp.recip':'Destinataire', 'tp.now':'Envoi immédiat. Pas de confirmation : le TID est enregistré et les SMS partent automatiquement.' });
Object.assign(TR.ar, { 'tp.recent':'جهات الاتصال الأخيرة', 'tp.numL':'الرقم المراد شحنه', 'tp.amtL':'المبلغ', 'tp.sent':'تم إرسال الرصيد', 'tp.line':'الرقم المستفيد', 'tp.recip':'المستلم', 'tp.now':'إرسال فوري. بدون خطوة تأكيد: يُحفظ رقم العملية وتُرسل الرسائل تلقائيًا.' });
const OMXTopup = (() => {
  const OPS = [['OOREDOO', 'Ooredoo'], ['OMANTEL', 'Omantel'], ['VODAFONE', 'Vodafone']];
  /* 20.1.1.37 : logos OFFICIELS des opérateurs (les mêmes fichiers que les Factures, assets/logos/om-*, SVG puis PNG), sur plaque blanche */
  const opLogo = id => { const f = 'om-' + id.toLowerCase(); return '<span class="tp-lg" aria-hidden="true"><img src="assets/logos/' + f + '.svg" alt="" decoding="async" onerror="this.onerror=null;this.src=\'assets/logos/' + f + '.png\'"></span>'; };
  const AMOUNTS = [1, 2, 5, 10, 20];
  const S = { f: { op: 'OOREDOO' }, done: null, busy: false, idem: '', shown: '', fx: 0 };
  const top = title => refTop(title);
  const isAdmin = () => { try { return !!(Runtime && Runtime.ctx && Runtime.ctx.role === 'admin'); } catch(e){ return false; } };
  const isNetErr = e => { const m = String(e && e.message || e || ''); return /Failed to fetch|NetworkError|network|timeout|aborted|Load failed/i.test(m) && !/[a-z]+_[a-z_]+/.test(m); };
  const errText = c => { const k = String(c || ''); return t(TR.en['tp.e.' + k] ? 'tp.e.' + k : 'tp.e.unknown'); };
  const omr = v => CurrencyEngine.format(Number(v), 'OMR');
  /* same normalisation as the server: 8 digits starting with 7 or 9, typed with or without 968 / +968 / 00968 */
  function phoneOf(raw){
    let d = String(raw || '').replace(/[^0-9]/g, '');
    if (/^00968[79][0-9]{7}$/.test(d)) d = d.slice(2);
    if (/^[79][0-9]{7}$/.test(d)) d = '968' + d;
    return /^968[79][0-9]{7}$/.test(d) ? d : '';
  }
  const phoneShow = p => p ? '+' + p.slice(0, 3) + ' ' + p.slice(3, 7) + ' ' + p.slice(7) : '';

  const PEN = '';
  /* contacts récents = numéros réellement crédités (opérations CREDIT_TOPUP), nom pris dans les bénéficiaires (masqué à l'affichage) */
  function recents(){
    const seen = {}, out = [];
    (Runtime.transactions || []).forEach(x => {
      if (!x || (x.kind !== 'CREDIT_TOPUP' && x.type !== 'CREDIT_TOPUP')) return;
      const p = phoneOf(x.topupPhone || (x.topup && x.topup.phone) || ''); if (!p || seen[p]) return; seen[p] = 1;
      const c = ContactsEngine.byExactNumber(p), nm = c ? String(c.name || c.fullName || '').trim() : '';
      out.push({ p, nm, op: String((x.topup && x.topup.operator) || '').toUpperCase() });
    });
    return out.slice(0, 8);
  }
  const ini = n => { const w = String(n || '').replace(/#/g, '').trim().split(/\s+/).filter(Boolean); return ((w[0] || '')[0] || '') + ((w[1] || w[0] || '')[w[1] ? 0 : 1] || ''); };
  function renderForm(){
    if (!isAdmin()){ setTimeout(() => R.go('home', { replace: true }), 0); return ''; }
    const f = S.f, rc = recents(), cur = phoneOf(f.phone);
    /* 20.1.1.44 : maquette du propriétaire (fr/ar-07-credit-saisie) — contacts récents, opérateurs, numéro à créditer, gros montant + puces */
    return top(t('tp.title')) + '<div class="screen-body omx-page bl-page tp-om tp-mq">' +
      (rc.length ? '<section class="bl-card tp-rc-c"><h2 class="bl-lbl">' + escapeHtml(t('tp.recent')) + '</h2><div class="tp-rc" role="list">' + rc.map((c, i) =>
        '<button type="button" role="listitem" class="tp-rcb' + (c.p === cur ? ' on' : '') + '" data-tp-rc="' + c.p + '" data-op="' + escapeHtml(c.op) + '"><span class="tp-av g' + (i % 5) + '">' + (c.nm ? escapeHtml(ini(c.nm).toUpperCase()) : icon('user', 22)) + (c.op ? opLogo(c.op) : '') + '</span><b>' + escapeHtml(c.nm ? maskName(c.nm) : c.p.slice(-4)) + '</b></button>').join('') + '</div></section>' : '') +
      '<section class="bl-card"><h2 class="bl-lbl">' + escapeHtml(t('tp.op')) + '</h2><div class="tp-ops3" role="group" aria-label="' + escapeHtml(t('tp.op')) + '">' +
        OPS.map(o => '<button type="button" class="bl-op tp-op' + (o[0] === f.op ? ' on' : '') + '" data-tp-op="' + o[0] + '" aria-pressed="' + (o[0] === f.op) + '">' + opLogo(o[0]) + '<b>' + o[1] + '</b><i class="bl-chk tp-tick" aria-hidden="true">' + icon('check', 14) + '</i></button>').join('') + '</div>' +
        '<label class="tp-l2" for="tp-phone">' + escapeHtml(t('tp.numL')) + '</label><div class="bl-in ltr" dir="ltr"><span class="bl-cc" aria-hidden="true">+968</span><input id="tp-phone" class="ltr" dir="ltr" type="tel" inputmode="tel" autocomplete="off" placeholder="9XXX XXXX" value="' + escapeHtml(f.phone || '') + '"><button type="button" class="bl-x" data-tp-clr aria-label="' + escapeHtml(t('bl.clear')) + '"' + (f.phone ? '' : ' hidden') + '>' + icon('close', 18) + '</button></div>' +
        '<div id="tp-who" class="tp-who" aria-live="polite"></div><p class="wd-err" id="tp-e-phone" role="alert"></p></section>' +
      '<section class="bl-card tp-amtc"><div class="tp-amth"><label for="tp-amt">' + escapeHtml(t('tp.amtL')) + '</label><span>OMR</span></div><div class="tp-amtin ltr" dir="ltr"><input id="tp-amt" inputmode="decimal" autocomplete="off" placeholder="0" value="' + escapeHtml(f.amount || '') + '"></div>' +
        '<div class="tp-chips5" role="group" aria-label="' + escapeHtml(t('tp.amount')) + '">' + AMOUNTS.map(a => '<button type="button" class="tp-chip' + (String(f.amount || '') === String(a) ? ' on' : '') + '" data-tp-amt="' + a + '" aria-pressed="' + (String(f.amount || '') === String(a)) + '"><b class="ltr" dir="ltr">' + a + '</b></button>').join('') + '</div><p class="wd-err" id="tp-e-amt" role="alert"></p></section>' +
      '<section class="bl-card bl-fld"><label for="tp-tid">' + escapeHtml(t('tp.tid')) + '</label><div class="bl-in ltr" dir="ltr"><input id="tp-tid" class="ltr" dir="ltr" maxlength="32" autocomplete="off" spellcheck="false" value="' + escapeHtml(f.tid || '') + '"></div><p class="bl-hint">' + escapeHtml(t('tp.tidHint')) + '</p><p class="wd-err" id="tp-e-tid" role="alert"></p></section>' +
      '<div class="bl-card bl-info tp-now" role="note">' + icon('sparkle', 22) + '<p>' + escapeHtml(t('tp.now')) + '</p></div>' +
      SlideConfirm.html('tp-go', t('sc.send'), t('sc.run')) + '</div>';   /* 20.1.1.28 : glisser pour confirmer */
  }
  async function send(btn){
    if (S.busy) return;
    const f = S.f, p = phoneOf(f.phone), raw = String(f.amount || '').trim().replace(',', '.'), amt = Number(raw), tid = String(f.tid || '').trim();
    const known = p ? !!(ContactsEngine.byExactNumber(p) && String(ContactsEngine.byExactNumber(p).name || ContactsEngine.byExactNumber(p).fullName || '').trim()) : false;
    const eP = !p ? t('tp.e.invalid_phone') : (known ? '' : t('rc.need')), eA = !(amt > 0) || !/^\d+(\.\d{0,3})?$/.test(raw) ? t('tp.e.invalid_amount') : '', eT = tid && !/^[0-9A-Za-z._-]{4,32}$/.test(tid) ? t('tp.e.invalid_tid') : '';
    [['tp-e-phone', eP], ['tp-e-amt', eA], ['tp-e-tid', eT]].forEach(([id, m]) => { const el = document.getElementById(id); if (el) el.textContent = m; });
    if (eP || eA || eT) { SlideConfirm.reset(btn); return; }
    if (navigator.onLine === false){ SlideConfirm.reset(btn); toast(t('px.offlineSend'), 'error'); return; }
    if (!S.idem) S.idem = uuid();                       /* the same sending is never counted twice, even if the answer is lost and the button pressed again */
    S.busy = true; const anim = SlideConfirm.start(btn);
    const review = { op: f.op, opName: (OPS.find(o => o[0] === f.op) || [])[1] || f.op, phone: p, amount: Math.round(amt * 1000) / 1000 };
    let res;
    try { res = await sb.rpc('admin_topup_send', { p_operator: f.op, p_phone: p, p_amount: review.amount, p_tid: tid || null, p_idempotency_key: S.idem }); }
    catch(e){ res = { error: e }; }
    await anim; S.busy = false;
    if (res.error || !res.data || res.data.ok === false){
      const e = res.error;
      if (e && isNetErr(e)){ SlideConfirm.reset(btn); toast(t('tp.e.uncertain'), 'error'); return; }          /* answer lost: the same key is kept, a second press cannot send twice */
      const m = String((e && (e.message || e.code)) || (res.data && res.data.error) || ''), k = (m.match(/[a-z]+(?:_[a-z]+)+/) || [])[0];
      S.idem = '';
      S.done = { review, error: errText(k) };
      try { UIKit.haptic('error'); } catch (x) {}
    } else {
      const d = res.data; S.idem = '';
      S.done = { review, id: d.transaction_id, reference: d.reference, tid: d.tid };
      try { UIKit.haptic('success'); } catch (x) {}
      S.f = { op: f.op };
      Promise.resolve().then(() => AuthEngine.hydrateRuntime()).catch(() => {});      /* the result shows at once; the lists refresh behind it */
    }
    R.go('topup-done', { reset: true });
  }
  /* le texte exact des deux SMS, construit comme credit-topup/lib.ts (buildSmsText / buildRecipientSmsText) */
  const smsAdmin = (a, p, tid) => 'تمت عملية تحويل مبلغ ' + Number(a).toFixed(3) + ' ريال بنجاح إلى الرقم ' + p + '. (TID: ' + tid + ').';
  const smsLine = (a, from, tid) => 'تم استقبال مبلغ ' + Number(a).toFixed(3) + ' ريال بنجاح' + (from ? ' من الرقم ' + from : '') + ' (TID: ' + tid + ').';
  const myPhone = () => { try { return phoneOf(Runtime.profile && Runtime.profile.phone || ''); } catch (e) { return ''; } };
  function renderDone(){
    const d = S.done; if (!d){ setTimeout(() => R.go('home', { replace: true }), 0); return ''; }
    const r = d.review || {}, ok = !d.error;
    if (!ok){
      const g = '<circle class="a-face ko" cx="40" cy="40" r="30"/><path class="a-x" pathLength="1" d="M29 29l22 22M51 29L29 51"/>';
      return top(t('tp.title')) + '<div class="screen-body omx-page wd-track"><section class="omx-card wd-hero s-failed" aria-live="polite"><div class="wd-anim k-fail" aria-hidden="true"><svg viewBox="0 0 80 80" width="96" height="96">' + g + '</svg></div><div class="wd-hamt ltr">' + escapeHtml(omr(r.amount)) + '</div><b>' + escapeHtml(t('tp.s.FAILED')) + '</b><p class="wd-msg">' + escapeHtml(d.error) + '</p></section>' +
        '<div class="omx-btns"><button class="btn btn-secondary" data-tp="again">' + escapeHtml(t('tp.again')) + '</button><button class="btn btn-primary" data-tp="home">' + escapeHtml(t('tp.done')) + '</button></div></div>';
    }
    const saved = r.phone ? ContactsEngine.byExactNumber(r.phone) : null, savedName = saved ? String(saved.name || saved.fullName || '').trim() : '';
    const mine = myPhone();
    /* 20.1.1.44 : maquette fr/ar-08-credit-envoye-sms — succès, TID réel, SMS réels (sms_log) */
    return AmvOk.html({ key: 'topup', attr: 'data-tp', act: 'home', title: t('tp.sent'), amount: r.amount,
      who: escapeHtml(r.opName || '') + ' · <span class="ltr" dir="ltr">' + escapeHtml(phoneShow(r.phone)) + '</span>' + (savedName ? '<br><span class="tp-dn">' + escapeHtml(t('tp.recip')) + ' <b class="ltr tp-sn" id="tp-done-name">' + escapeHtml(maskName(savedName)) + '</b></span>' : ''),
      idLabel: 'TID', idValue: d.tid || '', line: t('tp.line'), msgId: 'tp-msg',
      texts: d.tid ? { admin: smsAdmin(r.amount, r.phone, d.tid), line: smsLine(r.amount, mine && mine !== r.phone ? mine : '', d.tid) } : {},
      extra: '<div class="omx-btns tp-btns"><button class="btn btn-secondary" data-tp="again">' + escapeHtml(t('tp.again')) + '</button><button class="btn btn-primary" data-tp="home">' + escapeHtml(t('tp.done')) + '</button></div>' });
  }
  /* 20.1.1.21 — the field only takes the number: a saved beneficiary shows its exact name at once; a complete number without a name
     shows « Account not found » and can be added on the spot (no saved name, no sending) */
  function paintWho(el){
    const who = el && el.querySelector('#tp-who'); if (!who) return 'empty';
    const f = S.f, p = phoneOf(f.phone);
    const st = Recipient.paint(who, { key: p, show: phoneShow(p), prefix: 'tp', find: k => ContactsEngine.byExactNumber(k),
      add: name => ContactsEngine.add({ number: p, name, fullName: name, country: 'OM' }), onChange: () => paintWho(el) });
    const e = el.querySelector('#tp-e-phone'); if (e && st !== 'empty') e.textContent = '';
    return st;
  }
  /* la puce du montant saisi s'allume (et s'éteint dès qu'on tape un autre montant) */
  function markChip(el){ const v = String(S.f.amount || '').trim(); el.querySelectorAll('[data-tp-amt]').forEach(b => { const on = b.getAttribute('data-tp-amt') === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); }
  function bind(info){
    const id = info.id, el = info.el;
    if (['topup', 'topup-done'].indexOf(id) === -1){ AmvOk.stop('topup'); return; }
    if (id === 'topup-done' && S.done && !S.done.error && !S.done.polled){ S.done.polled = true; AmvOk.poll('topup', S.done.id, 'topup-done'); }
    if (id === 'topup'){
      const f = S.f, ph = el.querySelector('#tp-phone'), a = el.querySelector('#tp-amt'), ti = el.querySelector('#tp-tid'), go = el.querySelector('#tp-go');
      const clr = el.querySelector('[data-tp-clr]');
      if (ph) ph.oninput = () => { Recipient.groupInput(ph); f.phone = ph.value; paintWho(el); if (clr) clr.hidden = !ph.value; };
      paintWho(el);
      if (a) a.oninput = () => { Recipient.amountInput(a); f.amount = a.value; markChip(el); };
      if (ti) ti.oninput = () => { f.tid = ti.value; };
      if (go) SlideConfirm.bind(go, send);
    }
    if (el.__tp) return;
    el.__tp = true;
    el.addEventListener('click', e => {
      const q = sel => e.target.closest && e.target.closest(sel);
      const rc = q('[data-tp-rc]'); if (rc){ S.f.phone = rc.getAttribute('data-tp-rc').slice(3); const o = rc.getAttribute('data-op'); if (OPS.some(x => x[0] === o)) S.f.op = o; R.go('topup', { force: true }); return; }
      const cl = q('[data-tp-clr]'); if (cl){ const i = el.querySelector('#tp-phone'); if (i){ i.value = ''; i.dispatchEvent(new Event('input')); i.focus(); } return; }
      const op = q('[data-tp-op]'); if (op){ S.f.op = op.getAttribute('data-tp-op'); el.querySelectorAll('[data-tp-op]').forEach(b => { const on = b === op; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); return; }
      const am = q('[data-tp-amt]'); if (am){ S.f.amount = am.getAttribute('data-tp-amt'); const i = el.querySelector('#tp-amt'); if (i) i.value = S.f.amount; markChip(el); try { UIKit.haptic('tap'); } catch (x) {} return; }
      const b = q('[data-tp]'); if (!b) return;
      if (b.getAttribute('data-tp') === 'again') R.go('topup', { replace: true });
      else if (b.getAttribute('data-tp') === 'home') R.go('home', { reset: true });
    });
  }
  R.register({ topup: renderForm, 'topup-done': renderDone });
  R.on(info => { try { bind(info); } catch(e){ console.error('[topup]', e); } });
  return { phoneOf, state: S };
})();
