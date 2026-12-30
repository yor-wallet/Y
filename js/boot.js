'use strict';

/* ============================================================
   BOOT
   ============================================================ */
/* Démarrage impossible : écran traduit avec « Réessayer » ; le détail technique va dans la console, jamais à l'écran. */
function showFatal(msg){
  try { Resilience.fatal(msg); } catch(e){ console.error('[boot]', msg, e); }
}
const BOOT_FAILS_KEY = 'fp.loadfail';
function bootFails(delta){
  try {
    if (delta === 0) { sessionStorage.removeItem(BOOT_FAILS_KEY); return 0; }
    const n = (parseInt(sessionStorage.getItem(BOOT_FAILS_KEY) || '0', 10) || 0) + (delta || 0);
    if (delta) sessionStorage.setItem(BOOT_FAILS_KEY, String(n));
    return n;
  } catch(e){ return 0; }
}

/* Raccourcis de l'icône (« Envoyer », « Cartes », « Historique ») : le lien d'ouverture est lu AVANT que le routeur ne réécrive l'adresse ;
   l'écran demandé s'ouvre une fois le compte ouvert (et le code saisi), par-dessus l'accueil. Liste blanche : jamais d'écran sensible ou d'étape au milieu d'un parcours. */
const LAUNCH_HASH = (() => { try { return location.hash || ''; } catch(e){ return ''; } })();
const DEEP_OK = ['wallet', 'markets', 'spot', 'deposit', 'withdraw', 'exchange', 'history', 'notifications', 'profile', 'settings', 'services', 'account', 'crypto', 'svc', 'owner-rules'];   /* 20.1.1.36 : « crypto » = accueil de la zone crypto (plus lié à FEATURES.crypto), « svc » = Paiements ; 20.1.1.104 : « owner-rules » = Mes règles (lien donné au propriétaire pour activer les e-mails ; rien ne s'y change sans son code, et le serveur ferme l'écran à toute autre personne) */
let _deepUsed = false;
function openHome(){
  R.go('home', { reset:true, force:true });
  if (_deepUsed || !LAUNCH_HASH) return;
  _deepUsed = true;
  try {
    const id = R.resolve(LAUNCH_HASH);
    if (id && id !== 'home' && DEEP_OK.indexOf(id) !== -1) R.go(id);
  } catch(e){ console.error('[deeplink]', e); }
}

function healServiceWorker(){
  try {
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) return false;
    if (sessionStorage.getItem('fp.swheal')) return false;
    sessionStorage.setItem('fp.swheal', '1');
    const reload = () => { try { location.reload(); } catch(e){ /* rien */ } };
    const regs = navigator.serviceWorker.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister())));
    const caches2 = window.caches ? caches.keys().then(ks => Promise.all(ks.filter(k => /^(yor|fp)-shell-/.test(k)).map(k => caches.delete(k)))) : Promise.resolve();
    Promise.all([regs, caches2]).then(reload, reload);
    return true;
  } catch(e){ return false; }
}

/* 20.9.10 — LA NOUVELLE VERSION ARRIVE SANS FERMER L'APPLICATION, ET SANS JAMAIS RECHARGER UNE PAGE DÉJÀ À JOUR.
   Une application installée (iPhone, Android) reste en mémoire : rouverte depuis l'écran d'accueil, elle reprend la page déjà
   chargée, donc l'ANCIENNE version, tant que le téléphone ne la ferme pas. Ici la page compare SA version à celle que le serveur
   annonce (le numéro écrit dans sw.js, lu sans copie intermédiaire) : au retour dans l'application, et une fois quelques secondes
   après le chargement (démarrage lent servi par la copie locale). Seule une DIFFÉRENCE déclenche un rechargement, à un moment SÛR :
   application en arrière-plan, ou sur un écran d'onglet (accueil, portefeuille, historique…) sans champ en cours de saisie ni feuille
   ouverte — jamais au milieu d'un envoi ou d'un formulaire : on attend le prochain écran sûr. Au plus UN rechargement automatique
   toutes les 2 minutes (si le serveur annonce une version que la page ne peut pas atteindre : jamais de boucle).
   20.9.9 se fiait à « le nouveau service worker vient de prendre la main » : à la première ouverture après une mise en ligne, la
   page, chargée du réseau donc déjà à jour, se rechargeait toute seule juste après la saisie du code (« il se recharge »). */
const AppUpdate = (() => {
  const SAFE = ['home', 'wallet', 'history', 'telecom', 'markets', 'notifications', 'profile', 'settings', 'account', 'services', 'crypto', 'login', 'transfers', 'svc'];
  const KEY = 'fp.upd', GAP = 120000, LATE = 6000;
  let pending = false, reloading = false, armed = false, busy = false;
  function safe(){
    try {
      if (document.hidden) return true;
      const a = document.activeElement;
      if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return false;
      if (R.overlay && R.overlay.isOpen()) return false;
      return SAFE.indexOf(R.current()) !== -1;
    } catch(e){ return false; }
  }
  /* Disjoncteur : sans stockage de session lisible on ne recharge pas tout seul (on ne saurait pas qu'on vient de le faire). */
  function allowed(){
    try { return Date.now() - (parseInt(sessionStorage.getItem(KEY) || '0', 10) || 0) > GAP; } catch(e){ return false; }
  }
  function maybe(){
    if (!pending || reloading || !safe() || !allowed()) return;
    reloading = true;
    try { sessionStorage.setItem(KEY, String(Date.now())); location.reload(); } catch(e){ reloading = false; }
  }
  /* la version annoncée par le serveur : sw.js n'est jamais servi ni gardé par le service worker (voir sw.js, « se met à jour lui-même ») */
  function deployed(){
    return fetch('sw.js?u=' + Date.now(), { cache: 'no-store' })
      .then(r => (r.ok ? r.text() : ''))
      .then(src => { const m = /\bCACHE\s*=\s*'fp-shell-v([^']+)'/.exec(src); return m ? m[1] : null; });
  }
  function check(){
    if (busy) return; busy = true;
    deployed().then(v => { if (v && v !== CONFIG.APP.version) pending = true; }).catch(() => {}).then(() => { busy = false; maybe(); });
  }
  function arm(){
    if (armed) return; armed = true;
    document.addEventListener('visibilitychange', () => { if (document.hidden) maybe(); else check(); });
    window.addEventListener('pageshow', e => { if (e.persisted) check(); });
    if (document.readyState === 'complete') setTimeout(check, LATE); else window.addEventListener('load', () => setTimeout(check, LATE));
    try { R.on(() => setTimeout(maybe, 400)); } catch(e){ /* rien */ }
  }
  return { arm, check, get pending(){ return pending; } };
})();

function boot(){
  if (boot._done) return; boot._done = true;
  try { Resilience.init(); } catch(e){ console.error(e); }
  ViewportEngine.init();
  V12.init();
  LANG = DeviceLang.get(); applyI18n();   /* first paint already in the phone's language */

  /* Supabase must be configured before anything else. */
  if (!initSupabase()){
    /* Le client Supabase n'a pas pu être chargé alors qu'un service worker contrôle la page : on le retire et on recharge UNE fois
       (aide les téléphones restés sur l'ancien service worker 12.11.0). Sinon : écran « Connexion impossible » avec « Réessayer ». */
    if (healServiceWorker()) return;
    showFatal('Supabase client unavailable (script not loaded or not configured).');
    return;
  }

  /* Sidebar placeholder is empty until first user hydration. */
  renderSidebar();

  (function bindBottomNavOnce(){
    const nav = document.getElementById('bottom-nav');
    if (!nav || nav.__bound) return;
    nav.__bound = true;
    nav.querySelectorAll('[data-nav]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        const n = el.getAttribute('data-nav');
        if (n === 'home') R.go('home');
        else if (n === 'history') R.go('history');
        else if (n === 'profile') R.go('profile');
        else if (n === 'crypto') R.go('crypto');
      });
    });
  })();

  const splashEl = document.getElementById('splash');
  if (splashEl) splashEl.innerHTML = Ribbons.html('black') + OpeningArt.splash(LANG);
  R.bind();
  UIKit.init();
  AppLock.init();
  YorDrawer.init();
  OfferSlot.init();
  try { Promos.init(); } catch(e){ console.error(e); }
  if (FEATURES.crypto){ try { NexWC.init(); } catch(e){ console.error(e); } }

  /* Subscribe to auth state. On ready we route the app. */
  let firstAuthEvent = true;
  /* L'écran d'ouverture reste au moins SPLASH_MIN ms depuis le chargement de la page (pas depuis l'événement d'authentification) */
  const reduced = (() => { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch(e){ return false; } })();
  /* 19.1.1 — the full opening animation once per browsing session; a reload or a return in the same tab only waits for the app (no 1.9 s pause) */
  const firstOpen = (() => { try { const k = 'dyt_splash_seen', seen = sessionStorage.getItem(k) === '1'; sessionStorage.setItem(k, '1'); return !seen; } catch(e){ return true; } })();
  const SPLASH_MIN = typeof window.__FP_SPLASH_MIN === 'number' ? window.__FP_SPLASH_MIN : (reduced ? 500 : firstOpen ? 2300 : 400);   /* __FP_SPLASH_MIN : crochet de test */
  const splashT0 = Date.now();
  const splashWait = () => Math.max(250, SPLASH_MIN - (Date.now() - splashT0));
  AuthEngine.subscribe((signedIn, authEvent) => {
    if (signedIn && authEvent === 'PASSWORD_RECOVERY') setTimeout(openRecovery, 1600);
    if (!signedIn && authEvent === 'LOAD_FAILED'){
      /* session présente mais données illisibles (réseau / service) : on propose de réessayer au lieu d'afficher la connexion.
         Après 2 échecs de suite, on retombe sur l'écran de connexion pour ne jamais enfermer la personne. */
      AppLock.setSignedIn(false);
      if (firstAuthEvent && bootFails(1) <= 2){ firstAuthEvent = false; showFatal('profile load failed'); return; }
      if (!firstAuthEvent){ try { toast(t('res.toast'), 'error'); } catch(e){ /* rien */ } return; }
    } else if (signedIn) bootFails(0);
    if (firstAuthEvent){
      firstAuthEvent = false;
      setTimeout(() => {
        const sp = document.getElementById('splash');
        if (sp){ sp.classList.add('is-hidden'); setTimeout(() => { sp.style.display = 'none'; }, 600); }
        LANG = (Runtime.settings && Runtime.settings.language) || DeviceLang.get();
        applyI18n();
        applyTheme(savedThemeMode());
        renderSidebar();
        if (signedIn){
          /* existing session: the 6-digit code is asked BEFORE the dashboard is reachable */
          AppLock.setSignedIn(true);
          AppLock.gate(() => openHome());
        } else {
          AppLock.setSignedIn(false);
          const toLogin = () => R.go('login', { reset:true, force:true });
          const toSignup = () => R.go('signup', { reset:true, force:true });
          /* la présentation (une seule fois) mène directement à « créer mon compte » ou à « se connecter » */
          /* 14.6.0 — the showcase site (/welcome) links to « /#/signup » and « /#/login »: the visitor has already seen the presentation
             there, so these links open the requested screen directly */
          const want = (() => { try { return R.resolve(LAUNCH_HASH); } catch(e){ return null; } })();
          /* 17.4.0 (owner, 28/11): a NEW visitor first sees the showcase site (/welcome) — the presentation, the offer, then the invitation to
             open an account; its « Create my account » / « Sign in » buttons come back here (/#/signup, /#/login) and open that screen.
             Someone who has already come through (or signed in once) goes straight to sign-in. */
          const markSeen = () => { try { localStorage.setItem('yor_onboarded', '1'); } catch(e){ /* private mode: the site is shown again next time, harmless */ } };
          const afterLang = () => {
            if (want === 'signup'){ markSeen(); toSignup(); }
            else if (want === 'login' || want === 'owner-rules'){ markSeen(); toLogin(); }
            else if (!Onboarding.seen()){ try { location.replace(window.AMV_TAB ? '/exchange/' : '/welcome'); } catch(e){ toSignup(); }   /* 20.1.1.99 : dans un navigateur, le site complet */ }
            else toLogin();
          };
          afterLang();        /* the app opens in the device language; it can be changed from the login screen or Settings */
        }
      }, splashWait());
      return;
    }
    if (signedIn){
      LANG = (Runtime.settings && Runtime.settings.language) || DeviceLang.get();
      applyI18n();
      applyTheme(savedThemeMode());
      renderSidebar();
      AppLock.setSignedIn(true);
      openHome();
      AppLock.ensurePin();                          /* first sign-in: the code must be created */
    } else {
      AppLock.setSignedIn(false);
      resetRuntime();
      LANG = DeviceLang.get();                 /* the previous user's language does not survive; the device language is used */
      applyI18n();
      applyTheme('dark');
      renderSidebar();
      R.go('login', { reset:true, force:true });
    }
  });

  /* garde-fou : si le service d'identification ne répond pas du tout, on ne reste pas sur un logo fixe */
  setTimeout(() => { if (firstAuthEvent) showFatal('no auth event within 12 s'); }, 12000);

  document.addEventListener('visibilitychange', () => {
    /* nothing persisted to localStorage other than device id */
  });
  Push.listen();      /* 12.13.0 : toucher une alerte ouvre l'écran voulu ; renouvellement d'abonnement */

  document.addEventListener('click', function once(){ requestFullscreen(); document.removeEventListener('click', once); }, { once: true });

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)){ window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); }); AppUpdate.arm(); }

  window.YOR = {
    get context(){ return UserContext.get(); },
    get runtime(){ return Runtime; },
    version: CONFIG.APP.version
  };
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
