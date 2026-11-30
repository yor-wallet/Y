'use strict';

/* ============================================================
   DYT 19.3.4 — TRANSFERT D'ARGENT PAR L'ADMINISTRATEUR (banque ou numéro) — RÉSERVÉ À L'ADMINISTRATEUR
   Circuit voulu par le propriétaire (30/11/2026) : l'administrateur choisit « Banque » ou « Numéro », saisit le compte ou le numéro,
   le nom du bénéficiaire et le montant, puis appuie sur « Transférer » : l'opération est CONFIRMÉE tout de suite (admin_transfer_send).
   L'application ne déplace pas l'argent : l'administrateur l'a envoyé lui-même. Aucun autre compte ne voit ce service.
   ============================================================ */
Object.assign(TR.en, {
  'at.short':'Transfer','at.title':'Money transfer','at.lead':'Send money to a bank account or an Omani number. Confirmed right away.',
  'at.ch':'Send to','at.bank':'Bank account','at.number':'Mobile number',
  'at.bankName':'Bank name','at.bankNameH':'e.g. Bank Muscat','at.account':'Account number or IBAN','at.accountH':'OM + 21 characters, or 6–20 digits',
  'at.phone':'Mobile number','at.recipient':'Recipient name','at.recipientH':'As on the account','at.amount':'Amount (OMR)','at.tid':'Reference (optional)','at.tidH':'Bank or Orange Money reference, if you have one',
  'at.rule':'Confirmed right away. The money is sent by you, from your own account; this app does not move it.',
  'at.go':'Transfer','at.msg':'Transfer of {a} OMR to {r} recorded as confirmed.','at.done':'Done','at.again':'New transfer',
  'at.ok':'Transfer confirmed','at.ko':'Not recorded',
  'at.e.invalid_channel':'Choose bank account or number.','at.e.missing_field:recipient':'Enter the recipient name.','at.e.missing_field:bank':'Enter the bank name.',
  'at.e.invalid_account':'The account must be an IBAN (OM + 21 characters) or 6 to 20 digits.','at.e.invalid_phone':'Enter an Omani number (8 digits, starting with 7 or 9).',
  'at.e.invalid_amount':'Enter an amount.','at.e.limit_per_transaction':'The amount is above the limit.','at.e.invalid_tid':'The reference must have 4 to 32 letters or digits.',
  'at.e.forbidden':'Your account is not allowed to do this.','at.e.unknown':'The transfer could not be recorded. Nothing was debited.','at.e.uncertain':'No answer from the server. Check the list before trying again.'
});
Object.assign(TR.fr, {
  'at.short':'Transfert','at.title':'Transfert d’argent','at.lead':'Envoyer de l’argent sur un compte bancaire ou un numéro omanais. Confirmé tout de suite.',
  'at.ch':'Envoyer vers','at.bank':'Compte bancaire','at.number':'Numéro de mobile',
  'at.bankName':'Nom de la banque','at.bankNameH':'ex. Bank Muscat','at.account':'Numéro de compte ou IBAN','at.accountH':'OM + 21 caractères, ou 6 à 20 chiffres',
  'at.phone':'Numéro de mobile','at.recipient':'Nom du bénéficiaire','at.recipientH':'Tel qu’il figure sur le compte','at.amount':'Montant (OMR)','at.tid':'Référence (facultative)','at.tidH':'Référence de la banque ou d’Orange Money, si vous l’avez',
  'at.rule':'Confirmé tout de suite. L’argent est envoyé par vous, depuis votre propre compte ; l’application ne le déplace pas.',
  'at.go':'Transférer','at.msg':'Transfert de {a} OMR à {r} enregistré comme confirmé.','at.done':'Terminé','at.again':'Nouveau transfert',
  'at.ok':'Transfert confirmé','at.ko':'Non enregistré',
  'at.e.invalid_channel':'Choisissez compte bancaire ou numéro.','at.e.missing_field:recipient':'Saisissez le nom du bénéficiaire.','at.e.missing_field:bank':'Saisissez le nom de la banque.',
  'at.e.invalid_account':'Le compte doit être un IBAN (OM + 21 caractères) ou 6 à 20 chiffres.','at.e.invalid_phone':'Saisissez un numéro omanais (8 chiffres, commence par 7 ou 9).',
  'at.e.invalid_amount':'Saisissez un montant.','at.e.limit_per_transaction':'Le montant dépasse la limite.','at.e.invalid_tid':'La référence doit compter 4 à 32 lettres ou chiffres.',
  'at.e.forbidden':'Votre compte ne peut pas faire cette opération.','at.e.unknown':'Le transfert n’a pas pu être enregistré. Rien n’a été débité.','at.e.uncertain':'Pas de réponse du serveur. Vérifiez la liste avant de recommencer.'
});
Object.assign(TR.ar, {
  'at.short':'تحويل','at.title':'تحويل أموال','at.lead':'أرسل أموالاً إلى حساب بنكي أو رقم عُماني. يتم التأكيد فوراً.',
  'at.ch':'الإرسال إلى','at.bank':'حساب بنكي','at.number':'رقم هاتف',
  'at.bankName':'اسم البنك','at.bankNameH':'مثال: Bank Muscat','at.account':'رقم الحساب أو IBAN','at.accountH':'OM + 21 حرفاً، أو من 6 إلى 20 رقماً',
  'at.phone':'رقم الهاتف','at.recipient':'اسم المستلم','at.recipientH':'كما هو في الحساب','at.amount':'المبلغ (ريال)','at.tid':'المرجع (اختياري)','at.tidH':'مرجع البنك أو Orange Money إن وُجد',
  'at.rule':'يتم التأكيد فوراً. المبلغ يرسله المسؤول من حسابه الخاص ؛ التطبيق لا ينقله.',
  'at.go':'تحويل','at.msg':'تم تسجيل تحويل {a} ريال إلى {r} كمؤكَّد.','at.done':'تم','at.again':'تحويل جديد',
  'at.ok':'تم تأكيد التحويل','at.ko':'لم يُسجَّل',
  'at.e.invalid_channel':'اختر حساباً بنكياً أو رقماً.','at.e.missing_field:recipient':'أدخل اسم المستلم.','at.e.missing_field:bank':'أدخل اسم البنك.',
  'at.e.invalid_account':'يجب أن يكون الحساب IBAN (OM + 21 حرفاً) أو من 6 إلى 20 رقماً.','at.e.invalid_phone':'أدخل رقماً عُمانياً (8 أرقام تبدأ بـ 7 أو 9).',
  'at.e.invalid_amount':'أدخل مبلغاً.','at.e.limit_per_transaction':'المبلغ يتجاوز الحد.','at.e.invalid_tid':'يجب أن يتكون المرجع من 4 إلى 32 حرفاً أو رقماً.',
  'at.e.forbidden':'حسابك غير مخوّل لهذه العملية.','at.e.unknown':'تعذّر تسجيل التحويل. لم يُخصم أي مبلغ.','at.e.uncertain':'لا رد من الخادم. تحقق من القائمة قبل المحاولة من جديد.'
});

Object.assign(TR.en, { 'tf.title':'Transfers','tf.link':'See transfers','tf.empty':'No transfer yet','tf.emptyD':'Credit and money transfers appear here, apart from the crypto operations.' });
Object.assign(TR.fr, { 'tf.title':'Transferts','tf.link':'Voir les transferts','tf.empty':'Aucun transfert','tf.emptyD':'Les transferts de crédit et d’argent apparaissent ici, séparés des opérations crypto.' });
Object.assign(TR.ar, { 'tf.title':'التحويلات','tf.link':'عرض التحويلات','tf.empty':'لا توجد تحويلات','tf.emptyD':'تظهر تحويلات الرصيد والأموال هنا، منفصلة عن عمليات العملات الرقمية.' });

const AdminTransfer = (() => {
  const S = { f: { ch: 'BANK' }, done: null, busy: false, idem: '' };
  const top = title => refTop(title);
  const isAdmin = () => { try { return !!(Runtime && Runtime.ctx && Runtime.ctx.role === 'admin'); } catch (e) { return false; } };
  const isNetErr = e => { const m = String(e && e.message || e || ''); return /Failed to fetch|NetworkError|network|timeout|aborted|Load failed/i.test(m) && !/[a-z]+_[a-z_]+/.test(m); };
  const errText = c => { const k = String(c || ''); return t(TR.en['at.e.' + k] ? 'at.e.' + k : 'at.e.unknown'); };
  const omr = v => CurrencyEngine.format(Number(v), 'OMR');
  function phoneOf(raw) {
    let d = String(raw || '').replace(/[^0-9]/g, '');
    if (/^00968[79][0-9]{7}$/.test(d)) d = d.slice(2);
    if (/^[79][0-9]{7}$/.test(d)) d = '968' + d;
    return /^968[79][0-9]{7}$/.test(d) ? d : '';
  }

  function renderForm() {
    if (!isAdmin()) { setTimeout(() => R.go('home', { replace: true }), 0); return ''; }
    const f = S.f, bank = f.ch === 'BANK';
    return top(t('at.title')) + '<div class="screen-body omx-page wd-form"><p class="omx-lead">' + escapeHtml(t('at.lead')) + '</p>' +
      '<section class="omx-card omx-sec"><div class="omx-sh"><h2>' + escapeHtml(t('at.ch')) + '</h2></div><div class="omx-grid" role="group" aria-label="' + escapeHtml(t('at.ch')) + '">' +
        '<button type="button" class="omx-pick' + (bank ? ' on' : '') + '" data-at-ch="BANK" aria-pressed="' + bank + '"><b>' + escapeHtml(t('at.bank')) + '</b></button>' +
        '<button type="button" class="omx-pick' + (!bank ? ' on' : '') + '" data-at-ch="NUMBER" aria-pressed="' + !bank + '"><b>' + escapeHtml(t('at.number')) + '</b></button></div></section>' +
      (bank
        ? '<section class="omx-card wd-fields"><label for="at-bank">' + escapeHtml(t('at.bankName')) + '</label><input id="at-bank" class="input" maxlength="80" placeholder="' + escapeHtml(t('at.bankNameH')) + '" value="' + escapeHtml(f.bank || '') + '">' +
          '<label for="at-acc">' + escapeHtml(t('at.account')) + '</label><input id="at-acc" class="input ltr" dir="ltr" maxlength="40" autocomplete="off" spellcheck="false" placeholder="' + escapeHtml(t('at.accountH')) + '" value="' + escapeHtml(f.account || '') + '"><p class="wd-err" id="at-e-acc" role="alert"></p></section>'
        : '<section class="omx-card wd-fields"><label for="at-phone">' + escapeHtml(t('at.phone')) + '</label><div class="tp-ph ltr" dir="ltr"><span aria-hidden="true">+968</span><input id="at-phone" class="input ltr" dir="ltr" type="tel" inputmode="tel" maxlength="16" autocomplete="off" placeholder="9X XXX XXX" value="' + escapeHtml(f.phone || '') + '"></div><p class="wd-err" id="at-e-phone" role="alert"></p></section>') +
      '<section class="omx-card wd-fields"><label for="at-name">' + escapeHtml(t('at.recipient')) + '</label><input id="at-name" class="input" maxlength="80" placeholder="' + escapeHtml(t('at.recipientH')) + '" value="' + escapeHtml(f.name || '') + '"><p class="wd-err" id="at-e-name" role="alert"></p></section>' +
      '<section class="omx-card wd-amt"><label for="at-amt">' + escapeHtml(t('at.amount')) + '</label><div class="wd-amt-in"><input id="at-amt" inputmode="decimal" autocomplete="off" placeholder="0" value="' + escapeHtml(f.amount || '') + '"></div><p class="wd-err" id="at-e-amt" role="alert"></p>' +
        '<label for="at-tid">' + escapeHtml(t('at.tid')) + '</label><input id="at-tid" class="input ltr" dir="ltr" maxlength="32" autocomplete="off" spellcheck="false" value="' + escapeHtml(f.tid || '') + '"><small class="omx-muted">' + escapeHtml(t('at.tidH')) + '</small><p class="wd-err" id="at-e-tid" role="alert"></p></section>' +
      '<p class="omx-info">' + icon('shield', 18) + '<span>' + escapeHtml(t('at.rule')) + '</span></p>' +
      '<button class="btn btn-primary btn-block" id="at-go">' + icon('send', 18) + '<span>' + escapeHtml(t('at.go')) + '</span></button>' +
      '<button type="button" class="btn btn-secondary btn-block" data-nav="transfers">' + escapeHtml(t('tf.link')) + '</button></div>';
  }

  async function send(btn) {
    if (S.busy) return;
    /* the values are read from the fields at the moment of sending (the state can lag behind a re-render) */
    const fld = (id, key) => { const e = document.getElementById(id); if (e) S.f[key] = e.value; };
    fld('at-bank', 'bank'); fld('at-acc', 'account'); fld('at-phone', 'phone'); fld('at-name', 'name'); fld('at-amt', 'amount'); fld('at-tid', 'tid');
    const f = S.f, bank = f.ch === 'BANK';
    const name = String(f.name || '').trim(), raw = String(f.amount || '').trim().replace(',', '.'), amt = Number(raw), tid = String(f.tid || '').trim();
    const acc = String(f.account || '').replace(/[\s+-]/g, '').toUpperCase(), p = phoneOf(f.phone);
    const eBank = bank && String(f.bank || '').trim().length < 2 ? t('at.e.missing_field:bank') : '';
    const eAcc = bank && !/^OM[0-9]{21}$/.test(acc) && !/^[0-9]{6,20}$/.test(acc) ? t('at.e.invalid_account') : '';
    const ePh = !bank && !p ? t('at.e.invalid_phone') : '';
    const eName = name.length < 2 ? t('at.e.missing_field:recipient') : '';
    const eAmt = !(amt > 0) || !/^\d+(\.\d{0,3})?$/.test(raw) ? t('at.e.invalid_amount') : '';
    const eTid = tid && !/^[0-9A-Za-z._-]{4,32}$/.test(tid) ? t('at.e.invalid_tid') : '';
    [['at-e-acc', eAcc], ['at-e-phone', ePh], ['at-e-name', eName], ['at-e-amt', eAmt], ['at-e-tid', eTid]].forEach(([id, m]) => { const el = document.getElementById(id); if (el) el.textContent = m; });
    if (eBank || eAcc || ePh || eName || eAmt || eTid) return;
    if (navigator.onLine === false) { toast(t('px.offlineSend'), 'error'); return; }
    if (!S.idem) S.idem = uuid();                       /* the same transfer is never counted twice, even if the answer is lost */
    S.busy = true; UIKit.loading(btn, true);
    const review = { ch: f.ch, bank: String(f.bank || '').trim(), phone: p, name, amount: Math.round(amt * 1000) / 1000 };
    let res;
    try {
      res = await sb.rpc('admin_transfer_send', { p_channel: f.ch, p_bank: bank ? review.bank : null, p_account: bank ? acc : null, p_phone: bank ? null : p,
        p_recipient: name, p_amount: review.amount, p_tid: tid || null, p_idempotency_key: S.idem });
    } catch (e) { res = { error: e }; }
    S.busy = false; UIKit.loading(btn, false);
    if (res.error || !res.data || res.data.ok === false) {
      const e = res.error;
      if (e && isNetErr(e)) { toast(t('at.e.uncertain'), 'error'); return; }
      const m = String((e && (e.message || e.code)) || (res.data && res.data.error) || ''), k = (m.match(/[a-z]+(?:_[a-z]+)+(?::[a-z_]+)?/) || [])[0];
      S.idem = '';
      S.done = { review, error: errText(k) };
    } else {
      const d = res.data; S.idem = '';
      S.done = { review, id: d.transaction_id, reference: d.reference, tid: tid };
      S.f = { ch: f.ch };
      try { await AuthEngine.hydrateRuntime(); } catch (e) {}
    }
    R.go('admin-transfer-done', { reset: true });
  }

  function renderDone() {
    const d = S.done; if (!d) { setTimeout(() => R.go('home', { replace: true }), 0); return ''; }
    const r = d.review || {}, ok = !d.error;
    const to = r.ch === 'BANK' ? (r.bank || '') : ('+' + String(r.phone).slice(0, 3) + ' ' + String(r.phone).slice(3));
    const msg = ok ? t('at.msg').replace('{a}', Number(r.amount).toFixed(3)).replace('{r}', r.name) : '';
    return top(t('at.title')) + '<div class="screen-body omx-page wd-track"><section class="omx-card wd-hero s-' + (ok ? 'success' : 'failed') + '" aria-live="polite">' +
      '<div class="wd-hamt ltr">' + escapeHtml(omr(r.amount)) + '</div><b>' + escapeHtml(ok ? t('at.ok') : t('at.ko')) + '</b>' +
      (ok ? '<p class="wd-msg" dir="auto">' + escapeHtml(msg) + '</p>' : '<p class="wd-msg">' + escapeHtml(d.error) + '</p>') + '</section>' +
      (ok ? '<section class="omx-card"><dl class="wd-sum"><div><dt>' + escapeHtml(t('at.ch')) + '</dt><dd>' + escapeHtml(r.ch === 'BANK' ? t('at.bank') : t('at.number')) + '</dd></div>' +
        '<div><dt>' + escapeHtml(t('at.recipient')) + '</dt><dd>' + escapeHtml(r.name) + '</dd></div>' +
        '<div><dt>' + escapeHtml(r.ch === 'BANK' ? t('at.bankName') : t('at.phone')) + '</dt><dd class="ltr">' + escapeHtml(to) + '</dd></div>' +
        (d.reference ? '<div><dt>' + escapeHtml(t('wd.ref')) + '</dt><dd class="ltr">' + escapeHtml(d.reference) + '</dd></div>' : '') +
        (d.tid ? '<div><dt>' + escapeHtml(t('at.tid')) + '</dt><dd class="ltr">' + escapeHtml(d.tid) + '</dd></div>' : '') + '</dl></section>' : '') +
      '<button type="button" class="btn btn-secondary btn-block" data-nav="transfers">' + escapeHtml(t('tf.link')) + '</button>' +
      '<div class="omx-btns"><button class="btn btn-secondary" data-at="again">' + escapeHtml(t('at.again')) + '</button><button class="btn btn-primary" data-at="home">' + escapeHtml(t('at.done')) + '</button></div></div>';
  }

  function bind(info) {
    if (!info || info.id !== 'admin-transfer') return;
    const g = sel => document.querySelector('#admin-transfer ' + sel);
    const ids = { 'at-bank': 'bank', 'at-acc': 'account', 'at-phone': 'phone', 'at-name': 'name', 'at-amt': 'amount', 'at-tid': 'tid' };
    Object.keys(ids).forEach(k => { const i = document.getElementById(k); if (i) i.oninput = () => { S.f[ids[k]] = i.value; }; });
    const go = document.getElementById('at-go'); if (go) go.onclick = () => send(go);
  }
  /* the taps of the two screens (form and result) go through the document: the screens are replaced on each step */
  document.addEventListener('click', e => {
    const q = sel => e.target.closest && e.target.closest(sel);
    const ch = q('#admin-transfer [data-at-ch]');
    if (ch) { S.f.ch = ch.getAttribute('data-at-ch'); R.go('admin-transfer', { force: true }); return; }
    const b = q('#admin-transfer-done [data-at]'); if (!b) return;
    if (b.getAttribute('data-at') === 'again') R.go('admin-transfer', { replace: true });
    else if (b.getAttribute('data-at') === 'home') R.go('home', { reset: true });
  });

  /* 19.3.7 — the transfers have their OWN page (credit and money transfers, newest first), apart from the crypto operations of the « Actifs » tab */
  function renderTransfers() {
    if (!isAdmin()) { setTimeout(() => R.go('home', { replace: true }), 0); return ''; }
    const list = (Runtime.transactions || []).filter(x => !isCryptoTx(x));
    return top(t('tf.title')) + '<div class="screen-body omx-page lt-recent" id="tf-list">' +
      (list.length ? txGroupedHtml(list, !!Runtime.hideBalance) : '<div class="rv-list">' + emptyState('history', t('tf.empty'), t('tf.emptyD')) + '</div>') + '</div>';
  }
  R.register({ 'admin-transfer': renderForm, 'admin-transfer-done': renderDone, transfers: renderTransfers });
  R.on(info => { try { bind(info); } catch (e) { console.error('[admin-transfer]', e); } });
  return { phoneOf, state: S };
})();
