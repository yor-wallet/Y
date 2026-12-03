'use strict';

/* ============================================================
   Amvora 19.5.0 — PAIEMENT DE FACTURES OMANTEL / OOREDOO / VODAFONE — RÉSERVÉ À L'ADMINISTRATEUR
   Circuit (décision du propriétaire, 01/12/2026) : l'administrateur saisit une facture (opérateur, numéro, montant) → « En attente ».
   Il paie la facture chez l'opérateur, hors de l'application, puis appuie sur « Paiement effectué » : seulement alors le montant
   est débité du solde OMR de l'administrateur (admin_bill_confirm). L'application n'envoie rien à l'opérateur elle-même.
   ============================================================ */
Object.assign(TR.en, {
  'bl.short':'Bills','bl.title':'Pay bills','bl.operator':'Operator','bl.phone':'Mobile number','bl.amount':'Amount (OMR)',
  'bl.create':'Add bill','bl.pending':'Waiting for payment','bl.paid':'Paid','bl.cancelled':'Cancelled',
  'bl.confirm':'Payment made','bl.cancel':'Cancel','bl.sure':'Confirm that you paid this bill at the operator? The amount is debited from your OMR balance.',
  'bl.none':'No bill yet','bl.noneD':'Bills you pay appear here.','bl.ok':'Bill added','bl.paidOk':'Payment recorded',
  'bl.delay':'Delay: up to 8 h after validation by the local operator.','bl.note':'Delivery times may vary because of the different time zones, and they also depend on when the operator confirms the order. The payment has already been made: please wait for the operator’s confirmation.','bl.balance':'Your OMR balance','bl.e.invalid_operator':'Choose an operator.','bl.e.invalid_phone':'Enter an Omani number (8 digits, starting with 7 or 9).',
  'bl.e.invalid_amount':'Enter an amount.','bl.e.insufficient_balance':'Insufficient balance. Nothing was debited.','bl.e.invalid_state':'This bill is no longer waiting.',
  'bl.e.forbidden':'Your account is not allowed to do this.','bl.e.unknown':'The bill could not be saved. Nothing was debited.','bl.e.uncertain':'No answer from the server. Check the list before trying again.'
});
Object.assign(TR.fr, {
  'bl.short':'Factures','bl.title':'Payer des factures','bl.operator':'Opérateur','bl.phone':'Numéro de mobile','bl.amount':'Montant (OMR)',
  'bl.create':'Ajouter la facture','bl.pending':'En attente de paiement','bl.paid':'Payée','bl.cancelled':'Annulée',
  'bl.confirm':'Paiement effectué','bl.cancel':'Annuler','bl.sure':'Confirmer que vous avez payé cette facture chez l’opérateur ? Le montant sera débité de votre solde OMR.',
  'bl.none':'Aucune facture','bl.noneD':'Les factures payées apparaissent ici.','bl.ok':'Facture ajoutée','bl.paidOk':'Paiement enregistré',
  'bl.delay':'Délai : jusqu’à 8 h après la validation par l’opérateur local.','bl.note':'Les délais de livraison peuvent varier, à cause des différents fuseaux horaires. Tout dépend aussi du moment où l’opérateur confirmera la commande. Le paiement est déjà effectué : il suffit d’attendre la confirmation de l’opérateur.','bl.balance':'Votre solde OMR','bl.e.invalid_operator':'Choisissez un opérateur.','bl.e.invalid_phone':'Saisissez un numéro omanais (8 chiffres, commence par 7 ou 9).',
  'bl.e.invalid_amount':'Saisissez un montant.','bl.e.insufficient_balance':'Solde insuffisant. Rien n’a été débité.','bl.e.invalid_state':'Cette facture n’est plus en attente.',
  'bl.e.forbidden':'Votre compte ne peut pas faire cette opération.','bl.e.unknown':'La facture n’a pas pu être enregistrée. Rien n’a été débité.','bl.e.uncertain':'Pas de réponse du serveur. Vérifiez la liste avant de recommencer.'
});
Object.assign(TR.ar, {
  'bl.short':'الفواتير','bl.title':'دفع الفواتير','bl.operator':'المشغّل','bl.phone':'رقم الهاتف','bl.amount':'المبلغ (ريال)',
  'bl.create':'إضافة الفاتورة','bl.pending':'بانتظار الدفع','bl.paid':'مدفوعة','bl.cancelled':'ملغاة',
  'bl.confirm':'تم الدفع','bl.cancel':'إلغاء','bl.sure':'هل تؤكد أنك دفعت هذه الفاتورة لدى المشغّل؟ سيُخصم المبلغ من رصيدك بالريال.',
  'bl.none':'لا توجد فواتير','bl.noneD':'تظهر الفواتير التي تدفعها هنا.','bl.ok':'تمت إضافة الفاتورة','bl.paidOk':'تم تسجيل الدفع',
  'bl.delay':'المدة: حتى 8 ساعات بعد اعتماد المشغّل المحلي.','bl.note':'قد تختلف مدة التنفيذ بسبب اختلاف المناطق الزمنية، وتعتمد أيضًا على وقت تأكيد المشغّل للطلب. تم الدفع بالفعل، يُرجى انتظار تأكيد المشغّل.','bl.balance':'رصيدك بالريال','bl.e.invalid_operator':'اختر مشغّلاً.','bl.e.invalid_phone':'أدخل رقماً عُمانياً (8 أرقام تبدأ بـ 7 أو 9).',
  'bl.e.invalid_amount':'أدخل مبلغاً.','bl.e.insufficient_balance':'الرصيد غير كافٍ. لم يُخصم أي مبلغ.','bl.e.invalid_state':'هذه الفاتورة لم تعد بانتظار الدفع.',
  'bl.e.forbidden':'حسابك غير مخوّل لهذه العملية.','bl.e.unknown':'تعذّر حفظ الفاتورة. لم يُخصم أي مبلغ.','bl.e.uncertain':'لا رد من الخادم. تحقق من القائمة قبل المحاولة من جديد.'
});

const AdminBills = (() => {
  /* official logos (Wikimedia Commons, see assets/logos/SOURCES.md); a name badge shows if a file is missing, never a made-up logo */
  const OPS = [{ id: 'OMANTEL', name: 'Omantel', logo: 'om-omantel', color: '#1B2E8F' }, { id: 'OOREDOO', name: 'Ooredoo', logo: 'om-ooredoo', color: '#E4002B' }, { id: 'VODAFONE', name: 'Vodafone', logo: 'om-vodafone', color: '#E60000' },
    /* Awasr : the logo is the app icon supplied by the owner (PNG only, 256 px) */
    { id: 'AWASR', name: 'Awasr', logo: 'om-awasr', ext: 'png', color: '#4B5563' }];
  const opOf = id => OPS.find(o => o.id === id) || { id, name: String(id || ''), logo: '', color: '#4B5563' };
  const logoHtml = o => '<span class="xp-logo bl-logo" style="--xp:' + escapeHtml(o.color) + '"><i class="xp-mono" aria-hidden="true">' + escapeHtml(o.name.slice(0, 2).toUpperCase()) + '</i>' +
    (o.logo ? '<img src="assets/logos/' + escapeHtml(o.logo) + '.' + (o.ext || 'svg') + '" alt="" loading="lazy" decoding="async"' + (o.ext ? '' : ' onerror="this.onerror=null;this.src=\'assets/logos/' + escapeHtml(o.logo) + '.png\'"') + '>' : '') + '</span>';
  const S = { op: '', phone: '', amount: '', busy: false, idem: '', list: null, err: '', okMsg: '' };
  const top = title => refTop(title);
  const isAdmin = () => { try { return !!(Runtime && Runtime.ctx && Runtime.ctx.role === 'admin'); } catch (e) { return false; } };
  const isNetErr = e => { const m = String(e && e.message || e || ''); return /Failed to fetch|NetworkError|network|timeout|aborted|Load failed/i.test(m) && !/[a-z]+_[a-z_]+/.test(m); };
  const errText = c => { const k = String(c || ''); return t(TR.en['bl.e.' + k] ? 'bl.e.' + k : 'bl.e.unknown'); };
  const omr = v => CurrencyEngine.format(Number(v), 'OMR');
  const phoneOf = raw => {                                    /* Oman : 8 chiffres, 7 ou 9 en tête, avec ou sans 968 / +968 / 00968 */
    let d = String(raw || '').replace(/[^0-9]/g, '');
    if (/^00968[79][0-9]{7}$/.test(d)) d = d.slice(2);
    if (/^[79][0-9]{7}$/.test(d)) d = '968' + d;
    return /^968[79][0-9]{7}$/.test(d) ? d : '';
  };
  const phoneShow = p => p ? '+' + p.slice(0, 3) + ' ' + p.slice(3, 7) + ' ' + p.slice(7) : '';
  const statusLabel = s => s === 'PAID' ? t('bl.paid') : s === 'CANCELLED' ? t('bl.cancelled') : t('bl.pending');

  function renderPage() {
    if (!isAdmin()) { setTimeout(() => R.go('home', { replace: true }), 0); return ''; }
    const opBtns = OPS.map(o => '<button type="button" class="omx-pick xp-tile' + (S.op === o.id ? ' on' : '') + '" data-bl-op="' + o.id + '" aria-pressed="' + (S.op === o.id) + '">' + logoHtml(o) + '<b>' + escapeHtml(o.name) + '</b></button>').join('');
    const rows = S.list === null ? '' : S.list.length ? S.list.map(b =>
      '<li class="bl-row s-' + escapeHtml(String(b.status || '').toLowerCase()) + '"><div class="bl-top"><span class="bl-who">' + logoHtml(opOf(b.operator)) + '<b>' + escapeHtml(opOf(b.operator).name) + '</b></span><span class="ltr" dir="ltr">' + escapeHtml(phoneShow(b.phone)) + '</span></div>' +
      '<div class="bl-mid"><span class="ltr" dir="ltr">' + escapeHtml(omr(b.amount)) + '</span><em>' + escapeHtml(statusLabel(b.status)) + '</em></div>' +
      '</li>').join('') : '<li class="bl-empty">' + escapeHtml(t('bl.none')) + ' — ' + escapeHtml(t('bl.noneD')) + '</li>';
    return top(t('bl.title')) + '<div class="screen-body omx-page wd-form">' +
      '<section class="omx-card omx-sec"><div class="omx-sh"><h2>' + escapeHtml(t('bl.operator')) + '</h2></div><div class="xp-grid bl-ops" role="group" aria-label="' + escapeHtml(t('bl.operator')) + '">' + opBtns + '</div><p class="wd-err" id="bl-e-op" role="alert"></p></section>' +
      '<section class="omx-card wd-fields"><label for="bl-phone">' + escapeHtml(t('bl.phone')) + '</label><div class="tp-ph ltr" dir="ltr"><span aria-hidden="true">+968</span><input id="bl-phone" class="input ltr" dir="ltr" type="tel" inputmode="tel" maxlength="18" autocomplete="off" value="' + escapeHtml(S.phone) + '"></div><p class="wd-err" id="bl-e-phone" role="alert"></p></section>' +
      '<section class="omx-card wd-amt"><label for="bl-amt">' + escapeHtml(t('bl.amount')) + '</label><div class="wd-amt-in"><input id="bl-amt" inputmode="decimal" autocomplete="off" placeholder="0" value="' + escapeHtml(S.amount) + '"></div><p class="wd-err" id="bl-e-amt" role="alert"></p></section>' +
      '<button class="btn btn-primary btn-block" id="bl-add">' + icon('send', 18) + '<span>' + escapeHtml(t('bl.create')) + '</span></button>' +
      '<p class="bl-delay" id="bl-delay">' + escapeHtml(t('bl.delay')) + '</p>' +
      '<p class="bl-note" id="bl-note" role="note">' + escapeHtml(t('bl.note')) + '</p>' +   /* 20.1.0 : the owner's note on delivery times (the payment is already made; the operator's confirmation is awaited) */
      (S.okMsg ? '<p class="wd-msg" role="status">' + escapeHtml(S.okMsg) + '</p>' : '') +
      '<section class="omx-card omx-sec"><div class="omx-sh"><h2>' + escapeHtml(t('bl.short')) + '</h2></div><ul class="bl-list" id="bl-list">' + rows + '</ul></section>' +
      '</div>';
  }

  async function load() {
    try {
      const { data, error } = await sb.rpc('admin_bill_list', { p_status: null, p_limit: 100 });
      if (error) throw error;
      S.list = Array.isArray(data) ? data : [];
    } catch (e) { S.list = S.list || []; }
    R.go('admin-bills', { force: true });
  }

  async function add(btn) {
    if (S.busy) return;
    const ph = document.getElementById('bl-phone'); if (ph) S.phone = ph.value;
    const am = document.getElementById('bl-amt'); if (am) S.amount = am.value;
    const p = phoneOf(S.phone), raw = String(S.amount || '').trim().replace(',', '.'), amt = Number(raw);
    const eOp = !S.op ? t('bl.e.invalid_operator') : '', eP = !p ? t('bl.e.invalid_phone') : '';
    const eA = !(amt > 0) || !/^\d+(\.\d{0,3})?$/.test(raw) ? t('bl.e.invalid_amount') : '';
    [['bl-e-op', eOp], ['bl-e-phone', eP], ['bl-e-amt', eA]].forEach(([id, m]) => { const el = document.getElementById(id); if (el) el.textContent = m; });
    if (eOp || eP || eA) return;
    if (navigator.onLine === false) { toast(t('px.offlineSend'), 'error'); return; }
    if (!S.idem) S.idem = uuid();
    S.busy = true; UIKit.loading(btn, true);
    let res;
    try { res = await sb.rpc('admin_bill_create', { p_operator: S.op, p_phone: p, p_amount: Math.round(amt * 1000) / 1000, p_idempotency_key: S.idem }); }
    catch (e) { res = { error: e }; }
    S.busy = false; UIKit.loading(btn, false);
    if (res.error) {
      if (isNetErr(res.error)) { toast(t('bl.e.uncertain'), 'error'); return; }
      const m = String(res.error.message || res.error.code || ''), k = (m.match(/[a-z]+(?:_[a-z]+)+/) || [])[0];
      S.okMsg = ''; S.err = errText(k); toast(S.err, 'error'); return;
    }
    S.idem = ''; S.phone = ''; S.amount = ''; S.okMsg = t('bl.paidOk');
    try { await AuthEngine.hydrateRuntime(); } catch (e) {}
    await load();
  }

  function bind(info) {
    if (!info || info.id !== 'admin-bills') return;
    const ph = document.getElementById('bl-phone'); if (ph) ph.oninput = () => { S.phone = ph.value; };
    const am = document.getElementById('bl-amt'); if (am) am.oninput = () => { S.amount = am.value; };
    const add1 = document.getElementById('bl-add'); if (add1) add1.onclick = () => add(add1);
    if (S.list === null) load();
  }
  document.addEventListener('click', e => {
    const q = sel => e.target.closest && e.target.closest(sel);
    const op = q('#admin-bills [data-bl-op]');
    if (op) { S.op = op.getAttribute('data-bl-op'); S.okMsg = ''; R.go('admin-bills', { force: true }); return; }
  });

  R.register({ 'admin-bills': renderPage });
  R.on(info => { try { bind(info); } catch (e) { console.error('[admin-bills]', e); } });
  return { phoneOf, state: S };
})();
