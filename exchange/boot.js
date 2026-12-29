/* Avant le premier affichage : langue, sens de lecture et thème (choix enregistré, sinon l'adresse, sinon l'appareil). Rien d'autre. */
(function(){
  var d = document.documentElement, q = location.search, g = function(k){ try { return localStorage.getItem(k); } catch(e){ return null; } },
    t = (q.match(/[?&]theme=(dark|light)/) || [])[1] || g('amvora-site-theme') || 'dark',
    l = (q.match(/[?&]lang=(fr|en|ar)/) || [])[1] || g('amvora-site-lang') || g('yor_device_lang');
  if (!/^(fr|en|ar)$/.test(l || '')){ var n = String(navigator.language || '').slice(0, 2).toLowerCase(); l = n === 'ar' || n === 'fr' ? n : 'en'; }
  d.setAttribute('data-theme', t === 'light' ? 'light' : 'dark'); d.lang = l; d.dir = l === 'ar' ? 'rtl' : 'ltr';
  try { if (sessionStorage.getItem('amvora-exchange') || localStorage.getItem('amvora-exchange')) d.setAttribute('data-wait', ''); } catch(e){}   /* une session est gardée : les boutons Connexion attendent sa lecture */
  var m = document.querySelector('meta[name=theme-color]'); if (m && t === 'light') m.content = '#FFFFFF';
})();
