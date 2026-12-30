/* 20.1.1.101 — un compte Amvora s'ouvre sur un smartphone seulement (propriétaire, 30/12/2026 : « interdiction aux autres machines de se connecter »).
   Une seule règle pour l'application, le site et Tartaros ; le serveur lit la marque posée ici (migration …_phone_only.sql).
   « Version pour ordinateur » : le téléphone cache son nom, pas ses doigts ni son écran (600 points : la limite d'Android entre téléphone et tablette). */
var AmvPhone = (function () {
  var n = navigator, s = window.screen || {}, d = n.userAgentData || {}, ua = n.userAgent || '', side = Math.min(s.width || 0, s.height || 0), ok;
  if (/iPad|Tablet|PlayBook|Kindle|Silk\/|CrOS/i.test(ua)) ok = false;
  else if (d.mobile === true || /iPhone|iPod|\bMobile\b/i.test(ua)) ok = true;
  else ok = n.maxTouchPoints > 0 && side > 0 && side < 600 && !/^Win/.test(n.platform || '');
  return { ok: ok, headers: { 'X-Client-Info': 'amvora-web' + (ok ? ' amvora-phone' : '') } };
})();
