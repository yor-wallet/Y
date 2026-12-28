'use strict';

/* ============================================================================================================
   ENTRETIEN AUTOMATIQUE ET RÉGULATEUR DE PERFORMANCE (20.1.1.47, demande du propriétaire : « que tout tourne sans fatiguer le
   processeur du téléphone, avec un nettoyage automatique des données et fichiers inutiles »).

   Ce que fait ce module, seul, sans rien demander à la personne :
   1. NETTOYAGE (au repos, jamais pendant une saisie ou une transaction) :
      - écrans quittés depuis un moment : leur contenu est vidé (il est redessiné à l'ouverture ; l'écran actif et la cible du
        retour ne sont jamais touchés) ;
      - copies locales inutiles : le service worker supprime les anciennes versions et plafonne les copies de passage (sw.js) ;
      - mesures du navigateur (chronologie des ressources, repères) vidées.
      Il ne supprime JAMAIS une donnée de la personne : compte, soldes, opérations, bénéficiaires, réglages, clés, historique
      restent intacts (ils ne sont ni dans le contenu des écrans quittés, ni dans les copies locales de la coquille).
   2. RÉGULATEUR : si le téléphone fatigue (économiseur de batterie, batterie faible sans chargeur, économiseur de données, ou
      saccades mesurées plusieurs fois de suite), la classe html.w-lite est posée — flous en direct, fonds animés et boucles
      décoratives s'arrêtent (css/amvora-lite.css). Elle est retirée seule dès que le téléphone va mieux ; une classe posée par
      la capacité de l'appareil (omw.js) n'est jamais retirée.
   3. IMAGES : décodage hors du fil principal pour toutes, chargement différé pour celles des longues listes.
   ============================================================================================================ */
const Housekeeper = (() => {
  const D = document, ROOT = D.documentElement;
  const TAB_SCREENS = ['home', 'crypto', 'history', 'account', 'transfers', 'telecom', 'svc', 'exchange', 'markets', 'wallet', 'settings'];
  const SLEEP_MS = 45000, SLEEP_TAB_MS = 180000, EVERY_MS = 4 * 60 * 1000;
  const stats = { runs: 0, cleared: 0, removedCaches: 0, trimmed: 0, lite: false, why: '', last: 0 };
  const sig = { saveData: false, batteryLow: false, jank: false };
  let ownLite = false, calm = 0;

  const R_ = () => (typeof R !== 'undefined' ? R : null);
  const idle = (fn, ms) => { try { if (window.requestIdleCallback) return requestIdleCallback(fn, { timeout: ms || 4000 }); } catch (e) { /* rien */ } return setTimeout(fn, 300); };

  /* un écran vidé n'est jamais l'écran actif, ni la cible du retour (glisser pour revenir), ni en transition */
  function sleepScreens(){
    const r = R_(); if (!r) return 0;
    let cur = null, back = null; try { cur = r.current(); back = r.peekBack(); } catch (e) { return 0; }
    const now = Date.now(); let n = 0;
    D.querySelectorAll('#screens > .screen:not(.active)').forEach(el => {
      if (!el.firstChild || el.id === cur || el.id === back) return;
      if (el.classList.contains('ios-leaving') || el.classList.contains('ios-entering')) return;
      const left = el.__hkLeft; if (!left) return;
      if (now - left < (TAB_SCREENS.indexOf(el.id) >= 0 ? SLEEP_TAB_MS : SLEEP_MS)) return;
      el.innerHTML = ''; el.__hkLeft = 0; n++;
    });
    return n;
  }

  function clearMeasures(){
    try { performance.clearResourceTimings(); performance.clearMeasures(); performance.clearMarks(); } catch (e) { /* rien */ }
  }

  function askServiceWorker(){
    try { const c = navigator.serviceWorker && navigator.serviceWorker.controller; if (c) c.postMessage({ type: 'housekeep' }); } catch (e) { /* rien */ }
  }

  /* personne n'est en train de saisir ou de confirmer : pas de nettoyage pendant un geste, un champ actif ou une feuille ouverte */
  function busy(){
    try {
      if (D.hidden === false && D.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(D.activeElement.tagName)) return true;
      if (D.querySelector('.sc-run,.sc-drag,.is-loading,.loading-veil.on')) return true;
      const r = R_(); if (r && r.overlay && r.overlay.isOpen()) return true;
    } catch (e) { /* rien */ }
    return false;
  }

  function clean(force){
    if (!force && busy()) return null;
    stats.runs++; stats.last = Date.now();
    const n = sleepScreens(); stats.cleared += n;
    clearMeasures(); askServiceWorker();
    return { cleared: n };
  }

  /* ---------- régulateur : économie d'énergie ---------- */
  function setLite(on, why){
    const has = ROOT.classList.contains('w-lite');
    if (on && !has){ ROOT.classList.add('w-lite'); ownLite = true; stats.lite = true; stats.why = why || ''; }
    else if (!on && has && ownLite){ ROOT.classList.remove('w-lite'); ownLite = false; stats.lite = false; stats.why = ''; }
  }
  function evaluate(){
    const bad = sig.saveData || sig.batteryLow || sig.jank;
    if (bad){ calm = 0; setLite(true, sig.saveData ? 'save-data' : sig.batteryLow ? 'battery' : 'jank'); return; }
    if (++calm >= 3) setLite(false);
  }
  /* 20.1.1.76 — Safari (iPhone) ne donne ni les tâches longues ni la batterie : on mesure la cadence pendant une seconde, peu après l'ouverture,
     à chaque retour au premier plan, puis de temps en temps. En mode économie d'énergie, iOS passe de lui-même à 30 images par seconde : fonds et
     boucles s'arrêtent, puis reviennent seuls après trois mesures normales. */
  function pace(){
    return new Promise(done => {
      if (D.hidden) return done(null);
      let t0 = 0, last = 0, n = 0, slow = 0;
      const f = t => {
        if (!t0) t0 = t; else { n++; if (t - last > 25) slow++; }
        last = t;
        if (!D.hidden && t - t0 < 900) return requestAnimationFrame(f);
        if (n > 8){ sig.jank = slow / n > .6; evaluate(); }
        done(sig.jank);
      };
      requestAnimationFrame(f);
    });
  }
  function watchPace(){
    const types = (window.PerformanceObserver && PerformanceObserver.supportedEntryTypes) || [];
    if (types.indexOf('longtask') >= 0) return;
    const loop = ms => setTimeout(() => pace().then(() => loop(ownLite ? 20000 : 120000)), ms);
    loop(5000);
    D.addEventListener('visibilitychange', () => { if (!D.hidden) setTimeout(pace, 1500); });
  }
  function watch(){
    const read = evaluate;
    try { const c = navigator.connection; if (c){ sig.saveData = !!c.saveData; c.addEventListener && c.addEventListener('change', () => { sig.saveData = !!c.saveData; read(); }); } } catch (e) { /* rien */ }
    try {
      if (navigator.getBattery) navigator.getBattery().then(b => {
        const upd = () => { sig.batteryLow = !b.charging && b.level <= 0.2; read(); };
        b.addEventListener('levelchange', upd); b.addEventListener('chargingchange', upd); upd();
      }).catch(() => { /* rien */ });
    } catch (e) { /* rien */ }
    /* saccades : tâches longues (> 50 ms) comptées par fenêtres de 10 s ; plus de 8 dans deux fenêtres de suite = téléphone en difficulté */
    try {
      let count = 0, bad = 0;
      new PerformanceObserver(l => { if (!D.hidden) count += l.getEntries().length; }).observe({ type: 'longtask', buffered: false });
      setInterval(() => { if (D.hidden){ count = 0; return; } bad = count > 8 ? bad + 1 : 0; count = 0; sig.jank = bad >= 2; read(); }, 10000);
    } catch (e) { /* rien */ }
    try { watchPace(); } catch (e) { /* rien */ }
    read();
  }

  /* ---------- images : décodage hors du fil principal, chargement différé des longues listes ---------- */
  function tuneImage(img){
    try {
      if (!img.decoding || img.decoding === 'auto') img.decoding = 'async';
      if (!img.hasAttribute('loading') && img.closest && img.closest('.rv-list,.ds-list,.omx-list,.tx-list,.hx-list,.logo-grid')){
        const list = img.closest('.rv-list,.ds-list,.omx-list,.tx-list,.hx-list,.logo-grid');
        if (list && list.querySelectorAll('img').length > 12) img.loading = 'lazy';
      }
    } catch (e) { /* rien */ }
  }
  function images(){
    const host = D.getElementById('screens'); if (!host || !window.MutationObserver) return;
    let queue = [], pending = false;
    const flush = () => { pending = false; const q = queue; queue = []; q.forEach(tuneImage); };
    new MutationObserver(ms => {
      for (const m of ms) m.addedNodes.forEach(nd => {
        if (nd.nodeType !== 1) return;
        if (nd.tagName === 'IMG') queue.push(nd); else if (nd.querySelectorAll) nd.querySelectorAll('img').forEach(i => queue.push(i));
      });
      if (queue.length && !pending){ pending = true; idle(flush, 600); }
    }).observe(host, { childList: true, subtree: true });
  }

  function start(){
    const r = R_(); if (!r || start.done) return; start.done = true;
    /* date de départ de chaque écran quitté */
    r.on(info => { try { if (info.prevEl && info.prevEl !== info.el) info.prevEl.__hkLeft = Date.now(); if (info.el) info.el.__hkLeft = 0; } catch (e) { /* rien */ } });
    try { navigator.serviceWorker && navigator.serviceWorker.addEventListener('message', e => { const d = e.data; if (d && d.type === 'housekept'){ stats.removedCaches += d.removed || 0; stats.trimmed += d.trimmed || 0; } }); } catch (e) { /* rien */ }
    watch(); images();
    /* nettoyage : une première fois quelques secondes après le démarrage, puis toutes les 4 minutes, et à chaque passage en arrière-plan */
    setTimeout(() => idle(() => clean()), 20000);
    setInterval(() => { if (!D.hidden) idle(() => clean()); }, EVERY_MS);
    D.addEventListener('visibilitychange', () => { if (D.hidden) idle(() => clean(true)); });
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', () => setTimeout(start, 0)); else setTimeout(start, 0);

  /* signal(nom, valeur) : même chemin que les capteurs (utilisé par les essais) */
  function signal(k, v){ if (k in sig){ sig[k] = !!v; evaluate(); } }
  return { clean: () => clean(true), stats: () => Object.assign({}, stats), start, signal, pace };
})();
