'use strict';
/* ============================================================
   20.1.1.79 — MES RÈGLES (propriétaire, 28/12/2026 : « créer moi des règles qui sont à moi, à mon avantage, tout doit être comme mes règles »).
   Le SERVEUR décide qui est le propriétaire (platform_owner) : cet écran et son entrée n'existent que pour lui, un autre administrateur
   reçoit « forbidden ». Un seul enregistrement = un seul code ; chaque changement est gardé dans le journal avec les valeurs d'avant.
   ============================================================ */
Object.assign(TR.fr, {
  'or.t':'Mes règles','or.out':'Sorties','or.open':'Retraits crypto ouverts','or.member':'Vers un membre Amvora seulement','or.free':'Mon compte sans frais ni limite','or.wait':'Attente d’un nouveau portefeuille','or.none':'Aucune','or.h':'{n} h',
  'or.max':'Retraits en même temps, par personne','or.fees':'Mes frais par retrait','or.fee':'Frais','or.lim':'Maximum par retrait','or.nolim':'Sans limite','or.upto':'max. {v}','or.free0':'Gratuit','or.save':'Enregistrer mes règles','or.saved':'Vos règles sont en place','or.ok':'Valider',
  'or.eFee':'Entrez des frais valides.','or.eMax':'Entrez un maximum valide, ou laissez vide.','or.eGone':'Seul le propriétaire peut changer les règles.','or.eSave':'Les règles n’ont pas été enregistrées. Réessayez.','or.eLoad':'Les règles n’ont pas pu être lues.'
});
Object.assign(TR.en, {
  'or.t':'My rules','or.out':'Withdrawals','or.open':'Crypto withdrawals open','or.member':'To an Amvora member only','or.free':'My account: no fee, no limit','or.wait':'Waiting time for a new wallet','or.none':'None','or.h':'{n} h',
  'or.max':'Withdrawals at the same time, per person','or.fees':'My fee per withdrawal','or.fee':'Fee','or.lim':'Maximum per withdrawal','or.nolim':'No limit','or.upto':'max. {v}','or.free0':'Free','or.save':'Save my rules','or.saved':'Your rules are in place','or.ok':'Confirm',
  'or.eFee':'Enter a valid fee.','or.eMax':'Enter a valid maximum, or leave it empty.','or.eGone':'Only the owner can change the rules.','or.eSave':'The rules were not saved. Try again.','or.eLoad':'The rules could not be read.'
});
Object.assign(TR.ar, {
  'or.t':'قواعدي','or.out':'السحب','or.open':'سحب العملات الرقمية مفتوح','or.member':'إلى عضو في Amvora فقط','or.free':'حسابي بلا رسوم ولا حد','or.wait':'انتظار المحفظة الجديدة','or.none':'بلا انتظار','or.h':'{n} س',
  'or.max':'عدد عمليات السحب في الوقت نفسه لكل شخص','or.fees':'رسومي على كل سحب','or.fee':'الرسوم','or.lim':'الحد الأقصى لكل سحب','or.nolim':'بلا حد','or.upto':'الحد {v}','or.free0':'مجاني','or.save':'حفظ قواعدي','or.saved':'تم تطبيق قواعدك','or.ok':'تأكيد',
  'or.eFee':'أدخل رسوماً صحيحة.','or.eMax':'أدخل حداً صحيحاً أو اتركه فارغاً.','or.eGone':'المالك وحده يمكنه تغيير القواعد.','or.eSave':'لم تُحفظ القواعد. حاول مرة أخرى.','or.eLoad':'تعذّرت قراءة القواعد.'
});

const OwnerRules = (() => {
  const E = escapeHtml, WAITS = [0, 12, 24, 48, 72], S = { vault: null, asked: 0, r: null, d: null, err: false, busy: false };
  let gen = 0; resetRuntime.also.push(() => { gen++; S.vault = S.r = S.d = null; S.asked = 0; S.err = S.busy = false; });
  const isOwner = () => !!(S.vault && S.vault.owner);
  async function vault(force){
    if (S.vault && !force) return S.vault; const g = gen; S.asked = Date.now();
    try { const { data, error } = await sb.rpc('vault_rules'); if (!error && data && g === gen){ S.vault = data; fill(); } } catch(e){}
    return S.vault;
  }
  const clone = x => JSON.parse(JSON.stringify(x)), dirty = () => !!(S.r && S.d && JSON.stringify(S.r) !== JSON.stringify(S.d));
  const redraw = () => { if (R.current() === 'owner-rules'){ const b = document.querySelector('#owner-rules .screen-body'), y = b ? b.scrollTop : 0; R.go('owner-rules', { force: true }); const n = document.querySelector('#owner-rules .screen-body'); if (n) n.scrollTop = y; } };
  async function load(){
    S.err = false; const g = gen;
    try { const { data, error } = await sb.rpc('owner_rules_get'); if (error) throw error; if (g !== gen) return; S.r = data; S.d = clone(data); }
    catch(e){ if (/forbidden/.test(String(e && e.message))){ if (R.current() === 'owner-rules') R.go('account', { replace: true }); return; } S.err = true; }   /* une autre personne : cet écran n'existe pas pour elle */
    redraw();
  }

  const sw = (k, label, ic) => '<div class="or-row"><span class="or-ic" aria-hidden="true">' + icon(ic, 20) + '</span><b id="or-l-' + k + '">' + E(t(label)) + '</b><button type="button" class="switch" role="switch" aria-checked="' + !!S.d[k] + '" aria-labelledby="or-l-' + k + '" data-or-sw="' + k + '"></button></div>';
  const seg = (k, label, list, txt) => '<div class="or-blk"><h3 id="or-l-' + k + '">' + E(t(label)) + '</h3><div class="or-seg" role="group" aria-labelledby="or-l-' + k + '">' + list.map(v => '<button type="button" data-or-seg="' + k + ':' + v + '" aria-pressed="' + (Number(S.d[k]) === v) + '">' + E(txt(v)) + '</button>').join('') + '</div></div>';
  function exitRow(x, i){
    const n = OMX_NETWORKS[x.network] || { name: x.network, std: '' };
    return '<button type="button" class="omx-row or-x" data-or-x="' + i + '"><span class="or-lg">' + omxLogo(x.asset, 38) + omxNetLogo(x.network, 18) + '</span><span class="omx-rn"><b>' + E(x.asset) + '</b><small>' + E(n.name) + '</small></span>' +
      '<span class="or-v"><b class="ltr" dir="ltr">' + E(Number(x.fee) > 0 ? omxQty(x.fee, x.asset) : t('or.free0')) + '</b><small>' + (x.max == null ? E(t('or.nolim')) : E(tf('or.upto', { v: omxQty(x.max, x.asset) }))) + '</small></span><span class="hub-chev dir-flip" aria-hidden="true">' + icon('chev', 16) + '</span></button>';
  }
  function render(){
    const top = refTop(t('or.t'));
    if (!S.d) return top + '<div class="screen-body omx-page or"><section class="omx-card omx-sec">' + (S.err ? '<div class="omx-block">' + icon('warn', 28) + '<p>' + E(t('or.eLoad')) + '</p><button type="button" class="omx-retry" data-or="reload">' + E(t('an.retry')) + '</button></div>' : skeletonRows(5)) + '</section></div>';
    return top + '<div class="screen-body omx-page or"><section class="omx-card or-card">' + OwnerMail.card() + '</section><section class="omx-card or-card"><h2>' + E(t('or.out')) + '</h2>' + sw('withdraw_enabled', 'or.open', 'withdraw') + sw('ext_wallet_required', 'or.member', 'user') + sw('owner_free', 'or.free', 'shield') + '</section>' +
      '<section class="omx-card or-card">' + seg('ext_wallet_wait_hours', 'or.wait', WAITS.indexOf(Number(S.d.ext_wallet_wait_hours)) < 0 ? WAITS.concat(Number(S.d.ext_wallet_wait_hours)).sort((a, b) => a - b) : WAITS, v => v ? tf('or.h', { n: v }) : t('or.none')) + seg('ext_max_open', 'or.max', [1, 2, 3], v => String(v)) + '</section>' +
      '<section class="omx-card omx-sec or-fees"><div class="omx-sh"><h2>' + E(t('or.fees')) + '</h2></div><div class="omx-list">' + S.d.exits.map(exitRow).join('') + '</div></section>' +
      '<div class="or-bar' + (dirty() ? ' on' : '') + '"><button type="button" class="btn btn-primary btn-block" id="or-save"' + (dirty() ? '' : ' disabled') + '>' + icon('lock', 18) + '<span>' + E(t('or.save')) + '</span></button></div></div>';
  }
  /* une crypto sur un réseau : ses frais et son maximum */
  function edit(i){
    const x = S.d.exits[i], n = OMX_NETWORKS[x.network] || { name: x.network }, plain = v => v == null ? '' : String(Number(v).toFixed(8)).replace(/\.?0+$/, '');
    const fld = (id, label, v, ph) => '<label for="' + id + '">' + E(t(label)) + '</label><div class="wd-amt-in"><input id="' + id + '" inputmode="decimal" autocomplete="off" dir="ltr" value="' + E(v) + '" placeholder="' + E(ph) + '"><span class="ltr">' + E(x.asset) + '</span></div><p class="wd-err" id="' + id + '-e" role="alert"></p>';
    const close = R.overlay.open('<div class="omx-sheet or-sheet"><div class="or-sh"><span class="or-lg">' + omxLogo(x.asset, 44) + omxNetLogo(x.network, 20) + '</span><span><h2>' + E(x.asset) + '</h2><small>' + E(n.name) + '</small></span></div><div class="wd-amt">' + fld('or-fee', 'or.fee', plain(x.fee), '0') + fld('or-max', 'or.lim', plain(x.max), t('or.nolim')) + '</div><button type="button" class="btn btn-primary btn-block" id="or-ok">' + E(t('or.ok')) + '</button></div>');
    setTimeout(() => { const ok = document.getElementById('or-ok'); if (!ok) return; ok.onclick = () => {
      const val = id => String(document.getElementById(id).value || '').trim().replace(',', '.'), f = val('or-fee') || '0', m = val('or-max'), num = /^\d+(\.\d{0,8})?$/, bad = (id, k) => { document.getElementById(id + '-e').textContent = k ? t(k) : ''; return !!k; };
      if (bad('or-fee', !num.test(f) || Number(f) >= 1e6 ? 'or.eFee' : '') | bad('or-max', m && (!num.test(m) || !(Number(m) > 0)) ? 'or.eMax' : '')) return;
      x.fee = Number(f); x.max = m ? Number(m) : null; close(); redraw(); }; }, 40);
  }
  async function save(b){
    if (S.busy || !dirty()) return; S.busy = true; UIKit.loading(b, true);
    const p = {}; ['withdraw_enabled', 'ext_wallet_required', 'owner_free', 'ext_wallet_wait_hours', 'ext_max_open'].forEach(k => { if (S.d[k] !== S.r[k]) p[k] = S.d[k]; });
    const ex = S.d.exits.filter((x, i) => JSON.stringify(x) !== JSON.stringify(S.r.exits[i])); if (ex.length) p.exits = ex.map(x => ({ asset: x.asset, network: x.network, fee: Number(x.fee), max: x.max == null ? null : Number(x.max) }));
    try {
      const pin = await PinEngine.authorize(); if (!pin.ok){ if (pin.error) toast(t(pin.error), 'error'); return; }
      const { data, error } = await sb.rpc('owner_rules_set', { p_rules: p, p_pin_grant: pin.grant }); if (error) throw error;
      S.r = data; S.d = clone(data); await vault(true); OMXWithdraw.load(true); toast(t('or.saved'), 'success'); redraw();
    } catch(e){ toast(t(/forbidden/.test(String(e && (e.message || e.code) || '')) ? 'or.eGone' : 'or.eSave'), 'error'); }
    finally { S.busy = false; UIKit.loading(b, false); }
  }
  /* l'entrée du menu : la question est posée une fois, dès le premier écran d'un administrateur. Si la réponse arrive menu ouvert, la ligne
     prend la place gardée pour elle — l'écran n'est jamais redessiné sous le doigt. */
  const isAdm = () => !!(Runtime.ctx && Runtime.ctx.role === 'admin'), slots = [];
  const row = mk => isOwner() ? mk() : S.vault || !isAdm() ? '' : '<i hidden data-or-slot="' + (slots.push(mk) - 1) + '"></i>';
  const fill = () => { document.querySelectorAll('[data-or-slot]').forEach(n => { const mk = slots[n.getAttribute('data-or-slot')]; if (mk && isOwner()) n.outerHTML = mk(); else n.remove(); }); slots.length = 0; };
  function bind(info){
    const id = info.id, el = info.el;
    if (isAdm() && !S.vault && Date.now() - S.asked > 5000) vault();
    if (id !== 'owner-rules') return;
    if (!S.r && !S.err) load();
    const sv = el.querySelector('#or-save'); if (sv) sv.onclick = () => save(sv);
    if (el.__or) return; el.__or = true;
    el.addEventListener('click', e => { const q = a => e.target.closest && e.target.closest('[' + a + ']'), s = q('data-or-sw'), g = q('data-or-seg'), x = q('data-or-x');
      if (s){ const k = s.getAttribute('data-or-sw'); S.d[k] = !S.d[k]; s.setAttribute('aria-checked', String(S.d[k])); }
      else if (g){ const p = g.getAttribute('data-or-seg').split(':'); S.d[p[0]] = Number(p[1]); g.parentNode.querySelectorAll('button').forEach(y => y.setAttribute('aria-pressed', String(y === g))); }
      else if (x) return edit(Number(x.getAttribute('data-or-x'))); else if (q('data-or')) return load(); else return;
      const b = el.querySelector('#or-save'); if (b){ b.disabled = !dirty(); b.parentNode.classList.toggle('on', !b.disabled); } });
  }
  R.register({ 'owner-rules': render });
  R.on(i => { try { bind(i); } catch(e){ console.error('[owner-rules]', e); } });
  return { vault, isOwner, row, state: S };
})();
