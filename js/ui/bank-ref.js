'use strict';
/* 20.1.1.106 — la référence de la banque, donnée APRÈS le transfert (le propriétaire, 30/12/2026 : que les SMS repartent).
   L'application ne déplace pas l'argent : le SMS du destinataire, le reçu PDF et la vérification en ligne attendent la référence du paiement. L'administrateur
   l'écrit ici dès qu'il l'a (écran final du transfert, ou sous le reçu) ; le serveur la garde une fois pour toutes et demande le SMS aussitôt
   (RPC admin_transfer_reference). Ensuite, l'état RÉEL de chaque SMS (admin_sms_status) : jamais « remis » sans l'accusé du réseau.
   Aucune référence n'est proposée ni fabriquée ; le numéro d'Amvora (OMT + 8 chiffres) n'est pas celui de la banque. */
Object.assign(TR.en, {
  'br.ph':'Given by the bank','br.go':'Send SMS','br.go0':'Add','br.saved':'Reference saved','br.own':'This is the Amvora number. The bank’s one is needed.',
  'br.exists':'This transfer already has another reference.','br.who':'Open the account that made this transfer.','br.fail':'Not saved. Try again.',
  'br.to':'SMS to the recipient','br.you':'SMS to you','br.sms':'SMS','br.s.wait':'Asking the network…','br.s.none':'No SMS recorded','br.s.processing':'Being sent','br.s.accepted':'Accepted by the network','br.s.delivered':'Delivered','br.s.failed':'Not delivered'
});
Object.assign(TR.fr, {
  'br.ph':'Donnée par la banque','br.go':'Envoyer le SMS','br.go0':'Ajouter','br.saved':'Référence enregistrée','br.own':'C’est le numéro Amvora. Il faut celui de la banque.',
  'br.exists':'Ce transfert a déjà une autre référence.','br.who':'Ouvrez le compte qui a fait ce transfert.','br.fail':'Non enregistrée. Réessayez.',
  'br.to':'SMS au destinataire','br.you':'SMS à vous','br.sms':'SMS','br.s.wait':'Demande au réseau…','br.s.none':'Aucun SMS enregistré','br.s.processing':'Envoi en cours','br.s.accepted':'Accepté par le réseau','br.s.delivered':'Remis','br.s.failed':'Non remis'
});
Object.assign(TR.ar, {
  'br.ph':'يعطيه البنك','br.go':'إرسال الرسالة','br.go0':'إضافة','br.saved':'تم حفظ المرجع','br.own':'هذا رقم Amvora. المطلوب مرجع البنك.',
  'br.exists':'لهذا التحويل مرجع آخر محفوظ.','br.who':'افتح الحساب الذي أجرى هذا التحويل.','br.fail':'لم يُحفظ. حاول مرة أخرى.',
  'br.to':'رسالة المستلم','br.you':'رسالتك','br.sms':'الرسالة','br.s.wait':'جارٍ سؤال الشبكة…','br.s.none':'لا توجد رسالة مسجّلة','br.s.processing':'جارٍ الإرسال','br.s.accepted':'قبلتها الشبكة','br.s.delivered':'تم التسليم','br.s.failed':'لم تُسلَّم'
});
const BankRef = (() => {
  const E = escapeHtml, st = {};                                  /* par opération : { tid, sms, rows, n, timer } ; rien de tout cela n'est gardé après la fermeture */
  const clean = v => String(v == null ? '' : v).replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632)).replace(/\s+/g, '');
  const own = s => /^OMT\d{8}$/i.test(s);
  const ok = s => !own(s) && /^[0-9A-Za-z._-]{6,32}$/.test(s) && (s.match(/\d/g) || []).length >= 4 && new Set(s).size >= 3;      /* même règle que bankReference (credit-topup/lib.ts) et _rl_bank_ref (base) */
  const smsTo = p => /^968[79]\d{7}$/.test(String(p || '').replace(/\D/g, ''));                                                       /* un SMS ne part que vers un mobile d'Oman */
  const HASH = '<span class="br-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9.5 4 7.5 20M16.5 4l-2 16M4.5 9h16M3.5 15h16"/></svg></span>';
  const hm = v => { try { const d = new Date(v); return isNaN(d.getTime()) ? '' : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Muscat' }); } catch (e) { return ''; } };

  function rows(id) {
    const x = st[id] || {}, l = Array.isArray(x.rows) && x.rows.length ? x.rows.slice().sort((a, b) => (a.role === 'line' ? 0 : 1) - (b.role === 'line' ? 0 : 1)) : null;
    const one = (who, state, cls, ic, at) => '<p class="br-l ' + cls + '"><span>' + E(who) + '</span><b>' + (ic ? icon(ic, 15) : '') + E(state) + (at ? ' <i class="ltr" dir="ltr">' + E(at) + '</i>' : '') + '</b></p>';
    if (!l) return one(t('br.sms'), t(x.n >= 20 ? 'br.s.none' : 'br.s.wait'), 'wait');
    return l.map(s => { const k = TR.en['br.s.' + s.status] ? s.status : s.status === 'cancelled' ? 'failed' : 'processing';
      return one(t(s.role === 'admin' ? 'br.you' : 'br.to'), t('br.s.' + k), k, k === 'delivered' ? 'check' : k === 'failed' ? 'warn' : '', hm(k === 'delivered' && s.done_at || s.at)); }).join('');
  }
  /* o : { id, tid: référence déjà connue, sms: un SMS attend cette référence, at: écran (les écrans restent dans la page : un identifiant par écran) } */
  function html(o) {
    if (!o || !o.id) return '';
    let x = st[o.id] || (ok(clean(o.tid)) ? (st[o.id] = { tid: clean(o.tid), sms: !!o.sms }) : null);
    if (o.at === 'done'){ if (!o.sms) return ''; x = x || (st[o.id] = { tid: '', sms: true }); }   /* 20.1.1.107 : sur l'écran final le SMS est déjà demandé, rien à saisir */
    if (x && (x.tid || o.at === 'done')) return x.sms ? '<section class="br br-st" data-br-st="' + E(o.id) + '" role="status">' + rows(o.id) + '</section>' : '';
    const i = 'br-i-' + o.at;
    return '<section class="br" data-br="' + E(o.id) + '"><div class="br-in">' + HASH + '<span class="br-f"><label for="' + i + '">' + E(t('at.bref')) + '</label><input id="' + i + '" class="ltr" dir="ltr" maxlength="40" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="send" placeholder="' + E(t('br.ph')) + '"></span>' +
      '<button type="button" class="br-go">' + E(t(o.sms ? 'br.go' : 'br.go0')) + '</button></div><p class="wd-err br-e" role="alert"></p></section>';
  }
  /* relit l'état toutes les 3 s pendant une minute, tant que la ligne est à l'écran ; s'arrête quand chaque SMS a un état final */
  function watch(id) {
    const x = st[id]; if (!x || !x.sms) return; clearTimeout(x.timer); x.n = 0;
    const box = () => [...document.querySelectorAll('.screen.active [data-br-st]')].find(b => b.getAttribute('data-br-st') === String(id));
    const go = async () => {
      if (!box()) return; x.n++;
      try { const { data, error } = await sb.rpc('admin_sms_status', { p_tx: id }); if (!error && Array.isArray(data) && data.length) x.rows = data; } catch (e) { /* pas de réseau : l'état connu reste affiché */ }
      const b = box(); if (!b) return; const h = rows(id); if (b.innerHTML !== h) b.innerHTML = h;
      if (!((x.rows || []).length && x.rows.every(s => ['delivered', 'failed', 'cancelled'].includes(s.status))) && x.n < 20) x.timer = setTimeout(go, 3000);
    };
    go();
  }
  async function save(box) {
    const i = box.querySelector('input'), b = box.querySelector('.br-go'), err = box.querySelector('.br-e'), id = box.getAttribute('data-br'), v = clean(i.value);
    if (b.disabled) return; i.value = v;
    const say = m => { err.textContent = m; try { UIKit.haptic('error'); } catch (e) {} };
    if (!ok(v)) { say(t(own(v) ? 'br.own' : 'at.e.invalid_tid')); try { i.focus({ preventScroll: true }); } catch (e) {} return; }
    if (navigator.onLine === false) { toast(t('px.offlineSend'), 'error'); return; }
    err.textContent = ''; b.disabled = true; box.setAttribute('aria-busy', 'true');
    let res; try { res = await sb.rpc('admin_transfer_reference', { p_tx: id, p_tid: v }); } catch (e) { res = { error: e }; }
    b.disabled = false; box.removeAttribute('aria-busy');
    if (res.error || !res.data || !res.data.ok) {                 /* réponse perdue : le même envoi peut être refait, le serveur ne l'enregistre qu'une fois et n'envoie qu'un SMS */
      const k = (String(res.error && (res.error.message || res.error.code) || '').match(/[a-z]+(?:_[a-z]+)+|forbidden/) || [])[0];
      say(t(k === 'invalid_tid' ? 'at.e.invalid_tid' : k === 'reference_exists' ? 'br.exists' : k === 'not_found' || k === 'forbidden' ? 'br.who' : 'br.fail')); return;
    }
    st[id] = { tid: String(res.data.tid || v), sms: !!res.data.sms };
    (Runtime.transactions || []).forEach(x => { if (x.id === id) x.tid = st[id].tid; });
    try { UIKit.haptic('success'); } catch (e) {} toast(t('br.saved'), 'success');
    const s = box.closest('.screen'); if (s && s.classList.contains('active') && R.current() === s.id) R.go(s.id, { force: true });
    Promise.resolve().then(() => AuthEngine.hydrateRuntime()).catch(() => {});
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.br-go'); if (b) save(b.closest('.br')); });
  document.addEventListener('input', e => { const i = e.target; if (!i.closest || !i.closest('.br-f')) return; const v = clean(i.value); if (v !== i.value) i.value = v; i.closest('.br').querySelector('.br-e').textContent = ''; });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest && e.target.closest('.br-f')) { e.preventDefault(); save(e.target.closest('.br')); } });
  R.on(info => { const b = info && info.el && info.el.querySelector('[data-br-st]'); if (b) watch(b.getAttribute('data-br-st')); });
  resetRuntime.also.push(() => { Object.keys(st).forEach(k => { clearTimeout(st[k].timer); delete st[k]; }); });      /* une autre personne se connecte : plus rien de la précédente */
  return Object.freeze({ clean, ok, own, smsTo, html, watch, tidOf: id => (st[id] || {}).tid || '' });
})();
