'use strict';
/* ============================================================
   20.1.1.79 — PORTEFEUILLES EXTERNES (propriétaire, 28/12/2026 : « le destinataire doit obligatoirement avoir son propre compte Amvora »,
   « un système pour transférer dans son wallet externe »). Enregistrés avec le code, utilisables après l'attente fixée dans « Mes règles » ;
   toute sortie est contrôlée par le SERVEUR. Les règles affichées sont celles en vigueur (vault_rules), jamais une phrase figée.
   ============================================================ */
Object.assign(TR.fr, {
  'xw.t':'Portefeuilles externes','xw.d':'Vos wallets hors Amvora','xw.add':'Ajouter un portefeuille','xw.none':'Aucun portefeuille enregistré','xw.name':'Nom','xw.namePh':'Ledger, Trust Wallet…','xw.save':'Enregistrer',
  'xw.ready':'Prêt','xw.wait':'Prêt le {t}','xw.rm':'Supprimer','xw.rmQ':'Supprimer « {n} » ?','xw.added':'Portefeuille enregistré','xw.removed':'Portefeuille supprimé','xw.mine':'Mes portefeuilles','xw.send':'Envoyer',
  'xw.rules':'Règles du coffre','xw.r1':'Une crypto ne sort que vers le portefeuille d’un membre Amvora.','xw.r2':'Un nouveau portefeuille attend {n} heures avant de recevoir.','xw.r3':'Chaque sortie demande votre code, puis une validation.','xw.r4':'Un envoi parti vers l’extérieur est définitif.',
  'xw.okMine':'Votre portefeuille','xw.okMember':'Membre Amvora vérifié','xw.unk':'Ce portefeuille n’appartient à aucun membre Amvora.','xw.waiting':'Ce portefeuille sera prêt le {t}.','xw.reg':'C’est le mien, l’enregistrer',
  'xw.e.name':'Donnez un nom (2 lettres au moins).','xw.e.wallet_exists':'Ce portefeuille est déjà enregistré.','xw.e.wallet_limit':'Limite de 20 portefeuilles atteinte.',
  'wd.e.recipient_not_member':'Ce portefeuille n’appartient à aucun membre Amvora.','wd.e.wallet_waiting':'Ce portefeuille est encore en attente.',
});
Object.assign(TR.en, {
  'xw.t':'External wallets','xw.d':'Your wallets outside Amvora','xw.add':'Add a wallet','xw.none':'No saved wallet','xw.name':'Name','xw.namePh':'Ledger, Trust Wallet…','xw.save':'Save',
  'xw.ready':'Ready','xw.wait':'Ready on {t}','xw.rm':'Remove','xw.rmQ':'Remove “{n}”?','xw.added':'Wallet saved','xw.removed':'Wallet removed','xw.mine':'My wallets','xw.send':'Send',
  'xw.rules':'Vault rules','xw.r1':'Crypto only leaves to the wallet of an Amvora member.','xw.r2':'A new wallet waits {n} hours before it can receive.','xw.r3':'Every withdrawal needs your code, then an approval.','xw.r4':'Once sent outside, a transfer is final.',
  'xw.okMine':'Your wallet','xw.okMember':'Verified Amvora member','xw.unk':'This wallet does not belong to any Amvora member.','xw.waiting':'This wallet will be ready on {t}.','xw.reg':'It is mine, save it',
  'xw.e.name':'Enter a name (at least 2 letters).','xw.e.wallet_exists':'This wallet is already saved.','xw.e.wallet_limit':'You have reached the limit of 20 wallets.',
  'wd.e.recipient_not_member':'This wallet does not belong to any Amvora member.','wd.e.wallet_waiting':'This wallet is still waiting.',
});
Object.assign(TR.ar, {
  'xw.t':'المحافظ الخارجية','xw.d':'محافظك خارج Amvora','xw.add':'إضافة محفظة','xw.none':'لا توجد محفظة محفوظة','xw.name':'الاسم','xw.namePh':'Ledger، Trust Wallet…','xw.save':'حفظ',
  'xw.ready':'جاهزة','xw.wait':'جاهزة في {t}','xw.rm':'إزالة','xw.rmQ':'إزالة «{n}»؟','xw.added':'تم حفظ المحفظة','xw.removed':'تمت إزالة المحفظة','xw.mine':'محافظي','xw.send':'إرسال',
  'xw.rules':'قواعد الخزنة','xw.r1':'لا تخرج العملات إلا إلى محفظة عضو في Amvora.','xw.r2':'تنتظر المحفظة الجديدة {n} ساعة قبل أن تستقبل.','xw.r3':'كل عملية خروج تتطلب رمزك ثم الموافقة.','xw.r4':'التحويل المرسل إلى الخارج نهائي.',
  'xw.okMine':'محفظتك','xw.okMember':'عضو Amvora موثّق','xw.unk':'هذه المحفظة لا تخص أي عضو في Amvora.','xw.waiting':'ستكون هذه المحفظة جاهزة في {t}.','xw.reg':'هذه محفظتي، احفظها',
  'xw.e.name':'أدخل اسماً (حرفان على الأقل).','xw.e.wallet_exists':'هذه المحفظة محفوظة من قبل.','xw.e.wallet_limit':'بلغت الحد الأقصى: 20 محفظة.',
  'wd.e.recipient_not_member':'هذه المحفظة لا تخص أي عضو في Amvora.','wd.e.wallet_waiting':'هذه المحفظة لا تزال قيد الانتظار.',
});

const ExtWallets = (() => {
  const S = { list: null, err: false, f: {}, busy: false, at: 0 };
  let gen = 0; resetRuntime.also.push(() => { gen++; S.list = null; S.f = {}; S.at = 0; S.err = S.busy = false; });
  const mask = a => a.length > 16 ? a.slice(0, 8) + '…' + a.slice(-6) : a;
  const dt = v => { try { return new Date(v).toLocaleString(LANG === 'ar' ? 'ar-OM-u-nu-latn' : LANG === 'fr' ? 'fr-FR' : 'en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch(e){ return ''; } };
  const ready = w => new Date(w.opens_at).getTime() <= Date.now();
  const errOf = e => { const m = String(e && (e.message || e.code) || ''), k = (m.match(/[a-z_]{5,}/g) || []); const x = k.find(c => TR.en['xw.e.' + c]); if (x) return t('xw.e.' + x); const y = k.find(c => TR.en['wd.e.' + c]); return t(y ? 'wd.e.' + y : 'wd.e.unknown'); };
  async function load(){ const g = gen; S.at = Date.now(); try { const { data, error } = await sb.rpc('ext_wallet_list'); if (error) throw error; if (g !== gen) return []; S.list = data || []; S.err = false; } catch(e){ S.err = true; } return S.list || []; }
  const redraw = id => { if (R.current() === id) R.go(id, { force: true }); };
  function row(w){
    const ok = ready(w), n = OMX_NETWORKS[w.network] || { name: w.network };
    return '<div class="omx-row xw-row">' + omxNetLogo(w.network, 40) + '<span class="omx-rn"><b><bdi>' + escapeHtml(w.label) + '</bdi></b><small class="xw-a" dir="ltr">' + escapeHtml(mask(w.address)) + '</small><small class="xw-st ' + (ok ? 'ok' : 'wait') + '">' + escapeHtml(ok ? t('xw.ready') + ' · ' + n.name : tf('xw.wait', { t: dt(w.opens_at) })) + '</small></span>' +
      '<span class="xw-act">' + (ok ? '<button type="button" class="xw-b" data-xw-send="' + escapeHtml(w.id) + '">' + escapeHtml(t('xw.send')) + '</button>' : '') + '<button type="button" class="xw-b rm" data-xw-rm="' + escapeHtml(w.id) + '">' + escapeHtml(t('xw.rm')) + '</button></span></div>';
  }
  function rules(){
    const v = OwnerRules.state.vault; if (!v) return '';
    const l = []; if (!v.free){ if (v.member_only) l.push(['user', t('xw.r1')]); if (v.wait_hours > 0) l.push(['clock', tf('xw.r2', { n: v.wait_hours })]); } l.push(['lock', t('xw.r3')], ['shield', t('xw.r4')]);
    return '<section class="omx-card xw-rules"><h2>' + escapeHtml(t('xw.rules')) + '</h2><ul>' + l.map(x => '<li>' + icon(x[0], 20) + '<span>' + escapeHtml(x[1]) + '</span></li>').join('') + '</ul></section>';
  }
  function render(){
    const l = S.list, list = l ? (l.length ? '<div class="omx-list">' + l.map(row).join('') + '</div>' : '<div class="omx-empty">' + icon('shield', 30) + '<b>' + escapeHtml(t('xw.none')) + '</b></div>')
      : S.err ? '<div class="omx-block">' + icon('warn', 28) + '<p>' + escapeHtml(t('wd.loadErr')) + '</p><button class="omx-retry" data-xw="reload">' + escapeHtml(t('wd.retry')) + '</button></div>' : skeletonRows(2);
    return refTop(t('xw.t')) + '<div class="screen-body omx-page xw"><section class="omx-card omx-sec"><div class="omx-sh"><h2>' + escapeHtml(t('xw.mine')) + '</h2></div>' + list + '</section>' +
      '<button type="button" class="btn btn-primary btn-block" data-xw="add">' + escapeHtml(t('xw.add')) + '</button>' +
      rules() + '</div>';
  }
  function renderAdd(){
    const f = S.f, n = f.net ? OMX_NETWORKS[f.net] : null;
    return refTop(t('xw.add')) + '<div class="screen-body omx-page wd-form xw"><section class="omx-card omx-sec"><div class="omx-sh"><h2>' + escapeHtml(t('wd.network')) + '</h2></div><div class="omx-grid xw-nets" role="group">' +
        Object.keys(OMXWithdraw.ADDR).map(k => '<button type="button" class="omx-pick' + (k === f.net ? ' on' : '') + '" data-xw-net="' + k + '" aria-pressed="' + (k === f.net) + '">' + omxNetLogo(k, 34) + '<b data-latin>' + escapeHtml(OMX_NETWORKS[k].std) + '</b></button>').join('') + '</div><p class="wd-err" id="xw-e-net" role="alert"></p></section>' +
      '<section class="omx-card wd-fields"><label for="xw-addr">' + escapeHtml(t('wd.address')) + '</label><input id="xw-addr" class="input ltr" dir="ltr" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="' + escapeHtml(t('wd.addrPh')) + '" value="' + escapeHtml(f.addr || '') + '"><p class="wd-err" id="xw-e-addr" role="alert"></p>' +
        (n && n.memo ? '<label for="xw-memo">' + escapeHtml(t('wd.memo')) + '</label><input id="xw-memo" class="input ltr" dir="ltr" inputmode="numeric" maxlength="10" value="' + escapeHtml(f.memo || '') + '"><p class="wd-err" id="xw-e-memo" role="alert"></p>' : '') +
        '<label for="xw-name">' + escapeHtml(t('xw.name')) + '</label><input id="xw-name" class="input" dir="auto" maxlength="40" autocomplete="off" placeholder="' + escapeHtml(t('xw.namePh')) + '" value="' + escapeHtml(f.name || '') + '"><p class="wd-err" id="xw-e-name" role="alert"></p></section>' +
      '<button type="button" class="btn btn-primary btn-block" id="xw-save">' + icon('lock', 18) + '<span>' + escapeHtml(t('xw.save')) + '</span></button></div>';
  }
  async function save(btn){
    const f = S.f, e = {}, a = String(f.addr || '').trim(), memo = String(f.memo || '').trim(), n = OMX_NETWORKS[f.net];
    if (!n) e.net = t('wd.err.net'); else if (!OMXWithdraw.ADDR[f.net].test(a)) e.addr = tf('wd.err.addr', { n: n.name });
    if (n && n.memo && memo && !/^\d{1,10}$/.test(memo)) e.memo = t('wd.err.memo');
    if (String(f.name || '').trim().length < 2) e.name = t('xw.e.name');
    ['net', 'addr', 'memo', 'name'].forEach(k => { const x = document.getElementById('xw-e-' + k); if (x) x.textContent = e[k] || ''; });
    if (Object.keys(e).length || S.busy) return;
    S.busy = true; UIKit.loading(btn, true);
    try {
      const pin = await PinEngine.authorize(); if (!pin.ok){ if (pin.error) toast(t(pin.error), 'error'); return; }
      const { error } = await sb.rpc('ext_wallet_add', { p_network: f.net, p_address: a, p_label: String(f.name).trim(), p_memo: n.memo && memo ? memo : null, p_pin_grant: pin.grant }); if (error) throw error;
      S.f = {}; await load(); toast(t('xw.added'), 'success'); R.go('ext-wallets', { replace: true });
    } catch(x){ toast(errOf(x), 'error'); }
    finally { S.busy = false; UIKit.loading(btn, false); }
  }
  function add(net, addr){ S.f = { net: net || '', addr: addr || '' }; R.go('ext-wallet-add'); }
  /* formulaire de retrait : mes portefeuilles prêts pour ce réseau, et la réponse du serveur sur l'adresse tapée */
  const picks = (net, addr) => { const l = (S.list || []).filter(w => w.network === net && ready(w)); return l.length ? '<div class="xw-picks" role="group" aria-label="' + escapeHtml(t('xw.mine')) + '">' + l.map(w => '<button type="button" class="xw-p" data-xw-pick="' + escapeHtml(w.id) + '" aria-pressed="' + (w.address === addr) + '">' + icon('wallet', 16) + '<span dir="auto">' + escapeHtml(w.label) + '</span></button>').join('') + '</div>' : ''; };
  async function check(net, addr){ try { const { data, error } = await sb.rpc('ext_wallet_check', { p_network: net, p_address: addr }); return error ? null : data; } catch(e){ return null; } }   /* pas de réponse : le serveur tranche à l'envoi */
  const verdict = r => !r || !r.status || r.open ? '' : r.status === 'READY' ? '<p class="xw-v ok">' + icon('check', 16) + '<span>' + escapeHtml(t(r.mine ? 'xw.okMine' : 'xw.okMember')) + '</span></p>'
    : r.status === 'WAITING' ? '<p class="xw-v wait">' + icon('clock', 16) + '<span>' + escapeHtml(tf('xw.waiting', { t: dt(r.opens_at) })) + '</span></p>'
    : '<p class="xw-v ko">' + icon('warn', 16) + '<span>' + escapeHtml(t('xw.unk')) + '</span></p><button type="button" class="xw-b" data-xw-reg>' + escapeHtml(t('xw.reg')) + '</button>';
  function bind(info){
    const id = info.id, el = info.el;
    if (id === 'ext-wallets'){ const o = OwnerRules.state, a = Date.now() - S.at > 5000, v = Date.now() - o.asked > 5000; if (a || (v && !o.vault)) Promise.all([a ? load() : 0, v ? OwnerRules.vault(true) : 0]).then(() => redraw(id)); }   /* les deux heures sont posées même en cas d'échec : jamais de boucle */
    if (id === 'ext-wallet-add'){ [['xw-addr', 'addr'], ['xw-memo', 'memo'], ['xw-name', 'name']].forEach(x => { const i = el.querySelector('#' + x[0]); if (i) i.oninput = () => { S.f[x[1]] = i.value; }; }); const b = el.querySelector('#xw-save'); if (b) b.onclick = () => save(b); }
    if (['ext-wallets', 'ext-wallet-add'].indexOf(id) === -1 || el.__xw) return; el.__xw = true;
    el.addEventListener('click', async e => {
      const q = s => e.target.closest(s), n = q('[data-xw-net]'), a = q('[data-xw]'), s = q('[data-xw-send]'), r = q('[data-xw-rm]');
      if (n){ S.f.net = n.getAttribute('data-xw-net'); redraw('ext-wallet-add'); }
      else if (a){ if (a.getAttribute('data-xw') === 'add') add(); else { S.err = false; await load(); redraw('ext-wallets'); } }
      else if (s){ const w = (S.list || []).find(x => x.id === s.getAttribute('data-xw-send')); if (w) OMXWithdraw.toWallet(w); }
      else if (r){ const w = (S.list || []).find(x => x.id === r.getAttribute('data-xw-rm')); if (!w || !(await OMXWithdraw.ask(tf('xw.rmQ', { n: w.label }), t('xw.rm'), t('wd.no')))) return;
        try { const { error } = await sb.rpc('ext_wallet_remove', { p_id: w.id }); if (error) throw error; await load(); toast(t('xw.removed'), 'success'); redraw('ext-wallets'); } catch(x){ toast(errOf(x), 'error'); } }
    });
  }
  R.register({ 'ext-wallets': render, 'ext-wallet-add': renderAdd });
  R.on(i => { try { bind(i); } catch(e){ console.error('[ext-wallets]', e); } });
  return { load, add, picks, check, verdict, state: S };
})();
