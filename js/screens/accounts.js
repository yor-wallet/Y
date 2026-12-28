'use strict';
/* ============================================================
   COMPTES, DÉTAIL D'UNE OPÉRATION, BÉNÉFICIAIRES (20.1.1.76) — maquettes AMV-11, AMV-36 et AMV-25, validées par le propriétaire le 23/12/2026.
   Rien de nouveau côté serveur : soldes = Runtime.accounts / Runtime.wallets ; détail = l'opération de la liste + my_transaction_detail (heure de
   confirmation) ; bénéficiaires = user_items, collection « beneficiaries » (RLS : chacun ne lit et n'écrit que les siens). Un bénéficiaire est un
   Wallet ID que le serveur a reconnu (find_user_by_yor_id) ; l'envoi le vérifie de nouveau. Les noms affichés sont masqués.
   ============================================================ */
Object.assign(TR.en, { 'cp.t':'Accounts','cp.omr':'Rial account','cp.av':'Available','cp.re':'On hold','cp.cr':'Crypto wallet','cp.see':'View assets','cp.none':'No assets yet','cp.act':'Activity',
  'td.t':'Details','td.type':'Type','td.date':'Date','td.conf':'Confirmed on','td.fee':'Fee','td.ref':'Reference','td.net':'Network','td.rcpt':'View receipt','td.help':'Report a problem','td.copied':'Reference copied','td.copy':'Copy the reference','td.st.success':'Confirmed','td.st.pending':'In progress','td.st.failed':'Refused',
  'bn.t':'Beneficiaries','bn.q':'Name or Wallet ID','bn.add':'Add beneficiary','bn.e':'No beneficiaries yet','bn.nm':'No match','bn.ok':'Add','bn.dup':'Already in your beneficiaries.','bn.del':'Remove','bn.delQ':'Remove this beneficiary?','bn.err':'Could not be saved. Try again.','bn.pick':'Choose a beneficiary' });
Object.assign(TR.fr, { 'cp.t':'Comptes','cp.omr':'Compte en rials','cp.av':'Disponible','cp.re':'Réservé','cp.cr':'Portefeuille crypto','cp.see':'Voir les actifs','cp.none':'Aucun actif','cp.act':'Activité',
  'td.t':'Détail','td.type':'Type','td.date':'Date','td.conf':'Confirmé le','td.fee':'Frais','td.ref':'Référence','td.net':'Réseau','td.rcpt':'Voir le reçu','td.help':'Signaler un problème','td.copied':'Référence copiée','td.copy':'Copier la référence','td.st.success':'Confirmé','td.st.pending':'En cours','td.st.failed':'Refusé',
  'bn.t':'Bénéficiaires','bn.q':'Nom ou Wallet ID','bn.add':'Ajouter un bénéficiaire','bn.e':'Aucun bénéficiaire','bn.nm':'Aucun résultat','bn.ok':'Ajouter','bn.dup':'Déjà dans vos bénéficiaires.','bn.del':'Retirer','bn.delQ':'Retirer ce bénéficiaire ?','bn.err':'Enregistrement impossible. Réessayez.','bn.pick':'Choisir un bénéficiaire' });
Object.assign(TR.ar, { 'cp.t':'الحسابات','cp.omr':'حساب الريال','cp.av':'المتاح','cp.re':'محجوز','cp.cr':'المحفظة الرقمية','cp.see':'عرض الأصول','cp.none':'لا توجد أصول','cp.act':'النشاط',
  'td.t':'التفاصيل','td.type':'النوع','td.date':'التاريخ','td.conf':'تاريخ التأكيد','td.fee':'الرسوم','td.ref':'المرجع','td.net':'الشبكة','td.rcpt':'عرض الإيصال','td.help':'الإبلاغ عن مشكلة','td.copied':'تم نسخ المرجع','td.copy':'نسخ المرجع','td.st.success':'مؤكد','td.st.pending':'قيد التنفيذ','td.st.failed':'مرفوض',
  'bn.t':'المستفيدون','bn.q':'الاسم أو معرّف المحفظة','bn.add':'إضافة مستفيد','bn.e':'لا يوجد مستفيدون','bn.nm':'لا توجد نتائج','bn.ok':'إضافة','bn.dup':'موجود بالفعل ضمن المستفيدين.','bn.del':'إزالة','bn.delQ':'إزالة هذا المستفيد؟','bn.err':'تعذّر الحفظ. حاول مرة أخرى.','bn.pick':'اختيار مستفيد' });

const apLine = (a, b) => '<div><dt>' + escapeHtml(a) + '</dt><dd dir="auto">' + b + '</dd></div>';
const apId = s => '<span class="ltr" dir="ltr" data-latin>' + escapeHtml(s) + '</span>';   /* un identifiant garde ses chiffres latins en arabe */
const apLtr = s => '<span class="ltr" dir="ltr">' + s + '</span>';

const Accounts = (() => {
  function render(){
    const E = escapeHtml, hide = !!Runtime.hideBalance, a = (Runtime.accounts || []).find(x => String(x.currency || '').toUpperCase() === 'OMR');
    const money = v => hide ? '••••••' : moneyHtml(CurrencyEngine.format(Number(v) || 0, 'OMR'));
    const syms = OMX.holdings().map(h => h.sym), tt = OMX.totals(), usd = hide ? '••••••' : (tt.missing && !OMXMarket.status().lastSync ? '—' : omxUsd(tt.usd, { dp: 2 }));
    const row = (nav, ic, l) => '<button type="button" class="ap-row" data-nav="' + nav + '"><span class="ap-ic" aria-hidden="true">' + icon(ic, 20) + '</span><b>' + E(l) + '</b><span class="ap-go dir-flip" aria-hidden="true">' + icon('chev', 18) + '</span></button>';
    return refTop(t('cp.t')) + '<div class="screen-body ap">' +
      (a ? '<section class="ap-card"><div class="ap-hd"><span class="ap-ic" aria-hidden="true">' + icon('banknote', 22) + '</span><span class="ap-tx"><b>' + E(t('cp.omr')) + '</b><small>' + apId(dispId((Runtime.ctx && Runtime.ctx.yorId) || '')) + '</small></span></div>' +
        '<div class="ap-big ltr" dir="ltr">' + money(a.balance) + '</div><dl class="ap-kv">' + apLine(t('cp.av'), apLtr(money(a.availableBalance))) + apLine(t('cp.re'), apLtr(money(a.reservedBalance))) + '</dl></section>' : '') +
      '<section class="ap-card"><div class="ap-hd"><span class="ap-ic" aria-hidden="true">' + icon('crypto', 22) + '</span><span class="ap-tx"><b>' + E(t('cp.cr')) + '</b><small>' + (syms.length ? apLtr(E(syms.slice(0, 5).join(', '))) : E(t('cp.none'))) + '</small></span></div>' +
        '<div class="ap-big ltr" dir="ltr" data-omx-total>' + E(usd) + '</div><button type="button" class="btn btn-secondary btn-block" data-nav="wallet">' + E(t('cp.see')) + '</button></section>' +
      '<div class="ap-list">' + row('vault', 'vault', t('cv.title')) + row('history', 'doc', t('cp.act')) + '</div></div>';
  }
  R.register({ accounts: render });
  return { render };
})();

const TxDetail = (() => {
  let id = null;
  const tx = () => (Runtime.transactions || []).find(x => x.id === id) || null;
  function when(ms){ try { return new Intl.DateTimeFormat(LANG === 'ar' ? 'ar' : LANG, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Muscat' }).format(new Date(ms)); } catch (e) { return new Date(ms).toLocaleString(); } }
  function render(){
    const x = tx(); if (!x){ setTimeout(() => R.go('history', { replace: true }), 0); return '<div class="screen-body"></div>'; }
    const E = escapeHtml, inn = x.direction === 'IN', st = txState(x.status), b = x.beneficiary || {}, op = opLabel(x), num = v => x.asset ? CurrencyEngine.formatCrypto(v, x.asset) : CurrencyEngine.format(v, x.currency || 'OMR');
    const party = b.name || (b.phone ? formatPhoneIntl(b.phone) : ''), ref = dispId(String(x.reference || '')), d = RCX.detail[id], net = x.network && typeof OMX_NETWORKS !== 'undefined' && OMX_NETWORKS[x.network];
    const ic = st === 'failed' ? 'close' : inn ? 'arrowDownRight' : 'arrowUpRight';
    return refTop(t('td.t')) + '<div class="screen-body ap td"><section class="td-top"><span class="ap-ic l" aria-hidden="true">' + icon(ic, 28) + '</span>' +
      (party ? '<p dir="auto">' + E(party) + '</p>' : '') + '<div class="td-amt ltr" dir="ltr">' + (Runtime.hideBalance ? '••••••' : (inn ? '+' : '−') + moneyHtml(num(x.amount))) + '</div>' +
      '<span class="td-st s-' + st + '" role="status">' + E(t('td.st.' + (st === 'success' || st === 'failed' ? st : 'pending'))) + '</span></section>' +
      '<section class="ap-card"><dl class="ap-kv">' + (op ? apLine(t('td.type'), E(op)) : '') + apLine(t('td.date'), E(when(x.createdAt))) + (d && d.confirmedAt ? apLine(t('td.conf'), E(when(d.confirmedAt))) : '') +
        (b.yorId ? apLine(t('transfer.yor_id_label'), apId(dispId(b.yorId))) : '') + (AmvoraNet.isMine(x) ? apLine(t('an.net'), AmvoraNet.tag()) : net ? apLine(t('td.net'), E(net.name)) : '') + apLine(t('td.fee'), apLtr(Runtime.hideBalance ? '••••' : moneyHtml(num(x.fee || 0)))) +
        (ref ? apLine(t('td.ref'), '<button type="button" class="td-ref" data-td="copy" aria-label="' + E(t('td.copy') + ' ' + ref) + '">' + apId(ref) + icon('copy', 16) + '</button>') : '') + (st === 'success' ? AmvoraNet.kv(id) : '') + '</dl></section>' +
      '<button type="button" class="btn btn-primary btn-block" data-td="receipt">' + E(t('td.rcpt')) + '</button><button type="button" class="ap-link" data-nav="help">' + E(t('td.help')) + '</button></div>';
  }
  function open(txId){
    const x = (Runtime.transactions || []).find(y => y.id === txId);
    /* un retrait crypto garde son écran de suivi ; une opération hors de la liste ouvre le reçu comme avant */
    if (!x || (x.flow === 'CRYPTO_WITHDRAWAL' && x.withdrawal)) return openTxReceipt(txId);
    id = txId; R.go('tx-detail', { force: true });
    if (RCX.detail[id] === undefined && txState(x.status) === 'success') rcDetail(id, null).then(d => { if (d && d.confirmedAt && id === txId && R.current() === 'tx-detail') R.go('tx-detail', { force: true }); });
  }
  R.register({ 'tx-detail': render });
  R.on(info => { if (info.id !== 'tx-detail' || info.el.__td) return; info.el.__td = true;
    info.el.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-td]'); if (!b) return;
      if (b.getAttribute('data-td') === 'receipt') openTxReceipt(id); else { const x = tx(); if (x) copyText(dispId(String(x.reference || '')), t('td.copied')); } }); });
  return { open };
})();

const Beneficiaries = (() => {
  const S = { q: '' };
  const list = () => (Runtime.beneficiaries || []).filter(b => b && b.kind === 'AMVORA' && b.yorId);
  function rows(){
    const q = S.q.trim().toLowerCase(), all = list(), E = escapeHtml;
    if (!all.length) return emptyState('user', t('bn.e'), '');
    const l = all.filter(b => !q || String(b.name || '').toLowerCase().includes(q) || dispId(b.yorId).toLowerCase().includes(q) || b.yorId.toLowerCase().includes(q)).sort((a, b) => String(a.name).localeCompare(String(b.name)));
    return l.length ? '<div class="ap-list">' + l.map(b => { const n = maskName(b.name || dispId(b.yorId)); return '<div class="bn-row"><button type="button" class="ap-row" data-bn-go="' + E(b.yorId) + '"><span class="bn-av" aria-hidden="true">' + E(Recipient.initials(b.name || '')) + '</span><span class="ap-tx"><b dir="auto">' + E(n) + '</b><small>' + apId(dispId(b.yorId)) + '</small></span></button>' +
      '<button type="button" class="bn-del" data-bn-del="' + E(b.yorId) + '" aria-label="' + E(t('bn.del') + ' ' + n) + '">' + icon('close', 18) + '</button></div>'; }).join('') + '</div>' : '<p class="ap-none">' + E(t('bn.nm')) + '</p>';
  }
  function render(){
    const E = escapeHtml, any = list().length;
    return refTop(t('bn.t')) + '<div class="screen-body ap">' + (any ? '<label class="ap-q"><span aria-hidden="true">' + icon('search', 20) + '</span><input id="bn-q" type="search" autocomplete="off" placeholder="' + E(t('bn.q')) + '" aria-label="' + E(t('bn.q')) + '" value="' + E(S.q) + '"></label>' : '') +
      '<div id="bn-list" aria-live="polite">' + rows() + '</div><button type="button" class="btn ' + (any ? 'btn-secondary' : 'btn-primary') + ' btn-block" data-bn="add">' + icon('plus', 20) + '<span>' + E(t('bn.add')) + '</span></button></div>';
  }
  const redraw = () => { if (R.current() === 'beneficiaries') R.go('beneficiaries', { force: true }); };
  function add(){
    const E = escapeHtml, close = R.overlay.open('<div class="omx-sheet ap-sheet"><h2>' + E(t('bn.add')) + '</h2><label for="bn-id">' + E(t('transfer.yor_id_label')) + '</label><input id="bn-id" class="input ltr" dir="ltr" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="' + E(t('si.toPh')) + '">' +
      '<p class="wd-err" id="bn-err" role="alert"></p><button type="button" class="btn btn-primary btn-block" id="bn-ok">' + E(t('bn.ok')) + '</button></div>', { kind: 'sheet' });
    const inp = document.getElementById('bn-id'), err = document.getElementById('bn-err'), okb = document.getElementById('bn-ok');
    const run = async () => {
      if (okb.disabled) return; err.textContent = ''; const yid = OMXSend.toServerId(inp.value), me = String((Runtime.ctx && Runtime.ctx.yorId) || '').toUpperCase();
      if (yid.length < 8){ err.textContent = t('si.nf'); return; }
      if (yid === me){ err.textContent = t('si.self'); return; }
      if (list().some(b => b.yorId === yid)){ err.textContent = t('bn.dup'); return; }
      okb.disabled = true;
      try {
        const { data, error } = await sb.rpc('find_user_by_yor_id', { p_yor_id: yid }); if (error) throw error;
        const u = Array.isArray(data) ? data[0] : data; if (!u){ err.textContent = t('si.nf'); return; }
        const b = { kind: 'AMVORA', yorId: yid, name: u.display_name || dispId(yid), createdAt: Date.now() };
        await UserDataEngine.writeSub(UserContext.requireCtx().uid, 'beneficiaries', yid, b);
        Runtime.beneficiaries.push(Object.assign({ id: yid }, b)); S.q = ''; close(); redraw();
      } catch (e) { err.textContent = t('bn.err'); } finally { okb.disabled = false; }
    };
    okb.onclick = run; inp.onkeydown = e => { if (e.key === 'Enter') run(); }; setTimeout(() => { try { inp.focus(); } catch (e) { /* rien */ } }, 320);
  }
  function del(yid){
    const b = list().find(x => x.yorId === yid); if (!b) return; const E = escapeHtml;
    const close = R.overlay.open('<div class="omx-sheet ap-sheet"><h2>' + E(t('bn.delQ')) + '</h2><p class="ap-who" dir="auto">' + E(maskName(b.name || '')) + ' ' + apId(dispId(yid)) + '</p><button type="button" class="btn btn-danger btn-block" id="bn-del-ok">' + E(t('bn.del')) + '</button></div>', { kind: 'sheet' });
    const k = document.getElementById('bn-del-ok');
    k.onclick = async () => { k.disabled = true; try { await UserDataEngine.deleteSub(UserContext.requireCtx().uid, 'beneficiaries', b.id || yid); Runtime.beneficiaries = Runtime.beneficiaries.filter(x => x !== b); close(); redraw(); } catch (e) { k.disabled = false; toast(t('bn.err'), 'error'); } };
  }
  R.register({ beneficiaries: render });
  R.on(info => { if (info.id !== 'beneficiaries') return; const el = info.el, q = el.querySelector('#bn-q');
    if (q) q.oninput = () => { S.q = q.value; const l = el.querySelector('#bn-list'); if (l) l.innerHTML = rows(); };
    if (el.__bn) return; el.__bn = true;
    el.addEventListener('click', e => { const c = s => e.target.closest && e.target.closest(s); let b;
      if (c('[data-bn="add"]')) add(); else if ((b = c('[data-bn-del]'))) del(b.getAttribute('data-bn-del')); else if ((b = c('[data-bn-go]'))) OMXSend.to(b.getAttribute('data-bn-go')); }); });
  return { list };
})();
