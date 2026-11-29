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
/* 19.1.2: the name saved for this number in the address book (the administrator's « Crédit » screen), '' when none */
function receiptSavedName(topupPhone){
  const c = topupPhone ? ContactsEngine.byExactNumber(topupPhone) : null;
  return c ? String(c.name || c.fullName || '').trim() : '';
}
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
    topupPhone: tx.topupPhone || snapshot.topupPhone,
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
  const savedName = receiptSavedName(r.topupPhone);
  const benName = savedName || receiptBenName(r.beneficiary);
  const masked = benName ? ContactsEngine.mask(benName) : '';
  const topupNumber = (r.topupPhone && !isIn) ? formatPhoneIntl(String(r.topupPhone)) : '';       /* « +968 7934 0117 » */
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
    rate: rateTxt, number: topupNumber };

  const dytM = v => { const h = escapeHtml(String(v == null ? '' : v)); return LANG === 'ar' && /OMR/.test(h) ? '<bdi dir="rtl">' + h.replace(/\s*OMR\s*/, ' ').trim() + ' ر.ع.</bdi>' : h; };
  const paidFmt = (!isIn && state !== 'failed' && hasCost) ? totalFmt : amtFmt;
  const tail = v => String(v || '').replace(/[^0-9A-Za-z]/g, '').slice(-2);           /* masked as in the board: « DYT •••• 81 » */
  /* 19.1.2: a credit transfer shows the name saved for its number EXACTLY as saved (e.g. « MOHA#############EDRA ») */
  const partyVal = savedName ? savedName
    : (r.beneficiary && r.beneficiary.yorId ? 'DYT •••• ' + tail(r.beneficiary.yorId) : (r.beneficiary && r.beneficiary.phone ? '•••• ' + tail(r.beneficiary.phone) : ''));
  /* 19.1.0 — DYT board, screen 06, pixel for pixel (css/dyt-mq.css): back · « Reçu d'opération » · share ; big ✓ + status chip ; signed amount ; one muted line ;
     dashed tear ; Type · Référence (copy) · Montant payé · Taux · Frais · Date (Muscat time) ; « Télécharger le PDF » + « Partager ».
     Everything comes from the REAL status and data: a pending or refused operation never shows the green ✓ (clock / cross, its own chip).
     The board's « Spécimen » line never appears in the app. Coins keep their official logos (owner's only exception; none on this screen). */
  const I = '!important', ok = state === 'success', ko = state === 'failed', S2 = ok ? '' : ko ? ' mq-ko' : ' mq-wait';
  const sw = (tx && tx.swap) || r.swap || null, isSwap = kindStr === 'CRYPTO_SWAP' && !!(sw && sw.to_asset);
  const fA = isSwap ? (sw.from_asset || r.asset) : r.asset;
  const big = isSwap ? (ok ? '+' : '') + mqQty(sw.to_amount, sw.to_asset)
    : isCrypto ? (ok && isIn ? '+' : '') + mqQty(r.amount, r.asset)
    : (ok && isIn ? '+' : '') + amtFmt;
  const line = isSwap ? mqT('swapLineX').replace('{a}', String(fA || '').toUpperCase()).replace('{b}', String(sw.to_asset).toUpperCase())
    : (eyebrow || '') + ((topupNumber || partyVal) ? ' · ' + (topupNumber ? (LANG === 'ar' ? '\u2066' + topupNumber + '\u2069' : topupNumber) : partyVal) : '');   /* Arabic: the « +968 … » number stays left-to-right */
  const row = (k, vHtml) => '<div><span>' + escapeHtml(k) + '</span>' + vHtml + '</div>';
  const numV = v => '<span class="mq-num">' + v + '</span>';
  let rows3 = row(mqT('type'), '<span>' + escapeHtml(isSwap ? mqT('typeVal') : (eyebrow || '—')) + '</span>');
  if (ref) rows3 += row(mqT('ref'), '<span class="mq-row" role="button" tabindex="0" data-action="copy-ref" data-copy="' + escapeHtml(ref) + '" aria-label="' + escapeHtml(t('receipt.copy_ref')) + '" style="gap:6px' + I + '">' +
    '<span class="mq-num" id="receipt-ref">' + escapeHtml(ref) + '</span>' + mqI('copy', '', 'width:15px' + I + ';height:15px' + I + ';color:var(--accent)' + I) + '</span>');
  if (isSwap) rows3 += row(mqT('paid'), numV(escapeHtml(mqQty(sw.from_amount != null ? sw.from_amount : r.amount, fA))));
  else if (isIn) rows3 += row(t('rc2.credited'), numV(isCrypto ? escapeHtml(mqQty(r.amount, r.asset)) : dytM(amtFmt)));
  else rows3 += row(mqT('paid'), numV(isCrypto ? escapeHtml(mqQty(hasCost && !ko ? r.total : r.amount, r.asset)) : dytM(paidFmt)));
  const rate = isSwap ? mqRate(sw) : rateTxt;
  if (rate) rows3 += row(mqT('rate'), numV(escapeHtml(rate)));
  if (isSwap) rows3 += row(mqT('fees'), numV(escapeHtml(mqQty(r.fee || 0, fA))));
  else if (!isIn) rows3 += row(mqT('fees'), numV(isCrypto ? escapeHtml(mqQty(r.fee || 0, r.asset)) : dytM(feeFmt)));
  if (!isSwap && partyVal) rows3 += row(t(isIn ? 'dyt.from' : 'dyt.to'), savedName ? '<span class="mq-num mq-wrap">' + escapeHtml(partyVal) + '</span>' : numV(escapeHtml(partyVal)));
  /* 19.2.2 (owner, Khedmah Pay receipt as model): a credit transfer shows the recipient's NUMBER next to the name saved for it */
  if (!isSwap && !isIn && topupNumber) rows3 += row(t('dyt.number'), numV(escapeHtml(topupNumber)));
  rows3 += row(mqT('date'), '<span>' + escapeHtml(mqWhen(r.createdAt)) + '</span>');
  const chip = ok ? '<span class="mq-chip mq-chip-ok">' + escapeHtml(mqT('confirmed')) + '</span>'
    : ko ? '<span class="mq-chip mq-chip-down">' + escapeHtml(t('dyt.stKo')) + '</span>' : '<span class="mq-chip mq-chip-acc">' + escapeHtml(t('dyt.stWait')) + '</span>';
  return '<div class="mq mq-nobar"><div class="mq-body screen-body">' +
    '<div class="mq-topnav"><button type="button" class="mq-iconbtn" data-action="done" aria-label="' + escapeHtml(t('receipt.back_home')) + '">' + mqI('back', 'flip') + '</button>' +
      '<b style="font-size:17px' + I + '">' + escapeHtml(mqT('receipt')) + '</b>' +
      '<button type="button" class="mq-iconbtn" data-action="share-receipt" aria-label="' + escapeHtml(mqT('share')) + '">' + mqI('share') + '</button></div>' +
    '<div class="mq-card mq-receipt' + S2 + '" aria-live="polite">' +
      '<div class="mq-head">' +
        '<div class="mq-okbig' + S2 + '" role="img" aria-label="' + escapeHtml(statusTxt) + '">' + mqI(ok ? 'check' : ko ? 'x' : 'clock') + '</div>' + chip +
        '<div class="mq-amt"><span class="mq-num">' + (isCrypto || isSwap ? escapeHtml(big) : dytM(big)) + '</span></div>' +
        (line ? '<p class="mq-small" style="color:var(--muted)' + I + '">' + escapeHtml(line) + '</p>' : '') +
        (sub ? '<p class="mq-small" style="color:var(--muted)' + I + ';margin-top:6px' + I + '">' + escapeHtml(sub) + '</p>' : '') +
      '</div>' +
      '<div class="mq-tear" aria-hidden="true"></div>' +
      '<div class="mq-rows">' + rows3 + '</div>' +
    '</div>' +
    '<div class="mq-cta2" style="margin-top:14px' + I + '">' +
      '<button type="button" class="mq-btn mq-btn-primary" data-action="download-pdf">' + mqI('file') + '<span>' + escapeHtml(mqT('pdf')) + '</span></button>' +
      '<button type="button" class="mq-btn mq-btn-ghost" data-action="share-receipt">' + mqI('share') + '<span>' + escapeHtml(mqT('share')) + '</span></button>' +
    '</div>' +
    '<div id="receipt-notice" class="mq-card" style="display:none;margin-top:14px' + I + ';padding:14px 16px' + I + '" aria-live="polite"></div>' +
  '</div></div>';
}
