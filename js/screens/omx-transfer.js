'use strict';

/* ============================================================
   DYT 19.3.4 — TRANSFERT D'ARGENT PAR L'ADMINISTRATEUR (banque ou numéro) — RÉSERVÉ À L'ADMINISTRATEUR
   Circuit voulu par le propriétaire (30/11/2026) : l'administrateur choisit « Banque » ou « Numéro », saisit le compte ou le numéro,
   le nom du bénéficiaire et le montant, puis appuie sur « Transférer » : l'opération est CONFIRMÉE tout de suite (admin_transfer_send).
   L'application ne déplace pas l'argent : l'administrateur l'a envoyé lui-même. Aucun autre compte ne voit ce service.
   ============================================================ */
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

Object.assign(TR.en, { 'tf.title':'Transfers','tf.link':'See transfers','tf.empty':'No transfer yet','tf.emptyD':'Credit and money transfers appear here, apart from the crypto operations.' });
Object.assign(TR.fr, { 'tf.title':'Transferts','tf.link':'Voir les transferts','tf.empty':'Aucun transfert','tf.emptyD':'Les transferts de crédit et d’argent apparaissent ici, séparés des opérations crypto.' });
Object.assign(TR.ar, { 'tf.title':'التحويلات','tf.link':'عرض التحويلات','tf.empty':'لا توجد تحويلات','tf.emptyD':'تظهر تحويلات الرصيد والأموال هنا، منفصلة عن عمليات العملات الرقمية.' });

const AdminTransfer = (() => {
  const S = { f: { ch: 'BANK' }, done: null, busy: false, idem: '', shown: '', fx: 0, auto: '' };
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

  const phoneShow = p => p ? '+' + p.slice(0, 3) + ' ' + p.slice(3, 7) + ' ' + p.slice(7) : '';
  const savedOf = p => { try { return p ? ContactsEngine.byExactNumber(p) : null; } catch (e) { return null; } };
  const nameOf = c => String((c && (c.name || c.fullName)) || '').trim();
  /* the name settles left to right out of random symbols (about 0.7 s); nothing moves with « reduced motion » */
  function decode(node, text) {
    node.textContent = text;
    const reduced = (() => { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } })();
    if (reduced || !text) return;
    const SET = '#@%&*+=?', t0 = performance.now(), per = Math.min(28, Math.floor(650 / text.length)), id = ++S.fx;
    const step = now => {
      if (S.fx !== id || !node.isConnected) return;
      let out = '', done = true;
      for (let i = 0; i < text.length; i++) { if (text[i] === ' ' || now - t0 >= i * per + 190) out += text[i]; else { out += SET.charAt(Math.floor(Math.random() * SET.length)); done = false; } }
      node.textContent = done ? text : out;
      if (!done) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  /* 19.3.9 — as soon as the typed number is one of the administrator's saved numbers, its EXACT saved name shows (as on the receipt) and fills the recipient field */
  function paintWho() {
    const who = document.getElementById('at-who'), ni = document.getElementById('at-name'); if (!who) return;
    const f = S.f, p = f.ch === 'NUMBER' ? phoneOf(f.phone) : '', c = savedOf(p);
    if (!c) {
      S.shown = ''; ++S.fx; who.innerHTML = '';
      if (S.auto && ni && ni.value === S.auto) { ni.value = ''; f.name = ''; }      /* the number changed: the name filled for the previous one goes away */
      S.auto = ''; return;
    }
    const name = nameOf(c), key = p + '|' + name;
    f.name = name; S.auto = name; if (ni) ni.value = name;
    if (S.shown === key && who.firstChild) return;                                /* same card: no new effect on every key */
    S.shown = key;
    who.innerHTML = '<div class="tp-card" role="group" aria-label="' + escapeHtml(name) + '"><span class="tp-lbl">' + escapeHtml(t('dyt.to')) + '</span><b class="tp-name" aria-hidden="true"></b><span class="tp-num ltr" dir="ltr">' + escapeHtml(phoneShow(p)) + '</span></div>';
    decode(who.querySelector('.tp-name'), name);
  }

  function renderForm() {
    if (!isAdmin()) { setTimeout(() => R.go('home', { replace: true }), 0); return ''; }
    const f = S.f, bank = f.ch === 'BANK';
    return top(t('at.title')) + '<div class="screen-body omx-page wd-form">' +
      '<section class="omx-card omx-sec"><div class="omx-sh"><h2>' + escapeHtml(t('at.ch')) + '</h2></div><div class="omx-grid" role="group" aria-label="' + escapeHtml(t('at.ch')) + '">' +
        '<button type="button" class="omx-pick' + (bank ? ' on' : '') + '" data-at-ch="BANK" aria-pressed="' + bank + '"><b>' + escapeHtml(t('at.bank')) + '</b></button>' +
        '<button type="button" class="omx-pick' + (!bank ? ' on' : '') + '" data-at-ch="NUMBER" aria-pressed="' + !bank + '"><b>' + escapeHtml(t('at.number')) + '</b></button></div></section>' +
      (bank
        ? '<section class="omx-card wd-fields"><label for="at-bank">' + escapeHtml(t('at.bankName')) + '</label><input id="at-bank" class="input" maxlength="80" value="' + escapeHtml(f.bank || '') + '">' +
          '<label for="at-acc">' + escapeHtml(t('at.account')) + '</label><input id="at-acc" class="input ltr" dir="ltr" maxlength="40" autocomplete="off" spellcheck="false" value="' + escapeHtml(f.account || '') + '"><p class="wd-err" id="at-e-acc" role="alert"></p></section>'
        : '<section class="omx-card wd-fields"><label for="at-phone">' + escapeHtml(t('at.phone')) + '</label><div class="tp-ph ltr" dir="ltr"><span aria-hidden="true">+968</span><input id="at-phone" class="input ltr" dir="ltr" type="tel" inputmode="tel" maxlength="16" autocomplete="off" placeholder="9X XXX XXX" value="' + escapeHtml(f.phone || '') + '"></div><div id="at-who" class="tp-who" aria-live="polite"></div><p class="wd-err" id="at-e-phone" role="alert"></p></section>') +
      '<section class="omx-card wd-fields"><label for="at-name">' + escapeHtml(t('at.recipient')) + '</label><input id="at-name" class="input" maxlength="80" placeholder="' + escapeHtml(t('at.recipientH')) + '" value="' + escapeHtml(f.name || '') + '"><p class="wd-err" id="at-e-name" role="alert"></p></section>' +
      '<section class="omx-card wd-amt"><label for="at-amt">' + escapeHtml(t('at.amount')) + '</label><div class="wd-amt-in"><input id="at-amt" inputmode="decimal" autocomplete="off" placeholder="0" value="' + escapeHtml(f.amount || '') + '"></div><p class="wd-err" id="at-e-amt" role="alert"></p></section>' +
      '<button class="btn btn-primary btn-block" id="at-go">' + icon('send', 18) + '<span>' + escapeHtml(t('at.go')) + '</span></button>' +
      '<button type="button" class="btn btn-secondary btn-block" data-nav="transfers">' + escapeHtml(t('tf.link')) + '</button></div>';
  }

  async function send(btn) {
    if (S.busy) return;
    /* the values are read from the fields at the moment of sending (the state can lag behind a re-render) */
    const fld = (id, key) => { const e = document.getElementById(id); if (e) S.f[key] = e.value; };
    fld('at-bank', 'bank'); fld('at-acc', 'account'); fld('at-phone', 'phone'); fld('at-name', 'name'); fld('at-amt', 'amount');
    const f = S.f, bank = f.ch === 'BANK';
    { const c0 = !bank ? savedOf(phoneOf(f.phone)) : null; if (c0) f.name = nameOf(c0); }            /* a saved number always keeps its exact saved name */
    const name = String(f.name || '').trim(), raw = String(f.amount || '').trim().replace(',', '.'), amt = Number(raw);
    const acc = String(f.account || '').replace(/[\s+-]/g, '').toUpperCase(), p = phoneOf(f.phone);
    const eBank = bank && String(f.bank || '').trim().length < 2 ? t('at.e.missing_field:bank') : '';
    const eAcc = bank && !/^OM[0-9]{21}$/.test(acc) && !/^[0-9]{6,20}$/.test(acc) ? t('at.e.invalid_account') : '';
    const ePh = !bank && !p ? t('at.e.invalid_phone') : '';
    const eName = name.length < 2 ? t('at.e.missing_field:recipient') : '';
    const eAmt = !(amt > 0) || !/^\d+(\.\d{0,3})?$/.test(raw) ? t('at.e.invalid_amount') : '';
    [['at-e-acc', eAcc], ['at-e-phone', ePh], ['at-e-name', eName], ['at-e-amt', eAmt]].forEach(([id, m]) => { const el = document.getElementById(id); if (el) el.textContent = m; });
    if (eBank || eAcc || ePh || eName || eAmt) return;
    if (navigator.onLine === false) { toast(t('px.offlineSend'), 'error'); return; }
    if (!S.idem) S.idem = uuid();                       /* the same transfer is never counted twice, even if the answer is lost */
    S.busy = true; UIKit.loading(btn, true);
    const review = { ch: f.ch, bank: String(f.bank || '').trim(), phone: p, name, amount: Math.round(amt * 1000) / 1000 };
    let res;
    try {
      res = await sb.rpc('admin_transfer_send', { p_channel: f.ch, p_bank: bank ? review.bank : null, p_account: bank ? acc : null, p_phone: bank ? null : p,
        p_recipient: name, p_amount: review.amount, p_tid: null, p_idempotency_key: S.idem });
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
      S.done = { review, id: d.transaction_id, reference: d.reference };
      if (!bank && p && !savedOf(p)) { try { await ContactsEngine.add({ number: p, name, fullName: name, country: 'OM' }); } catch (e) { S.saveErr = String((e && e.message) || e); /* the transfer is done; the name is saved next time */ } }   /* 19.3.9: the name and number of a new beneficiary are saved in the system */
      S.f = { ch: f.ch }; S.shown = ''; S.auto = '';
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
        '</dl></section>' : '') +
      '<button type="button" class="btn btn-secondary btn-block" data-nav="transfers">' + escapeHtml(t('tf.link')) + '</button>' +
      '<div class="omx-btns"><button class="btn btn-secondary" data-at="again">' + escapeHtml(t('at.again')) + '</button><button class="btn btn-primary" data-at="home">' + escapeHtml(t('at.done')) + '</button></div></div>';
  }

  function bind(info) {
    if (!info || info.id !== 'admin-transfer') return;
    const g = sel => document.querySelector('#admin-transfer ' + sel);
    const ids = { 'at-bank': 'bank', 'at-acc': 'account', 'at-phone': 'phone', 'at-name': 'name', 'at-amt': 'amount' };
    Object.keys(ids).forEach(k => { const i = document.getElementById(k); if (i) i.oninput = () => { S.f[ids[k]] = i.value; }; });
    const ph = document.getElementById('at-phone'); if (ph) ph.oninput = () => { S.f.phone = ph.value; paintWho(); };
    paintWho();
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
