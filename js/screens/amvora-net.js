'use strict';
/* ============================================================
   20.1.1.79 — RÉSEAU AMVORA (propriétaire, 28/12/2026 : « créer mon propre réseau pour des transactions internes uniquement, pas affaire
   de vrais réseaux »). Le registre PRIVÉ d'Amvora : chaque opération confirmée est scellée par le serveur dans un bloc relié au précédent
   par son empreinte (migrations 20261228_*). Rien n'est calculé ni inventé ici : hauteur, empreintes et dates viennent du serveur.
   Le nombre d'opérations, celles des autres et la vérification complète : le propriétaire seulement (décidé par le serveur).
   ============================================================ */
Object.assign(TR.fr, {
  'an.usb':'Copier le registre sur clé USB','an.f.h':'Dernière empreinte','an.f.bad':'Modifié au bloc {n}','an.f.tip':'Comparez la dernière empreinte avec celle de l’application.',
  'an.t':'Réseau Amvora','an.priv':'Registre privé','an.block':'Bloc {n}','an.sealed':'Scellé {t}','an.now':'à l’instant','an.s':'il y a {n} s','an.m':'il y a {n} min','an.h':'il y a {n} h','an.d':'il y a {n} j',
  'an.mine':'Mes opérations','an.none':'Aucune opération pour le moment','an.fp':'Empreinte','an.prev':'Bloc précédent','an.when':'Scellé le','an.ops':'Opérations','an.blocks':'Blocs','an.bl':'Bloc',
  'an.verify':'Vérifier le réseau','an.ok':'Réseau intact','an.okD':'{b} blocs et {n} opérations vérifiés','an.bad':'Le bloc {n} a été modifié','an.alt':'Opération modifiée : {r}',
  'an.err':'Réseau injoignable pour le moment','an.retry':'Réessayer','an.copied':'Empreinte copiée','an.in':'Scellé au bloc {n}','an.op':'{n} op.','an.net':'Réseau',
  'an.x':'Explorateur du réseau','an.xs':'La preuve d’une transaction et la chaîne des blocs, sur un site à part'
});
Object.assign(TR.en, {
  'an.usb':'Copy the ledger to a USB key','an.f.h':'Last fingerprint','an.f.bad':'Changed at block {n}','an.f.tip':'Compare the last fingerprint with the one in the app.',
  'an.t':'Amvora Network','an.priv':'Private ledger','an.block':'Block {n}','an.sealed':'Sealed {t}','an.now':'just now','an.s':'{n} s ago','an.m':'{n} min ago','an.h':'{n} h ago','an.d':'{n} d ago',
  'an.mine':'My operations','an.none':'No operation yet','an.fp':'Fingerprint','an.prev':'Previous block','an.when':'Sealed on','an.ops':'Operations','an.blocks':'Blocks','an.bl':'Block',
  'an.verify':'Check the network','an.ok':'Network intact','an.okD':'{b} blocks and {n} operations checked','an.bad':'Block {n} was changed','an.alt':'Changed operation: {r}',
  'an.err':'Network unreachable right now','an.retry':'Try again','an.copied':'Fingerprint copied','an.in':'Sealed in block {n}','an.op':'{n} ops','an.net':'Network',
  'an.x':'Network explorer','an.xs':'Proof of a transaction and the chain of blocks, on its own site'
});
Object.assign(TR.ar, {
  'an.usb':'نسخ السجل إلى مفتاح USB','an.f.h':'آخر بصمة','an.f.bad':'تغيير في الكتلة {n}','an.f.tip':'قارن آخر بصمة بالبصمة الظاهرة في التطبيق.',
  'an.t':'شبكة Amvora','an.priv':'سجل خاص','an.block':'الكتلة {n}','an.sealed':'خُتمت {t}','an.now':'الآن','an.s':'قبل {n} ث','an.m':'قبل {n} د','an.h':'قبل {n} س','an.d':'قبل {n} ي',
  'an.mine':'عملياتي','an.none':'لا توجد عمليات حتى الآن','an.fp':'البصمة','an.prev':'الكتلة السابقة','an.when':'تاريخ الختم','an.ops':'العمليات','an.blocks':'الكتل','an.bl':'الكتلة',
  'an.verify':'فحص الشبكة','an.ok':'الشبكة سليمة','an.okD':'تم فحص {b} كتلة و{n} عملية','an.bad':'تم تغيير الكتلة {n}','an.alt':'عملية معدّلة: {r}',
  'an.err':'تعذّر الوصول إلى الشبكة حالياً','an.retry':'إعادة المحاولة','an.copied':'تم نسخ البصمة','an.in':'خُتمت في الكتلة {n}','an.op':'{n} عملية','an.net':'الشبكة',
  'an.x':'مستكشف الشبكة','an.xs':'إثبات المعاملة وسلسلة الكتل في موقع مستقل'
});

const AmvoraNet = (() => {
  const ID = 'Amvora', EVERY = 20000, PAGE = 12, E = escapeHtml;
  const S = { blocks: [], mine: null, owner: false, entries: null, skew: 0, err: false, busy: false, paging: false, proof: {}, chk: null };
  const rpc = async (n, a) => { const { data, error } = await sb.rpc(n, a || {}); if (error) throw error; return data; };
  const short = h => h ? h.slice(0, 6) + '…' + h.slice(-6) : '';
  const head = () => S.blocks[0] || null;
  /* déconnexion : opérations et preuves de la personne partent ; une réponse encore en route est ignorée (gen) */
  let gen = 0; resetRuntime.also.push(() => { gen++; Object.assign(S, { blocks: [], mine: null, owner: false, entries: null, err: false, busy: false, paging: false, proof: {}, chk: null }); });
  function ago(at){ const s = Math.max(0, Math.round((Date.now() + S.skew - at) / 1000));
    return s < 5 ? t('an.now') : s < 60 ? tf('an.s', { n: s }) : s < 3600 ? tf('an.m', { n: Math.floor(s / 60) }) : s < 86400 ? tf('an.h', { n: Math.floor(s / 3600) }) : tf('an.d', { n: Math.floor(s / 86400) }); }
  function when(ms){ try { return new Intl.DateTimeFormat(LANG === 'ar' ? 'ar' : LANG, { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'Asia/Muscat' }).format(new Date(ms)); } catch(e){ return new Date(ms).toLocaleString(); } }
  /* le nom du réseau d'une opération : un envoi entre membres n'a jamais quitté Amvora */
  const isMine = x => !!x && (x.network === ID || String(x.kind || x.type || '').toUpperCase() === 'CRYPTO_TRANSFER');
  const tag = () => '<span class="an-tagn">' + (typeof appSymbol === 'function' ? appSymbol(18) : '') + '<span>' + E(t('an.t')) + '</span></span>';

  /* ---------- la chaîne ---------- */
  const face = (b, i, small) => '<i class="an-k" aria-hidden="true"></i><b class="ltr">' + b.height + '</b>' + (small && b.n != null ? '<small>' + E(tf('an.op', { n: b.n })) + '</small>' : '');
  const row = (n, press) => '<ol class="an-row"' + (press ? '' : ' aria-hidden="true"') + '>' + S.blocks.slice(0, n).map((b, i) => '<li class="an-b' + (i ? '' : ' now') + '" style="--i:' + i + '">' +
    (press ? '<button type="button" class="an-bt" data-an-block="' + b.height + '" aria-label="' + E(tf('an.block', { n: b.height })) + '">' + face(b, i, true) + '</button>' : face(b, i)) + '</li>').join('') + '</ol>';
  const wait = () => S.err ? '<div class="an-off"><p>' + E(t('an.err')) + '</p><button type="button" class="xw-b" data-an="retry">' + E(t('an.retry')) + '</button></div>' : '<div class="an-load skeleton" aria-hidden="true"></div>';
  const top = () => { const h = head(); return '<div class="an-top"><span class="an-tt"><b>' + E(t('an.t')) + '</b><small data-an-age>' + E(tf('an.sealed', { t: ago(h.at) })) + '</small></span><span class="an-hh"><small>' + E(t('an.bl')) + '</small><strong class="ltr" data-an-h>' + h.height + '</strong></span></div>'; };
  const cardIn = () => head() ? top() + row(5, false) : wait();
  const heroIn = () => head() ? top() + '<div class="an-sc" tabindex="-1">' + row(S.blocks.length, true) + '</div>' : wait();
  const card = () => '<div class="an-card" role="button" tabindex="0" data-nav="amvora-net" aria-label="' + E(t('an.t')) + '" data-an-card>' + cardIn() + '</div>';

  /* ---------- l'écran ---------- */
  function mineIn(){
    if (!S.mine) return S.err ? '' : skeletonRows(2);
    const l = S.mine.map(m => ({ m, x: (Runtime.transactions || []).find(y => y.id === m.id) })).filter(o => o.x);
    if (!l.length) return '<div class="omx-empty">' + icon('doc', 28) + '<b>' + E(t('an.none')) + '</b></div>';
    return '<div class="omx-list">' + l.map(o => { const x = o.x, inn = x.direction === 'IN', a = x.asset || x.currency || 'OMR';
      return '<button type="button" class="omx-row an-op" data-an-op="' + E(x.id) + '"><span class="an-oi' + (inn ? ' in' : '') + '" aria-hidden="true">' + icon(inn ? 'arrowDownRight' : 'arrowUpRight', 20) + '</span>' +
        '<span class="omx-rn"><b>' + E(opLabel(x) || t('an.ops')) + '</b><small>' + E(tf('an.block', { n: o.m.block })) + '</small></span><span class="an-oa ltr" dir="ltr">' + (Runtime.hideBalance ? '••••' : (inn ? '+' : '−') + (x.asset ? E(omxQty(x.amount, a)) : moneyHtml(CurrencyEngine.format(x.amount, a)))) + '</span></button>'; }).join('') + '</div>';
  }
  function ownIn(){
    if (!S.owner) return '';
    const c = S.chk, res = !c ? '' : c.err ? '<p class="an-res ko" role="status">' + icon('warn', 18) + '<span>' + E(t('an.err')) + '</span></p>'
      : c.ok ? '<p class="an-res ok" role="status">' + icon('check', 18) + '<span><b>' + E(t('an.ok')) + '</b><small>' + E(tf('an.okD', { b: c.blocks, n: c.entries })) + '</small></span></p>'
      : '<p class="an-res ko" role="alert">' + icon('warn', 18) + '<span><b>' + E(c.bad_block != null ? tf('an.bad', { n: c.bad_block }) : tf('an.alt', { r: dispId(String((c.altered || [])[0] || '')) })) + '</b></span></p>';
    return '<section class="omx-card an-own"><dl><div><dt>' + E(t('an.blocks')) + '</dt><dd class="ltr">' + (head() ? head().height + 1 : 0) + '</dd></div><div><dt>' + E(t('an.ops')) + '</dt><dd class="ltr">' + (S.entries || 0) + '</dd></div></dl>' + res +
      '<button type="button" class="btn btn-primary btn-block" data-an="verify">' + icon('shield', 18) + '<span>' + E(t('an.verify')) + '</span></button>' +
      '<button type="button" class="btn btn-secondary btn-block" data-an="usb">' + icon('download', 18) + '<span>' + E(t('an.usb')) + '</span></button>' +
      ('<button type="button" class="an-lk" data-nav="owner-rules"><span>' + E(t('or.t')) + '</span><span class="dir-flip">' + icon('chev', 16) + '</span></button>') + '</section>';
  }
  /* 20.1.1.83 — la clé à fonds (js/screens/usb-keys.js), ouverte à toute personne qui en détient une */
  const keyLink = () => '<button type="button" class="omx-card an-key" data-nav="usb"><span class="an-ki" aria-hidden="true">' + icon('key', 22) + '</span><span class="an-kt"><b>' + E(t('uk.t')) + '</b><small>' + E(t('uk.short')) + '</small></span><span class="dir-flip" aria-hidden="true">' + icon('chev', 16) + '</span></button>';
  /* 20.1.1.84 — le second site (/explorer) : lecture seule du même registre, avec sa propre connexion */
  const siteLink = () => '<a class="omx-card an-site" href="/explorer/" target="_blank" rel="noopener"><span class="an-ki" aria-hidden="true">' + icon('search', 22) + '</span><span class="an-kt"><b>' + E(t('an.x')) + '</b><small>' + E(t('an.xs')) + '</small></span><span class="dir-flip" aria-hidden="true">' + icon('chev', 16) + '</span></a>';
  function render(){
    return refTop(t('an.t')) + '<div class="screen-body omx-page an"><section class="omx-card an-hero"><span class="an-pv">' + E(t('an.priv')) + '</span><div id="an-hero">' + heroIn() + '</div></section>' + siteLink() + keyLink() +
      '<div id="an-own">' + ownIn() + '</div><section class="omx-card omx-sec"><div class="omx-sh"><h2>' + E(t('an.mine')) + '</h2></div><div id="an-mine">' + mineIn() + '</div></section></div>';
  }
  function paint(moved){
    const scr = document.querySelector('.screen.active'); if (!scr) return;
    const c = scr.querySelector('[data-an-card]'), h = scr.querySelector('#an-hero');
    if (c) c.innerHTML = cardIn();
    if (h){ const x = (h.querySelector('.an-sc') || {}).scrollLeft || 0; h.innerHTML = heroIn(); const n = h.querySelector('.an-sc'); if (n) n.scrollLeft = moved ? 0 : x; ownPaint(); const m = scr.querySelector('#an-mine'); if (m) m.innerHTML = mineIn(); }
    if (moved) scr.querySelectorAll('.an-row').forEach(r => r.classList.add('go'));
  }
  const ownPaint = () => { const o = document.getElementById('an-own'); if (o) o.innerHTML = ownIn(); };
  /* tête de chaîne légère ; la liste n'est relue que si un bloc est arrivé */
  async function read(force){
    if (S.busy) return; S.busy = true; const g = gen, was = head() ? head().height : -1;
    try {
      if (!force && was >= 0){ const c = await rpc('amvora_chain'); if (g !== gen) return; S.skew = c.now - Date.now(); if (c.height <= was) return; }
      const d = await rpc('amvora_list', { p_before: null, p_limit: PAGE }); if (g !== gen) return;
      const low = d.blocks.length ? d.blocks[d.blocks.length - 1].height : 0, rest = S.blocks.filter(b => b.height < low);
      S.skew = d.now - Date.now(); S.owner = !!d.owner; S.entries = d.entries; S.mine = d.mine || []; S.err = false;
      S.blocks = d.blocks.concat(rest.length && rest[0].height === low - 1 ? rest : []);
      paint(was >= 0 && head() && head().height > was);
    } catch(e){ if (g === gen){ S.err = true; if (!head()) paint(false); } }
    finally { if (g === gen) S.busy = false; }
  }
  async function older(sc){
    const last = S.blocks[S.blocks.length - 1]; if (S.paging || !last || last.height <= 0) return; S.paging = true; const g = gen;
    try { const d = await rpc('amvora_list', { p_before: last.height, p_limit: 24 }); if (g !== gen) return; S.blocks = S.blocks.concat(d.blocks || []); const x = sc.scrollLeft; sc.innerHTML = row(S.blocks.length, true); sc.scrollLeft = x; } catch(e){}
    finally { if (g === gen) S.paging = false; }
  }

  /* ---------- un bloc ---------- */
  const fpBtn = h => '<button type="button" class="an-fp" data-an-copy="' + E(h) + '" aria-label="' + E(t('an.fp') + ' ' + h) + '"><span dir="ltr">' + E(h) + '</span>' + icon('copy', 16) + '</button>';
  async function openBlock(h){
    const old = document.getElementById('an-sheet'); if (!old) R.overlay.open('<div class="omx-sheet an-sheet" id="an-sheet"></div>');
    const box = () => document.getElementById('an-sheet'), put = x => { const b = box(); if (b) b.innerHTML = x; };
    put('<div class="an-load skeleton" aria-hidden="true"></div>');
    try {
      const d = await rpc('amvora_block', { p_height: Number(h) }), top1 = head() && head().height === d.height;
      put('<div class="an-sh' + (top1 ? ' now' : '') + '"><i class="an-k" aria-hidden="true"></i><span><h2>' + E(tf('an.block', { n: d.height })) + '</h2><small>' + E(when(d.at)) + '</small></span></div>' +
        '<dl class="an-kv"><div><dt>' + E(t('an.fp')) + '</dt><dd>' + fpBtn(d.hash) + '</dd></div>' +
        (d.height > 0 ? '<div><dt>' + E(t('an.prev')) + '</dt><dd><button type="button" class="an-fp" data-an-block="' + (d.height - 1) + '"><span dir="ltr">' + E(short(d.prev)) + '</span><span class="dir-flip">' + icon('chev', 16) + '</span></button></dd></div>' : '') +
        (d.n != null ? '<div><dt>' + E(t('an.ops')) + '</dt><dd class="ltr">' + d.n + '</dd></div>' : '') + '</dl>' +
        (d.items.length ? '<div class="an-its">' + d.items.map(x => '<div class="an-it' + (x.intact ? '' : ' ko') + '"><span><b>' + E(opLabel(x) || t('an.ops')) + '</b><small dir="ltr">' + E(dispId(String(x.reference || ''))) + '</small></span><b class="ltr" dir="ltr">' + E(omxQty(x.amount, x.asset)) + '</b>' + icon(x.intact ? 'check' : 'warn', 16) + '</div>').join('') + '</div>' : ''));
    } catch(e){ put('<p class="an-off">' + E(t('an.err')) + '</p>'); }
  }
  async function verify(b){
    UIKit.loading(b, true);
    try { S.chk = await rpc('amvora_verify'); } catch(e){ S.chk = { err: true }; } finally { UIKit.loading(b, false); }
    ownPaint(); if (S.chk.ok) document.querySelectorAll('#an-hero .an-row').forEach(r => { r.classList.remove('go', 'scan'); void r.offsetWidth; r.classList.add('scan'); });
  }

  /* ---------- la copie pour clé USB : un seul fichier, qui recalcule lui-même toute la chaîne, hors ligne ---------- */
  function usbFile(d){
    const last = d.blocks[d.blocks.length - 1], data = JSON.stringify({ blocks: d.blocks, bad: t('an.f.bad'), ok: t('an.ok') }).replace(/</g, '\\u003c');
    const check = "(async()=>{const d=JSON.parse(document.getElementById('d').textContent),H=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('');" +
      "let prev='0'.repeat(64),bad=null,i=0;const ul=document.getElementById('ops');for(const b of d.blocks){let ok=b.h===i&&b.prev===prev&&b.n===b.ops.length;for(const o of b.ops){if(await H(o[1])!==o[0])ok=false;const li=document.createElement('li'),f=o[1].split('|');li.textContent=[b.h,o[2]||f[0],f[2],f[7],f[5],f[11]].join(' · ');ul.appendChild(li)}" +
      "if(await H(b.ops.map(o=>o[0]).join(''))!==b.root||await H(['AMVORA',b.h,b.prev,b.root,b.n,b.at].join('|'))!==b.hash)ok=false;if(!ok&&bad===null)bad=b.h;prev=b.hash;i++}" +
      "const r=document.getElementById('res');r.textContent=bad===null?d.ok:d.bad.replace('{n}',bad);r.dataset.ok=bad===null?'1':'0'})()";
    return '<!doctype html><html lang="' + LANG + '" dir="' + (LANG === 'ar' ? 'rtl' : 'ltr') + '"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + E(t('an.t')) + '</title>' +
      '<style>body{font:16px/1.5 system-ui,sans-serif;margin:24px auto;max-width:760px;padding:0 16px}#res{font-size:22px;font-weight:700}#res[data-ok="1"]{color:#0a7a50}#res[data-ok="0"]{color:#b3261e}code,li{font:13px/1.6 ui-monospace,monospace;word-break:break-all;direction:ltr}</style>' +
      '<h1>' + E(t('an.t')) + '</h1><p>' + E(when(d.now)) + ' · ' + E(t('an.blocks')) + ' ' + d.blocks.length + '</p><p id="res" role="status">…</p><p>' + E(t('an.f.h')) + '<br><code>' + E(last.hash) + '</code></p><p>' + E(t('an.f.tip')) + '</p><ul id="ops"></ul>' +
      '<script type="application/json" id="d">' + data + '<\/script><script>' + check + '<\/script></html>';
  }
  async function usb(b){
    UIKit.loading(b, true);
    try {
      const d = await rpc('amvora_export'), u = URL.createObjectURL(new Blob([usbFile(d)], { type: 'text/html' })), a = document.createElement('a');
      a.href = u; a.download = 'amvora-registre-' + new Date(d.now).toISOString().slice(0, 10) + '.html'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
    } catch(e){ S.chk = { err: true }; ownPaint(); } finally { UIKit.loading(b, false); }
  }

  /* ---------- la preuve d'une opération : lue une fois, gardée ---------- */
  async function proof(id){ if (S.proof[id]) return S.proof[id]; const g = gen; try { const d = await rpc('amvora_proof', { p_tx: id }); if (g === gen && d && d.block != null) S.proof[id] = d; return d || null; } catch(e){ return null; } }
  const lines = id => { const p = S.proof[id]; return p ? '<div><dt>' + E(t('an.bl')) + '</dt><dd><button type="button" class="an-fp" data-an-block="' + p.block + '"><span class="ltr">' + p.block + '</span><span class="dir-flip">' + icon('chev', 16) + '</span></button></dd></div>' +
    '<div><dt>' + E(t('an.fp')) + '</dt><dd><button type="button" class="an-fp" data-an-copy="' + E(p.digest) + '"><span dir="ltr">' + E(short(p.digest)) + '</span>' + icon('copy', 16) + '</button></dd></div>' : ''; };
  const kv = id => lines(id) || '<div data-an-lines="' + E(id) + '" hidden></div>';
  /* après un envoi : le bloc qui vient de le sceller se pose devant les précédents */
  function sealIn(id){ const p = S.proof[id]; if (!p) return '';
    const bl = [0, 1, 2, 3].map(i => p.block - i).filter(h => h >= 0);
    return '<div class="an-row go" aria-hidden="true">' + bl.map((h, i) => '<div class="an-b' + (i ? '' : ' now') + '" style="--i:' + i + '"><i class="an-k"></i><b class="ltr">' + h + '</b></div>').join('') + '</div><p class="an-in">' + icon('check', 18) + '<span>' + E(tf('an.in', { n: p.block })) + '</span></p>'; }
  const seal = id => '<section class="omx-card an-seal" data-an-seal="' + E(id) + '" aria-live="polite"' + (S.proof[id] ? '' : ' hidden') + '>' + sealIn(id) + '</section>';

  function bind(info){
    const el = info.el, c = el.querySelector('[data-an-card]'), s = el.querySelector('[data-an-seal][hidden]'), l = el.querySelector('[data-an-lines]'), id = s ? s.getAttribute('data-an-seal') : l ? l.getAttribute('data-an-lines') : '';
    if (id) proof(id).then(() => { if (!S.proof[id]) return; if (s && s.isConnected){ s.innerHTML = sealIn(id); s.hidden = false; } if (l && l.isConnected) l.outerHTML = lines(id); });
    if (!c && info.id !== 'amvora-net') return;
    const go = () => { if (document.visibilityState !== 'hidden') read(false); };
    read(info.id === 'amvora-net' || !head());
    const a = setInterval(go, EVERY), b = setInterval(() => { const h = head(); if (!h || document.visibilityState === 'hidden') return; el.querySelectorAll('[data-an-age]').forEach(x => { const v = tf('an.sealed', { t: ago(h.at) }); if (x.textContent !== v) x.textContent = v; }); }, 1000);
    R.onLeave(() => { clearInterval(a); clearInterval(b); });
    if (info.id === 'amvora-net') el.addEventListener('scroll', e => { const x = e.target; if (x.classList && x.classList.contains('an-sc') && x.scrollWidth - Math.abs(x.scrollLeft) - x.clientWidth < 160) older(x); }, true);
  }
  document.addEventListener('click', e => {
    const q = a => e.target.closest && e.target.closest('[' + a + ']'), b = q('data-an-block'), o = q('data-an-op'), c = q('data-an-copy'), k = q('data-an');
    if (b) openBlock(b.getAttribute('data-an-block'));
    else if (c) copyText(c.getAttribute('data-an-copy'), t('an.copied'));
    else if (o) TxDetail.open(o.getAttribute('data-an-op'));
    else if (k){ const w = k.getAttribute('data-an'); if (w === 'verify') verify(k); else if (w === 'usb') usb(k); else { e.stopPropagation(); S.err = false; paint(false); read(true); } }
  }, true);
  R.register({ 'amvora-net': render });
  R.on(i => { try { bind(i); } catch(e){ console.error('[amvora-net]', e); } });
  return { ID, card, tag, isMine, proof, kv, seal, openBlock, state: S };
})();
