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
Object.assign(TR.en, { 'receipt.another':'Make another transfer', 'rc.docTitle':'Transaction confirmation', 'rc.pdf':'PDF', 'rc.png':'PNG image', 'rc.copyRef':'Copy ref.', 'rc.pdfL':'Download the receipt as PDF', 'rc.pdfSaved':'PDF receipt saved', 'rc.pdfRef':'The PDF needs the bank reference', 'rc.pngL':'Save the receipt as an image (PNG)' });
Object.assign(TR.fr, { 'receipt.another':'Faire un autre transfert', 'rc.docTitle':'Confirmation de transaction', 'rc.pdf':'PDF', 'rc.png':'Image PNG', 'rc.copyRef':'Copier la réf.', 'rc.pdfL':'Télécharger le reçu en PDF', 'rc.pdfSaved':'Reçu PDF enregistré', 'rc.pdfRef':'Le PDF demande la référence de la banque', 'rc.pngL':'Enregistrer le reçu en image (PNG)' });
Object.assign(TR.ar, { 'receipt.another':'إجراء تحويل آخر', 'rc.docTitle':'تأكيد المعاملة', 'rc.pdf':'PDF', 'rc.png':'صورة PNG', 'rc.copyRef':'نسخ المرجع', 'rc.pdfL':'تنزيل الإيصال بصيغة PDF', 'rc.pdfSaved':'تم حفظ الإيصال بصيغة PDF', 'rc.pdfRef':'يتطلب ملف PDF مرجع البنك', 'rc.pngL':'حفظ الإيصال كصورة PNG' });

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
  return c ? maskName(String(c.name || c.fullName || '').trim()) : '';   /* 20.1.1.23: names hidden */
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
  try {
    let data = await read();
    if (!data || !data.length) return;
    draw(data);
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

/* ============================================================
   19.3.0 — THE RECEIPT OF THE KIT (brand/dyt-kit, delivered by the owner 30/11/2026): js/screens/dyt-receipt.js + css/dyt-receipt.css, fed with the REAL data.
   - the status shown is the server's (txState): « Confirmé » only once the server confirmed it, never before ; a line without data is not drawn ; nothing is invented
     (no default refusal reason, no USD value that cannot be known, no time that does not exist) ;
   - users only ever see « En cours » (never who decides) — the kit's wording already says « vérification », not who checks ;
   - the QR of the ticket is https://y.amvora.workers.dev/#/receipt/<ref> : that link (also the e-mail button) opens THIS receipt for the person signed in to that account ;
   - animation: once per opening (from the history, right after a confirmation, when the status changes live) ; never again on a re-render ; reduced motion = final state.
   ============================================================ */
Object.assign(TR.en, { 'rcx.goneT':'Receipt not found', 'rcx.goneD':'This receipt is not in the account you are signed in to. Sign in with the account that made the operation, or open it from your Activity.', 'rcx.goneB':'Back to Home' });
Object.assign(TR.fr, { 'rcx.goneT':'Reçu introuvable', 'rcx.goneD':'Ce reçu n’est pas dans le compte auquel vous êtes connecté. Connectez-vous avec le compte qui a fait l’opération, ou ouvrez-le depuis l’Activité.', 'rcx.goneB':'Retour à l’accueil' });
Object.assign(TR.ar, { 'rcx.goneT':'الإيصال غير موجود', 'rcx.goneD':'هذا الإيصال ليس في الحساب المتصل به. سجّل الدخول بالحساب الذي أجرى العملية، أو افتحه من النشاط.', 'rcx.goneB':'العودة إلى الرئيسية' });
const RCX = { sel: null, shown: '', status: '', poll: 0, qr: null, cur: null, detail: {} };
const rcTheme = () => (document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
/* decimals of the kit: OMR 3, BTC 5, ETH 4, USDT / USDC / XRP 2 ; a very small amount gets enough decimals to show something */
function rcDec(asset, n){
  const a = String(asset || '').toUpperCase(), v = Math.abs(Number(n) || 0);
  if (a === 'OMR') return 3;
  const base = ({ BTC: 5, ETH: 4, LTC: 4, SOL: 3, BNB: 3, USDT: 2, USDC: 2, XRP: 2 })[a];
  if (base == null) return 2;
  return v > 0 && v < Math.pow(10, -base) ? Math.min(8, Math.ceil(-Math.log10(v)) + 1) : base;
}
/* USD value, only when it can be known: stable coins and the pegged currencies always ; any other coin only while its price is today's (≤ 48 h old) */
function rcUsd(amount, asset, atMs){
  const a = String(asset || '').toUpperCase(), n = Number(amount);
  if (!isFinite(n)) return null;
  if (a === 'USDT' || a === 'USDC') return n;
  try {
    if (typeof OMX_FIAT_USD !== 'undefined' && OMX_FIAT_USD[a]) return n * OMX_FIAT_USD[a];
    if (atMs && Date.now() - atMs > 48 * 3600e3) return null;
    const k = typeof OMXMarket !== 'undefined' ? OMXMarket.get(a) : null;
    return k && k.price > 0 ? n * k.price : null;
  } catch(e){ return null; }
}
const rcStatusOf = st => { if (String(st || '').toUpperCase() === 'PAID') return 'confirmed'; const s = txState(st); return s === 'success' ? 'confirmed' : s === 'failed' ? 'failed' : 'pending'; };
const rcNet = n => { const x = typeof OMX_NETWORKS !== 'undefined' ? OMX_NETWORKS[n] : null; return x ? x.name + (x.std ? ' (' + x.std + ')' : '') : (n || ''); };
/* the server shows the IBAN's first and last four signs only ; an account number: its last four */
const rcMask = v => { const s = String(v || '').replace(/\s+/g, ''); if (!s) return ''; return s.length > 10 ? s.slice(0, 4) + ' •••• •••• ' + s.slice(-4) : '•••• ' + s.slice(-4); };

/* the reason the server gave when it refused an operation (read from the person's own notifications: never invented) */
function rcReason(r){
  try {
    const id = r.transactionId || r.id;
    const n = (Runtime.notifications || []).find(x => x.transactionId === id && x.data && x.data.reason);
    return n ? String(n.data.reason) : '';
  } catch(e){ return ''; }
}

/* 20.1.1.42 — swaps made before meta.swap existed (admin_omr_to_usdt, 06/12/2026): the database kept only from / to / toAmount / toNetwork, which readTransactions
   spreads onto the operation. Used only when the row has no meta.swap; nothing else is invented (price = received / paid, as below). */
function rcLegacySwap(r){
  if (!r) return null;
  const from = String(r.from || '').toUpperCase(), to = String(r.to || '').toUpperCase(), toAmt = Number(r.toAmount);
  return from && to && toAmt > 0 ? { from_asset: from, from_amount: Number(r.amount), to_asset: to, to_amount: toAmt, to_network: r.toNetwork || null } : null;
}

/* a receipt (snapshot + live transaction row) → the data of the kit's component ; null when there is nothing to show */
function rcOperation(r, tx){
  if (!r) return null;
  const kind = String(r.kind || r.type || '').toUpperCase();
  const status = r.__status || rcStatusOf(r.status);
  const created = Number(r.createdAt) || Date.now();
  /* a receipt opened from the list or by link merges only a fixed set of fields of the row (rcResolve), so from / to / toAmount live on the row itself (tx), not on r */
  const sw = (tx && tx.swap) || r.swap || (kind === 'CRYPTO_SWAP' ? (rcLegacySwap(r) || rcLegacySwap(tx)) : null);
  const bn = r.beneficiary || {};
  const asset = String(r.asset || r.currency || 'OMR').toUpperCase();
  const dir = r.direction === 'IN' ? 'in' : 'out';
  const amount = Number(r.amount);
  const base = { status, ref: dispId(String(r.reference || r.transactionId || r.id || '')), times: [created, created, r.confirmedAt || (status === 'confirmed' ? created : null)] };
  /* 20.1.1.50 (propriétaire, 18/12/2026) : plus d'équivalent en dollars sur un reçu en rial */
  const fiat = (v, a) => { if (String(a || '').toUpperCase() === 'OMR') return undefined; const u = rcUsd(v, a, created); return u == null ? undefined : u; };
  const reason = status === 'failed' ? (r.reason || rcReason(r)) : '';
  let op;
  if (r.__op) op = Object.assign({}, r.__op);                                    /* built by the caller (withdrawals) */
  else if ((kind === 'CRYPTO_SWAP' && sw) || (sw && sw.to_asset)){            /* a swap row with no detail at all (very old, empty meta) falls through to the plain receipts below instead of throwing */
    const fromA = String(sw.from_asset || asset).toUpperCase(), toA = String(sw.to_asset).toUpperCase();
    const fromAmt = Number(sw.from_amount != null ? sw.from_amount : amount), toAmt = Number(sw.to_amount);
    const p = Number(sw.price) > 0 ? Number(sw.price) : (fromAmt > 0 && toAmt > 0 ? toAmt / fromAmt : 0);
    op = { type: 'swap', direction: 'in', amount: toAmt, asset: toA, decimals: rcDec(toA, toAmt), pay: { amount: fromAmt, asset: fromA, decimals: rcDec(fromA, fromAmt) },
      fee: Number(r.fee) || 0, feeAsset: fromA, feeDec: rcDec(fromA, r.fee),
      fiat: sw.usd_value > 0 ? Number(sw.usd_value) : fiat(fromAmt, fromA) };
    if (p > 0){ const big = p >= 1; op.priceBase = big ? fromA : toA; op.priceAsset = big ? toA : fromA; op.price = big ? p : 1 / p; op.priceDec = rcDec(op.priceAsset, op.price); }
  } else if (kind === 'CREDIT_TOPUP'){
    const tp = (tx && tx.topup) || r.topup || {};
    const phone = r.topupPhone || tp.phone || '';
    op = { type: 'topup', direction: 'out', amount, asset: 'OMR', decimals: 3, fiat: fiat(amount, 'OMR'),
      operator: tp.operatorName || String(bn.name || '').split(' · ')[0] || '', number: phone ? formatPhoneIntl(String(phone)) : '', name: receiptSavedName(phone), tid: tp.tid || '' };
  } else if (kind === 'VAULT_IN' && r.flow === 'USB_KEY'){                  /* 20.1.1.83 : du solde vers la clé USB */
    op = { type: 'send', direction: 'out', amount, asset, decimals: rcDec(asset, amount), fiat: fiat(amount, asset), fee: 0, feeAsset: asset, feeDec: 0,
      recipient: { name: [t('uk.t'), String(r.usbLabel || bn.name || '')].filter(Boolean).join(' · '), id: '' } };
  } else if (r.flow === 'CRYPTO_WITHDRAWAL' || kind === 'CRYPTO_WITHDRAWAL' || (kind === 'CRYPTO_SEND' && r.address)){      /* 20.1.1.103 : lu AVANT l'envoi entre membres (le serveur écrit un retrait crypto sous « CRYPTO_SEND ») : son lien ouvrait un reçu « Envoi » */
    op = { type: 'withdraw_crypto', direction: 'out', amount, asset, decimals: rcDec(asset, amount), fiat: fiat(amount, asset), fee: Number(r.networkFee || r.fee) || 0, feeAsset: asset,
      network: rcNet(r.network), to: r.address || '', hash: r.tx_hash || '' };
  } else if (/^(CRYPTO_SEND|CRYPTO_TRANSFER)$/.test(kind) || (r.type === 'CRYPTO_SEND')){
    if (dir === 'out') op = { type: 'send', direction: 'out', amount, asset, decimals: rcDec(asset, amount), fiat: fiat(amount, asset), fee: Number(r.fee) || 0, feeAsset: asset, feeDec: rcDec(asset, r.fee),
      recipient: (bn.name || bn.yorId) ? { name: bn.name || dispId(bn.yorId), id: bn.yorId ? dispId(bn.yorId) : '' } : null };
    else op = { type: 'credit', direction: 'in', amount, asset, decimals: rcDec(asset, amount), fiat: fiat(amount, asset), typeLabel: opLabel(r),
      source: [bn.name, bn.yorId && bn.name !== dispId(bn.yorId) ? dispId(bn.yorId) : ''].filter(Boolean).join(' · ') };
  } else if (/^(BANK_WITHDRAWAL)$/.test(kind)){
    op = { type: 'withdraw_bank', direction: 'out', amount, asset: 'OMR', decimals: 3, fiat: fiat(amount, 'OMR'), fee: Number(r.fee) || 0, feeAsset: 'OMR' };
  } else if (kind === 'FIAT_EXTERNAL' && r.flow === 'SERVICE'){      /* 20.1.1.19: a service confirmed by the administrator — a bill is a bill, mobile money a transfer to a number, a gift card a card */
    const sName = String(r.serviceName || r.operator || ''), ph = p => p ? formatPhoneIntl(/^968/.test(String(p)) ? String(p) : '+' + String(p).replace(/^\+/, '')) : '';
    const sBase = { direction: 'out', amount, asset, decimals: rcDec(asset, amount), fiat: fiat(amount, asset) };
    if (r.serviceKind === 'MOBILE_MONEY') op = Object.assign(sBase, { type: 'transfer', fee: 0, feeAsset: asset, name: String(r.recipientName || ''), number: ph(bn.phone || r.phone), service: sName });
    else if (r.serviceKind === 'GIFT_CARD') op = Object.assign(sBase, { type: 'gift', operator: sName, card: String(r.detail || bn.account || '') });
    else op = Object.assign(sBase, { type: 'bill', operator: sName, number: bn.phone || r.phone ? ph(bn.phone || r.phone) : String(bn.account || r.accountRef || '') });
  } else if (kind === 'FIAT_EXTERNAL' && (r.flow === 'ADMIN_BILL' || r.billReference)){      /* 20.0.4: a bill, not a transfer (the administrator's payment to an operator) */
    const opName = ({ OMANTEL: 'Omantel', OOREDOO: 'Ooredoo', VODAFONE: 'Vodafone', AWASR: 'Awasr' })[String(r.operator || '').toUpperCase()] || String(r.operator || '');
    op = { type: 'bill', direction: 'out', amount, asset, decimals: rcDec(asset, amount), fiat: fiat(amount, asset), operator: opName, number: bn.phone ? formatPhoneIntl(String(bn.phone)) : String(bn.account || '') };
  } else if (dir === 'in'){
    op = { type: 'credit', direction: 'in', amount, asset, decimals: rcDec(asset, amount), fiat: fiat(amount, asset), typeLabel: opLabel(r), source: bn.name && bn.name !== dispId(bn.yorId || '') ? String(bn.name) : '' };
  } else {                                                                      /* old money transfers (history stays readable) */
    const fee = (Number(r.fee) || 0) + (Number(r.vat) || 0);
    op = { type: 'transfer', direction: 'out', amount, asset, decimals: rcDec(asset, amount), fiat: fiat(amount, asset), fee, feeDec: rcDec(asset, fee), feeAsset: asset,
      total: r.total != null ? Number(r.total) : undefined, name: receiptBenName(bn) || receiptSavedName(bn.phone), number: bn.phone ? formatPhoneIntl(String(bn.phone)) : String(bn.account || ''), service: bn.networkName || r.network || '' };
  }
  const out = Object.assign(base, op);
  out.status = status;                                                           /* the kit knows four statuses: the raw server status never reaches it */
  if (status === 'failed' && reason && !out.reason) out.reason = reason;
  if (r.__op) { if (!out.times) out.times = base.times; }
  return out;
}

/* the receipt to show: (1) the one a screen asked for, (2) the one named by a link / QR (#/receipt/<ref>, opened by js/screens/dyt-maquette.js §7), (3) the last opened.
   Returns { r, tx, ref } or { gone: ref } when the link names an operation that is not in this account (or not loaded yet). */
function rcResolve(){
  /* the choice is made ONCE when the screen opens and kept while it stays open (a live refresh reloads the lists: the receipt must not change under the eyes) */
  let sel = RCX.sel;
  if (!sel){ const last = Runtime.receipts[Runtime.receipts.length - 1] || null; if (!last) return null; sel = RCX.sel = { snap: last }; }
  if (sel.override) return { r: sel.override.r, tx: null, ref: dispId(String(sel.override.r.reference || '')) };
  const want = sel.ref ? dispId(String(sel.ref)).toUpperCase() : '';
  const snap = sel.snap || null;
  const byRef = want ? (Runtime.transactions || []).find(x => dispId(String(x.reference || '')).toUpperCase() === want) : null;
  const tx = byRef || (snap && snap.transactionId ? (Runtime.transactions || []).find(x => x.id === snap.transactionId) : null) || null;
  if (want && !byRef) return { gone: want };                        /* not among the loaded operations: asked of the server, which only answers for the person's own */
  if (!snap && !tx) return null;
  const s = snap;
  const r = tx ? Object.assign({}, s || {}, {
    id: (s && s.id) || tx.id, transactionId: tx.id, reference: tx.reference || (s && s.reference), status: tx.status || (s && s.status), createdAt: tx.createdAt || (s && s.createdAt),
    amount: tx.amount != null ? tx.amount : s && s.amount, currency: tx.currency || (s && s.currency), fee: tx.fee != null ? tx.fee : s && s.fee, vat: tx.vat != null ? tx.vat : s && s.vat,
    total: tx.total != null ? tx.total : s && s.total, asset: tx.asset || (s && s.asset), network: tx.network || (s && s.network),
    destinationAmount: tx.destinationAmount != null ? tx.destinationAmount : s && s.destinationAmount, destinationCurrency: tx.destinationCurrency || (s && s.destinationCurrency),
    exchangeRate: tx.exchangeRate || (s && s.exchangeRate), beneficiary: tx.beneficiary || (s && s.beneficiary), topupPhone: tx.topupPhone || (s && s.topupPhone),
    direction: tx.direction || (s && s.direction), kind: tx.kind || (s && s.kind), flow: tx.flow, usbLabel: tx.usbLabel, address: tx.address, networkFee: tx.networkFee, operator: tx.operator, billReference: tx.billReference,
    serviceKind: tx.serviceKind, serviceName: tx.serviceName, recipientName: tx.recipientName, detail: tx.detail, phone: tx.phone, accountRef: tx.accountRef,
    tid: tx.tid, extRef: tx.extRef, paidRef: tx.paidRef, bank: tx.bank, bank_ref: tx.bank_ref, tx_hash: tx.tx_hash
  }) : snap;
  const d = RCX.detail[r.transactionId || r.id];
  if (d && d.confirmedAt) r.confirmedAt = d.confirmedAt;
  return { r, tx, ref: dispId(String(r.reference || '')) };
}

/* 20.1.1.103 — le reçu PDF (demande du propriétaire du 30/12/2026) : seulement pour une opération que le serveur a CONFIRMÉE. L'application ne déplace pas l'argent d'un transfert vers une
   banque ou un numéro : sans la référence de ce paiement, pas de document (un PDF de virement sans virement tromperait celui qui le reçoit) ; un solde saisi à la main n'est pas un
   paiement : pas de document non plus. Rend les données du PDF, ou { why: 'ref' } quand il manque la référence, ou null. */
const rcBankRef = v => { const s = String(v == null ? '' : v).replace(/\s+/g, ''); return /^[0-9A-Za-z._-]{6,32}$/.test(s) && (s.match(/\d/g) || []).length >= 4 && new Set(s).size >= 3 && !/^OMT\d{8}$/i.test(s) ? s : ''; };   /* même règle que refOk (omx-transfer.js) et bankReference (credit-topup/lib.ts) */
function rcPdfData(op, r){
  if (!op || !r || op.status !== 'confirmed' || !op.ref || !(Number(op.amount) > 0)) return null;
  const kind = String(r.kind || r.type || '').toUpperCase(), d = Object.assign({}, op), p = Runtime.profile || {};
  const proof = (v, k) => { const s = String(v == null ? '' : v).trim(); if (s){ d.proof = s; d.proofKind = k; } return !!s; };
  if (op.type === 'credit'){ if (!(kind === 'CRYPTO_TRANSFER' || (kind === 'VAULT_OUT' && r.flow === 'USB_KEY'))) return null; }
  else if (op.type === 'send'){ if (!(kind === 'CRYPTO_TRANSFER' || (kind === 'VAULT_IN' && r.flow === 'USB_KEY'))) return null; }
  else if (op.type === 'transfer'){
    if (kind !== 'FIAT_EXTERNAL') return null;
    if (r.flow === 'ADMIN_DIRECT'){ if (!proof(rcBankRef(r.tid), 'bank')) return { why: 'ref' }; const me = receiptSenderPhone(); if (me) d.sender = formatPhoneIntl(me); }
    else if (!proof(r.extRef || r.paidRef, 'provider')) return null;
  } else if (op.type === 'withdraw_bank'){ if (!d.bank && r.bank) d.bank = String(r.bank); if (!proof(r.paid_ref || r.bank_ref, 'bank')) return null; }
  else if (op.type === 'withdraw_crypto'){ if (!d.hash && r.tx_hash) d.hash = String(r.tx_hash); if (!d.hash) return null; }
  else if (op.type === 'topup') proof(op.tid, 'tid');
  else if (op.type === 'bill') proof(r.billReference || r.extRef, r.billReference ? 'bill' : 'provider');
  else if (op.type === 'gift') proof(r.extRef, 'provider');
  if (!d.sender && p.yorId) d.account = dispId(p.yorId);
  return d;
}
/* le PDF d'une opération déjà chargée (écran final d'un transfert) */
function rcPdfOf(id){
  const keep = RCX.sel; RCX.sel = { snap: { transactionId: id } };
  try { const m = (Runtime.transactions || []).some(x => x.id === id) ? rcResolve() : null, d = m && m.r ? rcPdfData(rcOperation(m.r, m.tx), m.r) : null; return d && !d.why ? d : null; } catch(e){ return null; } finally { RCX.sel = keep; }
}

/* the moment the server confirmed (my_transaction_detail) — read once per receipt ; an old server without that function simply gives no time */
async function rcDetail(id, ref){
  const key = id || ref; if (!key) return null;
  if (RCX.detail[key] !== undefined) return RCX.detail[key];
  let out = null;
  try {
    const { data, error } = await sb.rpc('my_transaction_detail', { p_id: id || null, p_reference: id ? null : ref });
    if (!error && Array.isArray(data) && data[0]) out = { row: data[0], confirmedAt: data[0].confirmed_at ? new Date(data[0].confirmed_at).getTime() : 0 };
  } catch(e){ /* no detail: the receipt is drawn without the confirmation time */ }
  RCX.detail[key] = out; if (out && out.row && out.row.id) RCX.detail[out.row.id] = out;
  return out;
}
/* the kit's stylesheet, read once and put in a SHADOW ROOT around the receipt: the (very specific) CSS of the application cannot reach inside, so the receipt looks exactly like the kit's demo */
let _rcCss = null;
/* 20.1.1.50 : css/amvora-receipt.css (couleurs de l'application) est posé après le kit */
const rcCss = () => _rcCss || (_rcCss = Promise.all(['css/dyt-receipt.css', 'css/amvora-receipt.css'].map(u => fetch(u).then(r => r.ok ? r.text() : '').catch(() => ''))).then(a => a.join('\n')));
function rcLoadQR(){
  if (typeof window.qrcode === 'function') return Promise.resolve();
  if (RCX.qr) return RCX.qr;
  RCX.qr = new Promise(res => {
    const s = document.createElement('script'); s.src = 'js/vendor/qrcode.js'; s.onload = () => res(); s.onerror = () => res(); document.head.appendChild(s);
    setTimeout(res, 2500);                                                       /* without the library the ticket simply has no QR */
  });
  return RCX.qr;
}

function renderReceipt(){
  const m = rcResolve();
  if (!m){ R.go('home'); return ''; }
  RCX.cur = m;
  if (m.r){ window.__YOR_LAST_RECEIPT__ = m.r; window.__YOR_LAST_RECEIPT_VIEW__ = null; }
  return '<div class="rcx"><div id="rcx" data-ref="' + escapeHtml(m.ref || m.gone || '') + '"></div><div id="rcx-ref"></div><div id="rcx-gone"></div><div id="receipt-notice" class="rcx-notice" style="display:none" aria-live="polite"></div></div>';
}

function rcGoneHtml(){
  return '<div class="rcx-gone" role="alert"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" style="color:var(--n-ink,#8FAAFF)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>' +
    '<h2>' + escapeHtml(t('rcx.goneT')) + '</h2><p>' + escapeHtml(t('rcx.goneD')) + '</p><button type="button" data-rcx="home">' + escapeHtml(t('rcx.goneB')) + '</button></div>';
}

async function rcMount(info){
  const el = info.el, host = el && el.querySelector('#rcx'), gone = el && el.querySelector('#rcx-gone'); if (!host || !gone) return;
  const m = RCX.cur; if (!m) return;
  const token = (RCX.token = (RCX.token || 0) + 1);
  const alive = () => token === RCX.token && R.current() === 'receipt' && document.body.contains(host);
  gone.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-rcx="home"]')) R.go('home', { reset: true }); });
  let r = m.r, tx = m.tx;
  if (m.gone){
    /* a link / QR to an operation that is not among the loaded ones: ask the server (it only answers for the person's own operations) */
    const d = await rcDetail(null, m.gone);
    if (!alive()) return;
    if (!d || !d.row){ gone.innerHTML = rcGoneHtml(); return; }
    const row = d.row, fiatKinds = ['FIAT_TRANSFER', 'FIAT_EXTERNAL', 'FIAT_SEND'];
    r = Object.assign({}, row.meta || {}, { id: row.id, transactionId: row.id, reference: row.reference, kind: row.kind, direction: row.direction, status: row.status === 'CONFIRMED' ? 'SUCCESS' : row.status,
      asset: fiatKinds.indexOf(row.kind) !== -1 ? undefined : row.asset, currency: fiatKinds.indexOf(row.kind) !== -1 ? row.asset : 'OMR', amount: Number(row.amount), fee: Number(row.fee), total: Number(row.total),
      network: row.network || undefined, createdAt: new Date(row.created_at).getTime(), confirmedAt: d.confirmedAt || 0,
      beneficiary: (row.counterparty_name || row.counterparty_yor_id) ? { name: row.counterparty_name || dispId(row.counterparty_yor_id), yorId: row.counterparty_yor_id || undefined } : undefined });
    tx = r; window.__YOR_LAST_RECEIPT__ = r;
  } else if (r && r.status && rcStatusOf(r.status) === 'confirmed' && !r.confirmedAt && (r.transactionId || r.id) && !(RCX.sel && RCX.sel.override)){
    const d = await rcDetail(r.transactionId || r.id, null);
    if (!alive()) return;
    if (d && d.confirmedAt) r = Object.assign({}, r, { confirmedAt: d.confirmedAt });
  }
  const op = rcOperation(r, tx);
  if (!op){ gone.innerHTML = rcGoneHtml(); return; }
  await rcLoadQR();
  const css = await rcCss();
  if (!alive()) return;
  const sr = host.shadowRoot || host.attachShadow({ mode: 'open' });
  sr.innerHTML = '<style>:host{all:initial;display:block;width:100%;visibility:inherit;pointer-events:inherit}</style><style>' + css + '</style><div id="rc-root"></div>';
  const root = sr.getElementById('rc-root');
  /* once per opening: the celebration is not replayed by a re-render (back, rotation, refresh) ; a status that changes live plays again */
  const changed = RCX.shown === op.ref && RCX.status !== op.status;
  const animate = info.from !== 'receipt' || changed;
  RCX.shown = op.ref; RCX.status = op.status;
  const pdf = rcPdfData(op, r);
  if (pdf && !pdf.why) ReceiptPdf.soon(pdf);                                     /* prêt avant le toucher : le menu de partage du téléphone s'ouvre tout de suite */
  const onFile = !pdf ? null : pdf.why ? (act, say, plain) => plain(act, () => say(t('rc.pdfRef')))      /* dit après « Image téléchargée », même si l'image est lente à faire */
    : (act, say, plain) => ReceiptPdf.give(pdf, act === 'share').then(s => { if (s === 'saved') say(t('rc.pdfSaved')); }, () => plain(act));
  const view = DYTReceipt.mount(root, op, { lang: LANG, theme: rcTheme(), entrance: 'rise', animate, onFile, onBack: () => { const b = RCX.sel && RCX.sel.override && RCX.sel.override.backTo; if (b) R.go(b, { back: true }); else R.back(); } });
  if (pdf && !pdf.why) ReceiptPdf.link(pdf.ref).then(l => { if (l && alive()) view.setLink(l); });
  /* 20.1.1.106 — sous le reçu d'un transfert de l'administrateur sans référence de la banque : le champ pour la donner (le SMS part, le PDF et la vérification s'ouvrent) */
  const rf = el.querySelector('#rcx-ref'), rid = r.transactionId || r.id;
  if (rf){ rf.innerHTML = r.flow === 'ADMIN_DIRECT' && Runtime.ctx && Runtime.ctx.role === 'admin' && ((pdf && pdf.why === 'ref') || BankRef.tidOf(rid)) ? BankRef.html({ id: rid, sms: BankRef.smsTo(r.phone || (r.beneficiary && r.beneficiary.phone)), at: 'rc' }) : ''; BankRef.watch(rid); }
  try { const h = '#/receipt/' + encodeURIComponent(op.ref); if (op.ref && location.hash !== h) history.replaceState(history.state, '', h); } catch(e){}   /* the address of the page is the link of the receipt (a reload reopens it: dyt-maquette.js §7) */
  try { wireReceiptNotice(r); } catch(e){}
  /* still « En cours »: look again every 10 s while the screen is open ; the new status replays the badge */
  clearInterval(RCX.poll);
  if (op.status === 'pending' && !(RCX.sel && RCX.sel.override)){
    RCX.poll = setInterval(async () => {
      if (document.visibilityState === 'hidden' || R.current() !== 'receipt') return;
      const id = r.transactionId || r.id, before = op.status;
      try { await AuthEngine.hydrateRuntime(); } catch(e){ return; }
      const now = (Runtime.transactions || []).find(x => x.id === id);
      if (now && rcStatusOf(now.status) !== before){ delete RCX.detail[id]; R.go('receipt', { force: true }); }
    }, 10000);
    R.onLeave(() => clearInterval(RCX.poll));
  }
}

/* the withdrawal screens (bank / crypto) open the same receipt from the real withdrawal row */
const ReceiptView = Object.freeze({
  openOperation(r, backTo){ RCX.sel = { override: { r, backTo: backTo || '' } }; R.go('receipt', { force: true }); },
  openRef(ref){ RCX.sel = { ref: String(ref || '') }; R.go('receipt', { force: true }); },
  forget(){ RCX.sel = null; },
  pdfOf: rcPdfOf,
  rcDec, rcUsd, rcMask, rcNet, rcStatusOf
});
R.on(info => { try { if (info.id === 'receipt') rcMount(info); else RCX.sel = null; } catch(e){ console.error('[receipt]', e); } });
