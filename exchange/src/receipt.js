'use strict';
/* ============================================================
   Le reçu PDF d'une opération confirmée (20.1.1.103, demande du propriétaire du 30/12/2026) : même modèle, même écriture sur le téléphone (js/receipt-pdf.js) et MÊMES RÈGLES que
   l'application (rcPdfData, js/screens/receipt.js ; receipt-pdf.test.mjs compare les deux). Un transfert vers une banque ou un numéro : seulement avec la référence de ce paiement,
   car Amvora ne déplace pas cet argent. Un solde saisi à la main n'est pas un paiement : jamais de document.
   pdfData(t) : les données du reçu, ou { why: 'ref' } quand il manque la référence, ou null.
   ============================================================ */
const bankRef = v => { const s = String(v == null ? '' : v).replace(/\s+/g, ''); return /^[0-9A-Za-z._-]{6,32}$/.test(s) && (s.match(/\d/g) || []).length >= 4 && new Set(s).size >= 3 && !/^OMT\d{8}$/i.test(s) ? s : ''; };
const phoneOf = v => { const d = String(v == null ? '' : v).replace(/\D/g, ''), o = /^(?:968)?([279]\d{7})$/.exec(d); return o ? '+968 ' + o[1].slice(0, 4) + ' ' + o[1].slice(4) : d ? '+' + d : ''; };
const maskAcc = v => { const s = String(v || '').replace(/\s+/g, ''); return !s ? '' : s.length > 10 ? s.slice(0, 4) + ' •••• •••• ' + s.slice(-4) : '•••• ' + s.slice(-4); };
const OPERATOR = { OMANTEL: 'Omantel', OOREDOO: 'Ooredoo', VODAFONE: 'Vodafone', AWASR: 'Awasr' };
function pdfData(t){
  const m = t.meta || {}, k = String(t.kind || ''), S1 = String(t.asset || '').toUpperCase(), n = Number(t.amount), at = new Date(t.created_at).getTime(), out = t.direction === 'OUT', fee = Number(t.fee) || 0, me = A.p || {}, usb = m.flow === 'USB_KEY';
  if (!isDone(t) || !t.reference || !(n > 0) || !at) return null;
  const d = { status: 'confirmed', ref: String(t.reference).replace(/^YOR-/i, 'FRD-'), times: [at, at, m.done ? new Date(m.done).getTime() : at], amount: n, asset: S1, fee, feeAsset: S1 };
  const proof = (v, kind) => { const s = String(v == null ? '' : v).trim(); if (s){ d.proof = s; d.proofKind = kind; } return !!s; }, as = (type, x) => { Object.assign(d, { type }, x); if (!d.sender && me.yor_id) d.account = showId(me.yor_id); return d; };
  const who = t.counterparty_name ? maskName(t.counterparty_name) : showId(t.counterparty_yor_id), code = t.counterparty_yor_id ? showId(t.counterparty_yor_id) : '';
  if (k === 'CRYPTO_SWAP'){
    const to = String(m.to_asset || '').toUpperCase(), got = Number(m.to_amount), w = m.swap || {}, p = Number(w.price) > 0 ? Number(w.price) : got / n, big = p >= 1; if (!to || !(got > 0)) return null;
    return as('swap', { amount: got, asset: to, pay: { amount: n, asset: S1 }, price: big ? p : 1 / p, priceBase: big ? S1 : to, priceAsset: big ? to : S1 });
  }
  if (k === 'CRYPTO_TRANSFER') return out ? as('send', { recipient: who ? { name: who, id: code } : null }) : as('credit', { source: [who, code && who !== code ? code : ''].filter(Boolean).join(' · ') });
  if (usb && k === 'VAULT_IN') return as('send', { recipient: { name: [L('USB key', 'Clé USB', 'مفتاح USB'), m.usbLabel].filter(Boolean).join(' · '), id: '' } });
  if (usb && k === 'VAULT_OUT') return as('credit', { source: String(m.usbLabel || '') });
  if (k === 'CRYPTO_WITHDRAWAL' || (k === 'CRYPTO_SEND' && m.address)){
    const net = NETS[t.network], hash = m.tx_hash || m.txHash; if (!hash) return null;
    return as('withdraw_crypto', { fee: Number(m.networkFee) || fee, network: net ? net[0] + (net[1] && net[1] !== net[0] ? ' (' + net[1] + ')' : '') : String(t.network || ''), to: String(m.address || ''), hash: String(hash) });
  }
  if (k === 'BANK_WITHDRAWAL') return proof(m.paid_ref || m.bank_ref, 'bank') ? as('withdraw_bank', { beneficiary: m.holder || '', bank: m.bank_name || m.bank || '', iban: maskAcc(m.iban || m.account) }) : null;
  if (k === 'CREDIT_TOPUP'){ const tp = m.topup || {}; proof(tp.tid, 'tid'); return as('topup', { operator: tp.operatorName || '', number: phoneOf(tp.phone) }); }
  if (k !== 'FIAT_EXTERNAL') return null;
  const s = String(m.serviceKind || ''), phone = m.phone ? phoneOf(m.phone) : '';
  if (m.flow === 'SERVICE' && s === 'GIFT_CARD'){ proof(m.extRef, 'provider'); return as('gift', { operator: String(m.serviceName || ''), card: String(m.detail || m.accountRef || '') }); }
  if (m.flow === 'SERVICE' && s !== 'MOBILE_MONEY'){ proof(m.extRef, 'provider'); return as('bill', { operator: String(m.serviceName || m.operator || ''), number: phone || String(m.accountRef || '') }); }
  if (m.flow === 'ADMIN_BILL' || m.billReference){ proof(m.billReference || m.extRef, m.billReference ? 'bill' : 'provider'); return as('bill', { operator: OPERATOR[String(m.operator || '').toUpperCase()] || String(m.operator || ''), number: phone || String(m.accountRef || '') }); }
  if (m.flow === 'ADMIN_DIRECT'){ if (!proof(bankRef(m.tid), 'bank')) return { why: 'ref' }; if (me.phone) d.sender = phoneOf(me.phone); return as('transfer', { name: maskName(m.recipientName || ''), number: phone || String(m.accountMask || ''), service: String(m.bankName || '') }); }
  return proof(m.extRef || m.paidRef, 'provider') ? as('transfer', { name: maskName(m.recipientName || m.receiverName || ''), number: phone, service: String(m.serviceName || m.bankName || '') }) : null;
}
/* sous le détail d'une opération : enregistrer ou partager le PDF */
const rcBar = d => !d ? '' : d.why ? '<p class="mu rcn">' + esc(L('PDF receipt: the bank reference is missing.', 'Reçu PDF : il manque la référence de la banque.', 'إيصال PDF: مرجع البنك غير مسجّل.')) + '</p>'
  : '<div class="two"><button type="button" class="b gry" data-rc="save">' + ic('download', 18) + esc(L('PDF receipt', 'Reçu PDF', 'إيصال PDF')) + '</button><button type="button" class="b pri" data-rc="share">' + ic('share', 18) + esc(L('Share', 'Partager', 'مشاركة')) + '</button></div><button type="button" class="b gry full rcl" data-rc="check">' + ic('shield', 18) + esc(L('Verify online', 'Vérifier en ligne', 'تحقق عبر الإنترنت')) + '</button>';
function rcWire(box, d, t){
  if (!d || d.why) return; const own = !/^w/.test(String(t.id));
  /* l'heure de la confirmation vient du serveur ; sans réponse, le reçu garde la date de l'opération. Le fichier est prêt avant le toucher : le menu de partage s'ouvre tout de suite */
  const ready = own ? rpc('my_transaction_detail', { p_id: t.id, p_reference: null }).then(r => { const c = r && r[0] && r[0].confirmed_at; if (c) d.times[2] = new Date(c).getTime(); }).catch(() => {}) : Promise.resolve(); ready.then(() => ReceiptPdf.soon(d));
  box.addEventListener('click', async e => {
    const b = e.target.closest('[data-rc]'); if (!b || b.disabled) return; b.disabled = true;
    if (b.dataset.rc === 'check'){ const l = await ReceiptPdf.link(d.ref); b.disabled = false; if (l){ OV.slice().forEach(m => m.close()); go(u('receipt') + '#' + l.split('/').pop()); } else toast(NONET(), 'err'); return; }
    try { if (await ReceiptPdf.give(d, b.dataset.rc === 'share') === 'saved') toast(L('PDF receipt saved', 'Reçu PDF enregistré', 'تم حفظ إيصال PDF'), 'ok'); } catch(x){ console.warn('[receipt]', x); toast(NONET(), 'err'); }
    b.disabled = false;
  });
}
