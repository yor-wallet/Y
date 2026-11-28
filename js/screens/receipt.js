'use strict';

/* 12.3.0 : état du message envoyé au destinataire (SMS / e-mail), lu côté serveur (get_recipient_notice_status). */
Object.assign(TR.en, {
  'notice.title':'Message to the recipient','notice.title.sender':'Confirmation sent to you','notice.sms':'SMS','notice.email':'E-mail',
  'notice.st.SENT':'Passed to the provider','notice.st.PENDING':'Waiting to be sent','notice.st.SENDING':'Sending','notice.st.FAILED':'Failed','notice.st.SKIPPED':'Not sent',
  'notice.note':'When the provider gives no delivery report, "passed to the provider" does not prove the message arrived.',
  'notice.why.sms_credits_missing':'no SMS credit on the provider account yet','notice.why.provider_not_configured':'the message service is not configured',
  'notice.why.country_not_enabled':'SMS is not enabled for this country','notice.why.rate_limited_recipient':'daily limit for this number reached',
  'notice.why.rate_limited_sender':'your daily message limit is reached','notice.why.expired':'too old to send','notice.why.invalid_phone':'invalid phone number','notice.why.no_sender_phone':'add your number in Settings › SMS confirmation number','notice.why.provider_error':'the message service refused it'
});
Object.assign(TR.fr, {
  'notice.title':'Message au destinataire','notice.title.sender':'Confirmation qui vous est envoyée','notice.sms':'SMS','notice.email':'E-mail',
  'notice.st.SENT':'Transmis au fournisseur','notice.st.PENDING':'En attente d\'envoi','notice.st.SENDING':'Envoi en cours','notice.st.FAILED':'Échec','notice.st.SKIPPED':'Non envoyé',
  'notice.note':'Sans rapport de remise du fournisseur, « transmis au fournisseur » ne prouve pas que le message est arrivé.',
  'notice.why.sms_credits_missing':'pas encore de crédit SMS chez le fournisseur','notice.why.provider_not_configured':'le service de messages n\'est pas configuré',
  'notice.why.country_not_enabled':'les SMS ne sont pas activés pour ce pays','notice.why.rate_limited_recipient':'limite quotidienne atteinte pour ce numéro',
  'notice.why.rate_limited_sender':'votre limite quotidienne de messages est atteinte','notice.why.expired':'trop ancien pour être envoyé','notice.why.invalid_phone':'numéro de téléphone invalide','notice.why.no_sender_phone':'ajoutez votre numéro dans Réglages › Numéro pour les confirmations SMS','notice.why.provider_error':'le service de messages l\'a refusé'
});
Object.assign(TR.ar, {
  'notice.title':'رسالة إلى المستلم','notice.title.sender':'تأكيد يُرسل إليك','notice.sms':'رسالة نصية','notice.email':'البريد الإلكتروني',
  'notice.st.SENT':'سُلّمت إلى المزوّد','notice.st.PENDING':'بانتظار الإرسال','notice.st.SENDING':'جارٍ الإرسال','notice.st.FAILED':'فشل','notice.st.SKIPPED':'لم تُرسل',
  'notice.note':'عندما لا يوفّر المزوّد تقرير تسليم، فإن عبارة «سُلّمت إلى المزوّد» لا تثبت وصول الرسالة.',
  'notice.why.sms_credits_missing':'لا يوجد رصيد رسائل لدى المزوّد بعد','notice.why.provider_not_configured':'خدمة الرسائل غير مُعدّة',
  'notice.why.country_not_enabled':'الرسائل النصية غير مفعّلة لهذا البلد','notice.why.rate_limited_recipient':'تم بلوغ الحد اليومي لهذا الرقم',
  'notice.why.rate_limited_sender':'تم بلوغ حدك اليومي للرسائل','notice.why.expired':'قديمة جداً للإرسال','notice.why.invalid_phone':'رقم هاتف غير صالح','notice.why.no_sender_phone':'أضف رقمك في الإعدادات › رقم رسائل التأكيد','notice.why.provider_error':'رفضت خدمة الرسائل الإرسال'
});

/* 12.5.0 : delivery report of the SMS (read from the provider by the server; shown only when the server has a report) */
Object.assign(TR.en, {
  'notice.dl.DELIVERED':'Delivered to the phone','notice.dl.UNDELIVERABLE':'Not delivered',
  'notice.dl.PENDING':'Passed to the provider · waiting for the delivery report','notice.dl.UNKNOWN':'Passed to the provider · no delivery report received'
});
Object.assign(TR.fr, {
  'notice.dl.DELIVERED':'Remis sur le téléphone','notice.dl.UNDELIVERABLE':'Non remis',
  'notice.dl.PENDING':'Transmis au fournisseur · rapport de remise en attente','notice.dl.UNKNOWN':'Transmis au fournisseur · aucun rapport de remise reçu'
});
Object.assign(TR.ar, {
  'notice.dl.DELIVERED':'سُلّمت إلى الهاتف','notice.dl.UNDELIVERABLE':'لم تُسلَّم',
  'notice.dl.PENDING':'سُلّمت إلى المزوّد · بانتظار تقرير التسليم','notice.dl.UNKNOWN':'سُلّمت إلى المزوّد · لم يصل تقرير تسليم'
});

/* 12.5.0 : "make another transfer" (12.6.0: the receipt no longer carries any balance) */
Object.assign(TR.en, { 'receipt.another':'Make another transfer', 'rc.docTitle':'Transaction confirmation', 'rc.pdf':'PDF', 'rc.png':'PNG image', 'rc.copyRef':'Copy ref.', 'rc.pdfL':'Download the receipt as PDF', 'rc.pngL':'Save the receipt as an image (PNG)' });
Object.assign(TR.fr, { 'receipt.another':'Faire un autre transfert', 'rc.docTitle':'Confirmation de transaction', 'rc.pdf':'PDF', 'rc.png':'Image PNG', 'rc.copyRef':'Copier la réf.', 'rc.pdfL':'Télécharger le reçu en PDF', 'rc.pngL':'Enregistrer le reçu en image (PNG)' });
Object.assign(TR.ar, { 'receipt.another':'إجراء تحويل آخر', 'rc.docTitle':'تأكيد المعاملة', 'rc.pdf':'PDF', 'rc.png':'صورة PNG', 'rc.copyRef':'نسخ المرجع', 'rc.pdfL':'تنزيل الإيصال بصيغة PDF', 'rc.pngL':'حفظ الإيصال كصورة PNG' });

/* 12.3.4 : the receipt shows the SENDER'S number ("From"), the same number the recipient sees in the SMS. */
Object.assign(TR.en, { 'receipt.from':'From' });
Object.assign(TR.fr, { 'receipt.from':'De' });
Object.assign(TR.ar, { 'receipt.from':'من' });

/* The sender's number in international form (+968…), taken the way the server takes it for the SMS: the number set in
   Settings › SMS confirmation number, else the profile phone. Returns '' when there is no usable number (nothing is invented). */
function receiptSenderPhone(){
  const prof = Runtime.profile || {};
  const raw = String((Runtime.settings && Runtime.settings.confirmPhone) || prof.phone || '').trim();
  if (!raw) return '';
  let d = raw.replace(/[^\d+]/g, '');
  if (d.indexOf('00') === 0) d = '+' + d.slice(2);
  if (d.charAt(0) !== '+'){
    const c = (typeof COUNTRY_DATA !== 'undefined' && COUNTRY_DATA[prof.country || 'OM']) || null;
    const dial = c && c.dial ? String(c.dial).replace(/\D/g, '') : '';
    const digits = d.replace(/\D/g, '');
    /* already international without the "+": do not add the country code a second time */
    d = (dial && digits.indexOf(dial) === 0 && digits.length >= dial.length + 8) ? digits : dial + digits.replace(/^0+/, '');
  }
  const digits = d.replace(/\D/g, '');
  return (digits.length >= 8 && digits.length <= 15) ? '+' + digits : '';
}

/* A phone transfer has no beneficiary name: the server then stores the number as the name. Do not show it twice. */
function receiptBenName(b){
  if (!b || !b.name) return '';
  const n = String(b.name).trim();
  const nd = n.replace(/\D/g, ''), pd = String(b.phone || '').replace(/\D/g, '');
  return (nd && pd && nd === pd) ? '' : n;
}

/* 12.6.0 : the receipt NEVER shows the remaining balance (no line, no server call, not in the PNG / PDF either). */

/* Reads (never invents) the real state of the message that goes to the recipient. Nothing is shown when no message exists. */
let _rcNoticeLoop = 0;
async function wireReceiptNotice(r){
  if (!document.getElementById('receipt-notice') || !r || !r.transactionId || typeof sb === 'undefined' || !supabaseReady) return;
  const token = ++_rcNoticeLoop;                                       /* a newer receipt screen stops this loop */
  const alive = () => token === _rcNoticeLoop && !!document.getElementById('receipt-notice');
  const read = async () => {
    const { data, error } = await sb.rpc('get_recipient_notice_status', { p_tx: r.transactionId });
    return (error || !Array.isArray(data)) ? null : data;
  };
  const draw = data => {
    const host = document.getElementById('receipt-notice');          /* the user may have left the receipt meanwhile */
    if (!host || !data || !data.length) return;
    const rowHtml = n => {
      const ok = n.status === 'SENT';
      const dl = ok && n.delivery && n.delivery !== 'UNSUPPORTED' ? n.delivery : '';   /* delivery report from the provider (SMS only) */
      const why = n.reason ? ' · ' + t('notice.why.' + n.reason) : '';
      const label = dl ? t('notice.dl.' + dl) + (dl === 'UNDELIVERABLE' ? why : '') : t('notice.st.' + n.status) + why;   /* a refused SMS says why (e.g. no SMS credit) */
      const ico = dl === 'UNDELIVERABLE' ? 'close' : (ok && dl !== 'PENDING') ? 'check' : 'clock';
      const color = dl === 'UNDELIVERABLE' ? 'color:var(--danger)' : (dl === 'DELIVERED' || (ok && !dl)) ? 'color:var(--success)' : '';
      return '<div class="receipt-row"><div class="receipt-row-icon">' + icon(ico, 17) + '</div>' +
        '<span class="receipt-row-label">' + escapeHtml(t(n.channel === 'EMAIL' ? 'notice.email' : 'notice.sms')) + '</span>' +
        '<span class="receipt-row-value" style="font-size:calc(12.5px*var(--ui));' + color + '">' + escapeHtml(label) + '</span></div>';
    };
    /* two groups: the confirmation that goes to the sender (SENDER) and the message that goes to the beneficiary */
    const mine = data.filter(n => n.audience === 'SENDER'), theirs = data.filter(n => n.audience !== 'SENDER');
    const block = (title, rows, first) => rows.length
      ? '<div class="receipt-benef-label" style="margin-bottom:calc(8px*var(--ui));' + (first ? '' : 'margin-top:calc(14px*var(--ui))') + '">' + escapeHtml(t(title)) + '</div>' + rows.map(rowHtml).join('')
      : '';
    host.innerHTML = block('notice.title.sender', mine, true) + block('notice.title', theirs, !mine.length) +
      (data.some(n => n.status === 'SENT' && n.delivery !== 'DELIVERED' && n.delivery !== 'UNDELIVERABLE') ? '<div style="font-size:calc(11.5px*var(--ui));opacity:.7;margin-top:calc(6px*var(--ui));line-height:1.45">' + escapeHtml(t('notice.note')) + '</div>' : '');
    host.style.display = '';
  };
  const unfinished = data => data.some(n => n.status === 'PENDING' || n.status === 'FAILED');
  try {
    let data = await read();
    if (!data || !data.length) return;
    draw(data);
    /* A message still waiting (the first request may have been lost, or the provider was down): ask the server to try again.
       The server decides if it is time (it keeps its own retry schedule) and only the sender of the transaction is accepted. */
    if (unfinished(data) && typeof TransferEngine !== 'undefined' && TransferEngine.flushNotices){
      await TransferEngine.flushNotices(r.transactionId);
      data = (await read()) || data;
      draw(data);
    }
    /* another request may be sending right now: look again a couple of times, then stop (never loops forever) */
    for (let i = 0; i < 2 && data.some(n => n.status === 'SENDING'); i++){
      await new Promise(res => setTimeout(res, 2500));
      if (!alive()) return;
      data = (await read()) || data;
      draw(data);
    }
    /* 12.5.0 : an SMS passed to the provider whose delivery report is not known yet. The server reads the report from the provider
       every minute; look again every 30 s for at most 5 minutes, then stop (the state stays "waiting" / "unknown", never invented). */
    for (let i = 0; i < 10 && data.some(n => n.status === 'SENT' && n.delivery === 'PENDING'); i++){
      await new Promise(res => setTimeout(res, 30000));
      if (!alive()) return;
      data = (await read()) || data;
      draw(data);
    }
  } catch (e) { /* the message state is informative only: the receipt never depends on it */ }
}

/* ============================================================
   12.4.0 — Receipt driven by the REAL status of the transaction.
   success -> green check, pending -> clock (amber), failed -> cross (red). A failed or pending operation is never drawn as a success.
   Every value comes from the transaction / receipt snapshot; a line without data is simply not drawn.
   ============================================================ */
const RC_BADGE_PATH = {
  success: '<path class="rc-k" d="M20 33l9 9 17-19"/>',
  pending: '<path class="rc-k" d="M32 17v16l10 6"/>',
  failed:  '<path class="rc-k" d="M23 23l18 18M41 23L23 41"/>'
};
function rcBadge(state){
  return '<div class="rc-badge st-' + state + '" role="img" aria-label="' + escapeHtml(t('tx.st.' + state)) + '">' +
    '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><circle class="rc-c" cx="32" cy="32" r="29"/>' + RC_BADGE_PATH[state] + '</svg></div>';
}
function rcRow(label, valueHtml, opts){
  opts = opts || {};
  return '<div class="receipt-row' + (opts.cls ? ' ' + opts.cls : '') + '"' + (opts.id ? ' id="' + opts.id + '"' : '') + '>' +
    (opts.ic ? '<span class="w-rc-ic" aria-hidden="true">' + icon(opts.ic, 18) + '</span>' : '') + '<span class="receipt-row-label">' + escapeHtml(label) + '</span>' +
    '<span class="receipt-row-value' + (opts.vcls ? ' ' + opts.vcls : '') + '">' + valueHtml + '</span></div>';
}

function renderReceipt(){
  const snapshot = Runtime.receipts[Runtime.receipts.length - 1];
  if (!snapshot){ R.go('home'); return ''; }
  const tx = snapshot.transactionId ? Runtime.transactions.find(x => x.id === snapshot.transactionId) : null;
  const r = tx ? Object.assign({}, snapshot, {
    reference: tx.reference || snapshot.reference,
    status: tx.status || snapshot.status,
    createdAt: tx.createdAt || snapshot.createdAt,
    amount: tx.amount != null ? tx.amount : snapshot.amount,
    currency: tx.currency || snapshot.currency,
    fee: tx.fee != null ? tx.fee : snapshot.fee,
    vat: tx.vat != null ? tx.vat : snapshot.vat,
    total: tx.total != null ? tx.total : snapshot.total,
    asset: tx.asset || snapshot.asset,
    network: tx.network || snapshot.network,
    destinationAmount: tx.destinationAmount != null ? tx.destinationAmount : snapshot.destinationAmount,
    destinationCurrency: tx.destinationCurrency || snapshot.destinationCurrency,
    exchangeRate: tx.exchangeRate || snapshot.exchangeRate,
    beneficiary: tx.beneficiary || snapshot.beneficiary,
    direction: tx.direction || snapshot.direction,
    kind: tx.kind || snapshot.kind
  }) : snapshot;
  const state = txState(r.status);                 /* the REAL status decides the whole screen */
  const isIn = r.direction === 'IN';
  const isCrypto = !!r.asset;
  const kindStr = String(r.kind || r.type || '').toUpperCase();
  const isTransfer = !isCrypto || /SEND|TRANSFER|TO_BANK/.test(kindStr);
  const country = r.beneficiary && r.beneficiary.country ? COUNTRY_DATA[r.beneficiary.country] : null;
  const cName = country ? (country[LANG] || country.en) : (r.beneficiary && r.beneficiary.networkName) ? r.beneficiary.networkName : (r.network || '—');
  const benName = receiptBenName(r.beneficiary);
  const masked = benName ? ContactsEngine.mask(benName) : '';
  const amtFmt = isCrypto ? CurrencyEngine.formatCrypto(r.amount, r.asset) : CurrencyEngine.format(r.amount, r.currency || 'OMR');
  const costInOMR = !!(r.costOMR && isCrypto);   /* crypto BUY: fee and total are paid in OMR */
  const feeFmt = (isCrypto && !costInOMR) ? CurrencyEngine.formatCrypto(r.fee || 0, r.asset) : CurrencyEngine.format(r.fee || 0, costInOMR ? 'OMR' : (r.currency || 'OMR'));
  const vatFmt = r.vat ? CurrencyEngine.format(r.vat, r.currency || 'OMR') : null;
  const totalFmt = (isCrypto && !costInOMR) ? CurrencyEngine.formatCrypto(r.total, r.asset) : CurrencyEngine.format(r.total, costInOMR ? 'OMR' : (r.currency || 'OMR'));
  /* Oman (OMR → OMR): nothing is converted, so no "recipient receives" line and no rate. Orange Money (OMR → XOF): both amounts are shown. */
  const hasCost = isCrypto || !!r.fee || !!r.vat || (r.total != null && Math.abs(Number(r.total) - Number(r.amount)) > 0.0005);
  const sameCur = !!(r.destinationCurrency && r.destinationCurrency === (r.currency || 'OMR'));
  const destFmt = (r.destinationAmount != null && !sameCur) ? CurrencyEngine.format(r.destinationAmount, r.destinationCurrency || (country ? country.cur : 'OMR')) : null;
  const rateTxt = (r.exchangeRate && r.destinationCurrency && !sameCur) ? ('1 ' + (r.currency || 'OMR') + ' = ' + Number(r.exchangeRate).toFixed(4) + ' ' + r.destinationCurrency) : '';
  const fromPhone = (isCrypto || isIn) ? '' : receiptSenderPhone();
  const title = state === 'failed' ? t('receipt.failed_title') : state === 'pending' ? t('receipt.pending_title2')
    : isIn ? t('receipt.received_title') : isTransfer ? t('success.title') : t('receipt.done_title');
  const sub = state === 'failed' ? t('receipt.failed_sub') : state === 'pending' ? t('receipt.pending_sub2') : '';
  const statusTxt = state === 'success' ? t('receipt.ok') : state === 'failed' ? t('tx.st.failed') : t('receipt.pending_status');
  const eyebrow = opLabel(r);
  const partyLabel = isIn ? t('receipt.sender') : t('receipt.beneficiary');
  const ref = dispId(String(r.reference || r.id || ''));
  const txId = dispId(String(r.transactionId || r.id || ''));
  window.__YOR_LAST_RECEIPT__ = r;
  window.__YOR_LAST_RECEIPT_VIEW__ = { amtFmt, feeFmt, vatFmt, totalFmt, hasCost, destFmt, fromPhone, date: fmtDate(r.createdAt), time: fmtTime(r.createdAt),
    statusTxt, state, title, sub, eyebrow, isIn, partyLabel,
    who: (r.beneficiary && (benName || r.beneficiary.phone || dispId(r.beneficiary.yorId))) || (country ? (country[LANG] || country.en) : (r.network || '')),
    rate: rateTxt };

  /* amounts: a failed operation draws no "total debited" line (it would claim a debit that did not happen) */
  let rows = '';
  if (fromPhone) rows += rcRow(t('receipt.from'), escapeHtml(typeof formatPhoneIntl === 'function' ? formatPhoneIntl(fromPhone) : fromPhone), { id: 'receipt-from', vcls: 'ltr', ic: 'user' });
  if (!isIn && !isCrypto) rows += rcRow(t('receipt.paidFrom'), escapeHtml(t('receipt.paidFromVal') + ' · ' + (r.currency || 'OMR')), { ic: 'cards' });
  rows += rcRow(t(isIn ? 'receipt.amountReceived' : 'receipt.amountSent'), moneyHtml(amtFmt), { vcls: 'ltr', cls: 'w-amt', ic: 'wallet' });
  if (destFmt) rows += rcRow(t('transfer.receiving'), escapeHtml(destFmt), { vcls: 'ltr acc', ic: 'swap' });
  if (rateTxt) rows += rcRow(t('transfer.rate'), escapeHtml(rateTxt), { vcls: 'ltr sm', ic: 'percent' });
  if (!isIn && state !== 'failed'){
    if (r.fee) rows += rcRow(t('receipt.fees'), moneyHtml(feeFmt), { vcls: 'ltr', ic: 'doc' });
    if (vatFmt) rows += rcRow(t('receipt.vat'), escapeHtml(vatFmt), { vcls: 'ltr', ic: 'doc' });
    /* 12.12.0: no fees on transfers -> "total debited" would repeat the amount; it is drawn only when it differs (older operations, crypto) */
    if (hasCost) rows += rcRow(t('receipt.totalDebit'), moneyHtml(totalFmt), { cls: 'total', vcls: 'ltr', ic: 'wallet' });
  }
  /* "Make another transfer": a fiat transfer goes back to the start of the transfer flow, a crypto send to the crypto send flow; never for an incoming operation */
  const anotherNav = '';                       /* 14.0.0: transfers and the old crypto send are retired: a receipt offers no "send again" */
  const copyBtn = (val) => '<button type="button" class="rc-copy" data-action="copy-ref" data-copy="' + escapeHtml(val) + '" aria-label="' + escapeHtml(t('receipt.copy_ref')) + '">' + icon('copy', 14) + '</button>';
  const statement =
    '<div class="receipt-statement">' +
      '<div class="receipt-line">' + '<span class="w-rc-ic" aria-hidden="true">' + icon('cal', 18) + '</span>' + '<span class="receipt-line-label">' + t('receipt.date') + '</span><span class="receipt-line-value">' + escapeHtml(fmtDate(r.createdAt)) + '</span></div>' +
      '<div class="receipt-line">' + '<span class="w-rc-ic" aria-hidden="true">' + icon('clock', 18) + '</span>' + '<span class="receipt-line-label">' + t('receipt.hour') + '</span><span class="receipt-line-value">' + escapeHtml(fmtTime(r.createdAt)) + '</span></div>' +
      '<div class="receipt-line">' + '<span class="w-rc-ic" aria-hidden="true">' + icon('shield', 18) + '</span>' + '<span class="receipt-line-label">' + t('receipt.status') + '</span><span class="receipt-line-value">' + statusPill(state, true, statusTxt) + '</span></div>' +
      '<div class="receipt-line">' + '<span class="w-rc-ic" aria-hidden="true">' + icon('doc', 18) + '</span>' + '<span class="receipt-line-label">' + t('receipt.reference') + '</span><span class="receipt-line-value ltr mono" id="receipt-ref">' + escapeHtml(ref) + '</span>' + (ref ? copyBtn(ref) : '') + '</div>' +
      (txId && txId !== ref ? '<div class="receipt-line"><span class="receipt-line-label">' + t('receipt.id') + '</span><span class="receipt-line-value ltr mono sm">' + escapeHtml(txId) + '</span>' + copyBtn(txId) + '</div>' : '') +
    '</div>';

  /* 17.7.0 — maquette DYT, écran 06 : retour · « Reçu d'opération » · partage ; grand ✓ + pastille d'état ; montant ; découpe pointillée ;
     type, référence copiable, montant payé, taux, frais, date (heure de Mascate) ; « Télécharger le PDF » + « Partager ». Tout vient du VRAI statut et des vraies données. */
  /* 18.1.0 guide §3 : rial omanais en texte — « ر.ع. » en arabe, « OMR » en latin (pas de glyphe) */
  const dytM = v => { const h = escapeHtml(String(v == null ? '' : v)); return LANG === 'ar' && /OMR/.test(h) ? '<bdi dir="rtl">' + h.replace(/\s*OMR\s*/, ' ').trim() + ' ر.ع.</bdi>' : h; };
  const stLbl = state === 'success' ? t('dyt.stOk') : state === 'failed' ? t('dyt.stKo') : t('dyt.stWait');
  let when = '';
  try { const d0 = new Date(r.createdAt);
    when = d0.toLocaleDateString(LANG === 'ar' ? 'ar-OM-u-nu-latn' : LANG === 'fr' ? 'fr-FR' : 'en-GB', { timeZone:'Asia/Muscat', day:'numeric', month: LANG === 'ar' ? 'long' : 'short', year:'numeric' }) +
      (LANG === 'ar' ? '، ' : ', ') + d0.toLocaleTimeString('en-GB', { timeZone:'Asia/Muscat', hour:'2-digit', minute:'2-digit', hour12:false }) + ' ' + t('dyt.muscat'); } catch(e){ when = fmtDate(r.createdAt) + ' ' + fmtTime(r.createdAt); }
  const paidFmt = (!isIn && state !== 'failed' && hasCost) ? totalFmt : amtFmt;
  const tail = v => String(v || '').replace(/[^0-9A-Za-z]/g, '').slice(-2);           /* masked as in the board: « DYT •••• 81 » */
  const partyVal = r.beneficiary && r.beneficiary.yorId ? 'DYT •••• ' + tail(r.beneficiary.yorId) : (r.beneficiary && r.beneficiary.phone ? '•••• ' + tail(r.beneficiary.phone) : '');
  /* 18.2.0 — the owner's « Reçu et e-mail de confirmation » model (in the app): logo tile + « Reçu d'opération » + status chip ; type ; large amount with the unit
     in chartreuse ; date « 28 nov. 2026 à 14:30 · UTC+04:00 » ; dashed tear ; Référence · Montant débité · Frais · Destinataire ; « Imprimer / enregistrer » + « Copier la référence ».
     Everything comes from the REAL status and data; the model's « Spécimen » line never appears in the app. */
  const amtParts = v => { const raw = String(v == null ? '' : v).trim(), m = /^([+\-−]?\d(?:[\d.,\s  ]*\d)?)\s*(\D.*)?$/.exec(raw);
    const unit = m && m[2] ? (LANG === 'ar' && m[2] === 'OMR' ? 'ر.ع.' : m[2]) : '';
    return m ? { n: m[1].trim(), u: unit } : { n: raw, u: '' }; };
  let when2 = '';
  try { const d0 = new Date(r.createdAt), loc = LANG === 'ar' ? 'ar-OM-u-nu-latn' : LANG === 'fr' ? 'fr-FR' : 'en-GB';
    const day = d0.toLocaleDateString(loc, { timeZone: 'Asia/Muscat', day: 'numeric', month: LANG === 'ar' ? 'long' : 'short', year: 'numeric' });
    const hm = d0.toLocaleTimeString('en-GB', { timeZone: 'Asia/Muscat', hour: '2-digit', minute: '2-digit', hour12: false });
    when2 = day + (LANG === 'fr' ? ' à ' : LANG === 'ar' ? '، ' : ' at ') + hm + ' · UTC+04:00'; } catch(e){ when2 = when; }
  const A = amtParts(amtFmt);
  let rows2 = '';
  if (ref) rows2 += '<div class="receipt-row rc-ref-row"><span class="receipt-row-label">' + escapeHtml(t('dyt.ref')) + '</span><span class="receipt-row-value"><b class="ltr num" id="receipt-ref">' + escapeHtml(ref) + '</b></span></div>';
  rows2 += rcRow(isIn ? t('rc2.credited') : t('rc2.debited'), '<span class="ltr num">' + dytM(paidFmt) + '</span>', { cls: 'w-amt' });
  if (rateTxt) rows2 += rcRow(t('dyt.rate'), '<span class="ltr num">' + escapeHtml(rateTxt) + '</span>');
  if (!isIn) rows2 += rcRow(t('dyt.fees'), '<span class="ltr num">' + dytM(feeFmt) + '</span>');
  if (partyVal) rows2 += rcRow(isIn ? t('dyt.from') : t('dyt.to'), '<span class="ltr num">' + escapeHtml(String(partyVal)) + '</span>');
  const chipIc = state === 'success' ? icon('check', 14) : state === 'failed' ? icon('close', 14) : '';
  return '<div class="receipt-view rc rc-' + state + ' dyt-rc rc2">' +
    '<div class="receipt-head w-rc-head" data-title="' + escapeHtml(t('dyt.receipt')) + '"><button class="w-sq" data-action="done" aria-label="' + escapeHtml(t('receipt.back_home')) + '"><span class="dir-flip" style="display:inline-flex">' + icon('back', 20) + '</span></button></div>' +
    '<section class="rc-sheet receipt-panel w-ticket rc2-card">' +
      '<div class="receipt-hero rc2-top">' +
        '<div class="rc2-head"><img class="rc2-logo" src="assets/icons/dyt-icone-192.png" alt="" width="36" height="36"><b class="rc2-title">' + escapeHtml(t('dyt.receipt')) + '</b>' +
          '<span class="dyt-st dyt-st-' + state + '">' + chipIc + escapeHtml(stLbl) + '</span></div>' +
        (eyebrow ? '<div class="rc-eyebrow rc2-type">' + escapeHtml(eyebrow) + '</div>' : '') +
        '<div class="rc-amt rc2-amt ltr num"><span class="rc2-n">' + (isIn && state === 'success' ? '+' : '') + escapeHtml(A.n) + '</span>' + (A.u ? '<span class="rc2-u"' + (LANG === 'ar' && A.u === 'ر.ع.' ? ' dir="rtl"' : '') + '>' + escapeHtml(A.u) + '</span>' : '') + '</div>' +
        (destFmt ? '<div class="rc-dest ltr">≈ ' + escapeHtml(destFmt) + '</div>' : '') +
        '<div class="rc2-when"><bdi>' + escapeHtml(when2) + '</bdi></div>' +
        (sub ? '<div class="receipt-sub">' + escapeHtml(sub) + '</div>' : '') +
      '</div>' +
      '<div class="rc-tear" aria-hidden="true"></div>' +
      '<div class="rc-rows">' + rows2 + '</div>' +
      '<div class="dyt-rc-acts rc2-acts">' +
        (state === 'success' ? '<button class="btn btn-primary" data-action="download-pdf">' + escapeHtml(t('rc2.print')) + '</button>' : '') +
        (ref ? '<button class="rc2-copy" data-action="copy-ref" data-copy="' + escapeHtml(ref) + '">' + escapeHtml(t('rc2.copy')) + '</button>' : '') +
      '</div>' +
    '</section>' +
    '<div class="rc-sheet receipt-panel rc-notice" id="receipt-notice" style="display:none" aria-live="polite"></div>' +
  '</div>';
}
