/* DYT service worker (15.3.0) : coquille de l'application hors ligne + réception des notifications push.
   - Il ne met JAMAIS en cache le trafic Supabase / API / chaîne : soldes et transactions viennent toujours du serveur.
   - Réseau d'abord (toujours la dernière version quand on est en ligne), avec repli sur la copie locale si le réseau est absent ou trop lent.
   - Seules les réponses réussies (200) du même site sont gardées : une page d'erreur n'est jamais servie plus tard comme si c'était l'application.
   - Hors ligne : l'application démarre depuis la copie locale ; si elle n'existe pas encore, « offline.html » explique la situation.
   - Il ne touche JAMAIS aux ressources d'autres sites (client Supabase sur le CDN, WalletConnect, chaîne) : le navigateur les charge lui-même.
     (12.11.0 interceptait le client Supabase : la CSP bloquait ce rechargement par le service worker et l'application ne démarrait plus dès la 2e ouverture.) */
const CACHE = 'fp-shell-v20.1.1.102';
const SLOW_MS = 4500;      /* au-delà, on sert la copie locale si on en a une */

const SHELL = [
  './', 'index.html', 'offline.html', 'manifest.webmanifest', 'favicon.ico',
  'css/app.css', 'js/app.js',
  'assets/brand/amvora-dark-bg.webp', 'assets/brand/amvora-app-tile.webp', 'assets/brand/amvora-glyph.webp', 'assets/brand/amvora-symbol.webp', 'assets/brand/amvora-sym-body.webp', 'assets/brand/amvora-sym-wl.webp', 'assets/brand/amvora-sym-wr.webp', 'assets/fonts/readex-pro-arabic-var.woff2', 'assets/fonts/satoshi-700.woff2', 'assets/brand/om-wordmark-white.png', 'assets/brand/om-empty.svg', 'assets/brand/om-empty-light.svg', 'assets/brand/omr-symbol.svg', 'assets/brand/dyt-vagues.svg', 'public/branding/om-wallet-favicon.svg', 'public/branding/apple-touch-icon.png',
  'assets/promo/promo-1-lime.jpg', 'assets/promo/promo-2-lime.jpg', 'assets/brand/dyt-mascot.webp', 'assets/brand/dyt-mascot-head.webp', 'assets/brand/dyt-wave.webp',
  'assets/fonts/sora-latin-var.woff2', 'assets/fonts/sora-latin-ext-var.woff2',
  'assets/fonts/tajawal-arabic-400.woff2', 'assets/fonts/tajawal-arabic-500.woff2', 'assets/fonts/tajawal-arabic-700.woff2', 'assets/fonts/tajawal-arabic-800.woff2',
  'js/vendor/qrcode.js', 'css/dyt-receipt.css', 'css/amvora-receipt.css',
  'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/maskable-512.png', 'assets/icons/apple-touch-icon-180.png',
  'assets/icons/favicon-16.png', 'assets/icons/favicon-32.png', 'assets/icons/favicon-48.png',
  'assets/icons/dyt-icone-32.png', 'assets/icons/dyt-icone-180.png', 'assets/icons/dyt-icone-192.png', 'assets/icons/dyt-icone-512.png', 'assets/icons/dyt-icone-maskable-192.png', 'assets/icons/dyt-icone-maskable-512.png',
  'assets/ui/snowflake.svg',
  /* 20.1.1.76 — fonds en mouvement (rubans) ; le bordeaux est gardé à sa première utilisation */
  'assets/ribbons/blue-a.webp', 'assets/ribbons/blue-b.webp', 'assets/ribbons/black-a.webp', 'assets/ribbons/black-b.webp', 'assets/ribbons/snow-a.webp', 'assets/ribbons/snow-b.webp',
  /* 20.1.1.79 — réseau Amvora : blocs et maillons */
  'assets/net/block.webp', 'assets/net/block-now.webp', 'assets/net/link.webp',
  /* 14.0.0 — official crypto and network logos (MIT, web3icons) */
  'assets/crypto/kit/light/BTC.svg', 'assets/crypto/kit/light/ETH.svg', 'assets/crypto/kit/light/USDT.svg', 'assets/crypto/kit/light/USDC.svg', 'assets/crypto/kit/light/BNB.svg', 'assets/crypto/kit/light/SOL.svg', 'assets/crypto/kit/light/XRP.svg', 'assets/crypto/kit/light/LTC.svg', 'assets/crypto/kit/light/TRX.svg', 'assets/crypto/kit/dark/BTC.svg', 'assets/crypto/kit/dark/ETH.svg', 'assets/crypto/kit/dark/USDT.svg', 'assets/crypto/kit/dark/USDC.svg', 'assets/crypto/kit/dark/BNB.svg', 'assets/crypto/kit/dark/SOL.svg', 'assets/crypto/kit/dark/XRP.svg', 'assets/crypto/kit/dark/LTC.svg', 'assets/crypto/kit/dark/TRX.svg', 'assets/crypto/tokens/BTC.svg', 'assets/crypto/tokens/ETH.svg', 'assets/crypto/tokens/USDT.svg', 'assets/crypto/tokens/USDC.svg', 'assets/crypto/tokens/BNB.svg', 'assets/crypto/tokens/SOL.svg', 'assets/crypto/tokens/TRX.svg', 'assets/crypto/tokens/XRP.svg', 'assets/crypto/tokens/LTC.svg', 'assets/crypto/tokens/DOGE.svg', 'assets/crypto/tokens/ADA.svg', 'assets/crypto/tokens/AVAX.svg', 'assets/crypto/tokens/POL.svg',
  'assets/crypto/networks/bitcoin.svg', 'assets/crypto/networks/ethereum.svg', 'assets/crypto/networks/bsc.svg', 'assets/crypto/networks/tron.svg', 'assets/crypto/networks/solana.svg', 'assets/crypto/networks/polygon.svg', 'assets/crypto/networks/arbitrum.svg', 'assets/crypto/networks/base.svg', 'assets/crypto/networks/avalanche.svg', 'assets/crypto/networks/litecoin.svg', 'assets/crypto/networks/xrp.svg',
];

/* Une réponse « redirigée » (ex. /offline.html → /offline avec cleanUrls) ne peut pas être servie à une navigation : on en garde une copie propre. */
async function clean(res) {
  if (!res || !res.redirected) return res;
  return new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers });
}

/* Installation : un fichier manquant ne doit jamais empêcher l'installation (avant : addAll() échouait en bloc). */
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(SHELL.map(async u => {
      try {
        const res = await fetch(new Request(u, { cache: 'reload' }));
        if (res && res.status === 200) await c.put(u, await clean(res));
      } catch (err) { /* copie locale absente pour ce fichier : il sera mis en cache à sa première utilisation */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE && /^(yor|fp)-shell-/.test(k)).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function networkFirst(req, { slowMs = SLOW_MS } = {}) {
  const cache = await caches.open(CACHE);
  return new Promise(resolve => {
    let settled = false;
    const settle = r => { if (!settled && r) { settled = true; resolve(r); } };
    /* réseau lent : copie locale si elle existe, sinon on continue d'attendre le réseau */
    const timer = setTimeout(() => { cache.match(req).then(settle); }, slowMs);
    fetch(req).then(res => {
      clearTimeout(timer);
      if (res && res.status === 200) { const keep = res.clone(); clean(keep).then(k => cache.put(req, k)).catch(() => { /* rien */ }); }
      settle(res);
    }).catch(() => {
      clearTimeout(timer);
      cache.match(req).then(r => {
        if (r) return settle(r);
        if (req.mode === 'navigate') {
          return cache.match('index.html').then(i => i || cache.match('./')).then(i => i || cache.match('offline.html')).then(i => settle(i || Response.error()));
        }
        settle(Response.error());
      });
    });
  });
}

/* 20.1.1.47 — images et polices (jamais modifiées sous le même nom en cours de session) : copie locale tout de suite, mise à jour en
   arrière-plan. Évite d'attendre le réseau (jusqu'à 4,5 s) pour chaque logo et économise processeur et batterie du téléphone. */
async function staleWhileRevalidate(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  const net = fetch(req).then(res => { if (res && res.status === 200) { cache.put(req, res.clone()).catch(() => { /* rien */ }); } return res; }).catch(() => null);
  if (hit) return hit;
  const res = await net;
  return res || Response.error();
}

/* 20.1.1.47 — ENTRETIEN AUTOMATIQUE (demandé par la page, js/features/housekeeper.js, hors des transactions) : supprime les copies d'anciennes versions
   et les doublons à adresse variable, plafonne les copies de passage (hors coquille de l'application) en retirant les plus anciennes. Ne touche
   JAMAIS aux données de la personne (compte, soldes, opérations, réglages, clés) : elles ne sont pas dans ces copies. */
const MAX_EXTRA = 160;
async function housekeep() {
  let removed = 0, trimmed = 0;
  const verOf = k => (k.match(/v([\d.]+)$/) || [, '0'])[1].split('.').map(Number);
  const newer = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; };
  const keys = (await caches.keys()).filter(k => /^(yor|fp)-shell-/.test(k));
  const keep = keys.reduce((m, k) => (!m || newer(verOf(k), verOf(m)) > 0) ? k : m, null) || CACHE;
  for (const k of keys) if (k !== keep && k !== CACHE) { if (await caches.delete(k)) removed++; }
  const cache = await caches.open(CACHE);
  const core = new Set(SHELL.map(u => new URL(u, self.registration.scope).href));
  const reqs = (await cache.keys()).filter(r => !core.has(r.url));
  /* même fichier gardé avec des adresses variables (?t=…) : on ne garde que la plus récente */
  const seen = new Map(), dup = [];
  for (const r of reqs) { const u = new URL(r.url); const base = u.origin + u.pathname; if (u.search) { if (seen.has(base)) dup.push(seen.get(base)); seen.set(base, r); } }
  for (const r of dup) { if (await cache.delete(r)) trimmed++; }
  const left = (await cache.keys()).filter(r => !core.has(r.url));
  for (const r of left.slice(0, Math.max(0, left.length - MAX_EXTRA))) { if (await cache.delete(r)) trimmed++; }
  return { removed, trimmed };
}
self.addEventListener('message', e => {
  if (!e.data || e.data.type !== 'housekeep') return;
  e.waitUntil(housekeep().then(r => { if (e.source && e.source.postMessage) e.source.postMessage({ type: 'housekept', removed: r.removed, trimmed: r.trimmed }); }).catch(() => { /* rien */ }));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.origin !== self.location.origin) return;                                     /* Supabase (API et client), WalletConnect, chaîne : jamais touchés */
  if (url.pathname === '/admin-action' || url.pathname === '/admin-action.html') return;                   /* page de confirmation des liens e-mail : toujours le réseau, jamais la coquille de l'application */
  if (/^\/(tartaros|explorer|exchange)(\/|$)/.test(url.pathname)) return;                                 /* Tartaros (et son ancienne adresse) et le site complet : d'autres sites, toujours le réseau */
  if (url.pathname.endsWith('/sw.js')) return;                                         /* le service worker se met à jour lui-même, sans copie intermédiaire */
  if (req.headers.has('range')) return;
  if (/\/assets\/.+\.(png|jpe?g|webp|svg|woff2|gif|ico)$/i.test(url.pathname)) { e.respondWith(staleWhileRevalidate(req)); return; }
  e.respondWith(networkFirst(req));
});

/* ============================================================
   12.13.0 — NOTIFICATIONS PUSH (Web Push). Apple (iPhone, application ajoutée à l'écran d'accueil, iOS 16.4+) ou Google livrent le message
   même quand l'application est fermée ; le navigateur réveille CE fichier pour l'afficher.
   Règle d'Apple : chaque message reçu doit produire une notification visible (userVisibleOnly), sinon l'abonnement est retiré :
   on affiche donc TOUJOURS, même application ouverte (l'étiquette « tag » remplace la précédente, jamais de doublon empilé).
   Le message est déjà écrit dans la langue de la personne par le serveur. Il ne contient ni lien, ni code, ni solde.
   ============================================================ */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; }
  catch (err) { try { d = { body: e.data.text() }; } catch (err2) { d = {}; } }
  if (!d || typeof d !== 'object') d = {};
  const title = String(d.title || 'Amvora').slice(0, 80);
  const opts = {
    body: String(d.body || '').slice(0, 200),
    icon: 'assets/icons/icon-192.png',
    badge: 'assets/icons/icon-192.png',
    tag: String(d.tag || 'fp'),
    renotify: true,                         /* même étiquette : le téléphone sonne et vibre quand même */
    vibrate: [0, 120, 60, 120],             /* Android : deux pulsations (iOS règle la vibration lui-même) */
    data: { url: typeof d.url === 'string' && d.url.charAt(0) === '#' ? d.url : '#/notifications' },
  };
  if (d.lang) opts.lang = String(d.lang);
  if (d.dir === 'rtl' || d.dir === 'ltr') opts.dir = d.dir;
  if (Number(d.ts) > 0) opts.timestamp = Number(d.ts);
  e.waitUntil((async () => {
    await self.registration.showNotification(title, opts);
    /* pastille sur l'icône : nombre d'alertes non lues (calculé par le serveur) */
    try {
      const nav = self.navigator;
      if (nav && Number(d.badge) > 0 && nav.setAppBadge) await nav.setAppBadge(Number(d.badge));
    } catch (err) { /* la pastille est un plus : jamais bloquante */ }
  })());
});

/* Toucher la notification : l'application déjà ouverte passe au premier plan et ouvre l'écran voulu ; sinon elle s'ouvre directement dessus. */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '#/notifications';
  e.waitUntil((async () => {
    const scope = self.registration.scope;
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) {
      if (c.url && c.url.indexOf(scope) === 0) {
        try { await c.focus(); } catch (err) { /* rien */ }
        c.postMessage({ type: 'fp-push-click', url });
        return;
      }
    }
    await self.clients.openWindow(scope + url);
  })());
});

/* Apple / Google ont renouvelé l'adresse de livraison : l'application ouverte la réenregistre (Push.sync) ; sinon elle le fait à sa prochaine ouverture. */
self.addEventListener('pushsubscriptionchange', e => {
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => list.forEach(c => c.postMessage({ type: 'fp-push-resync' }))));
});
