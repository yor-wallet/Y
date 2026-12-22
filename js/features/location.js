/* 20.1.1.70 — partage de position (demande du propriétaire du 22/12/2026 : « connaître leur localisation », « les inviter à donner l'accès »).
   - Invitation sur l'accueil d'une personne ordinaire : « Activer » ou « Plus tard » (nouvelle invitation après 3 jours).
   - La position n'est lue et envoyée qu'après « Activer » (le téléphone demande aussi son accord) ; ensuite mise à jour à l'ouverture,
     au plus toutes les 10 minutes. Réglages → « Ma position » arrête le partage : le serveur efface les coordonnées. */
Object.assign(TR.en, { 'loc.title':'Turn on your location', 'loc.text':'Amvora records it to protect your account.', 'loc.on':'Turn on', 'loc.later':'Later',
  'loc.row':'My location', 'loc.sOn':'On', 'loc.sOff':'Off', 'loc.done':'Location turned on', 'loc.stopped':'Location sharing stopped', 'loc.denied':'Location refused: allow it in your phone settings.', 'loc.fail':'Location not found. Try again.',
  'privacy.p4t':'Location', 'privacy.p4':'Only if you turn it on. Amvora keeps your last position to protect your account. You can stop it in Settings.' });
Object.assign(TR.fr, { 'loc.title':'Activez votre position', 'loc.text':'Amvora l’enregistre pour protéger votre compte.', 'loc.on':'Activer', 'loc.later':'Plus tard',
  'loc.row':'Ma position', 'loc.sOn':'Activée', 'loc.sOff':'Désactivée', 'loc.done':'Position activée', 'loc.stopped':'Partage de position arrêté', 'loc.denied':'Position refusée : autorisez-la dans les réglages du téléphone.', 'loc.fail':'Position introuvable. Réessayez.',
  'privacy.p4t':'Position', 'privacy.p4':'Seulement si vous l’activez. Amvora garde votre dernière position pour protéger votre compte. Vous pouvez l’arrêter dans Réglages.' });
Object.assign(TR.ar, { 'loc.title':'فعّل موقعك', 'loc.text':'يسجّله Amvora لحماية حسابك.', 'loc.on':'تفعيل', 'loc.later':'لاحقاً',
  'loc.row':'موقعي', 'loc.sOn':'مفعّل', 'loc.sOff':'متوقف', 'loc.done':'تم تفعيل الموقع', 'loc.stopped':'توقفت مشاركة الموقع', 'loc.denied':'رُفض الوصول إلى الموقع: اسمح به من إعدادات الهاتف.', 'loc.fail':'تعذّر تحديد الموقع. حاول مرة أخرى.',
  'privacy.p4t':'الموقع', 'privacy.p4':'فقط إذا فعّلته. يحتفظ Amvora بآخر موقع لك لحماية حسابك، ويمكنك إيقافه من الإعدادات.' });

const LocationShare = (() => {
  const EVERY = 10 * 60 * 1000, AGAIN = 3 * 24 * 3600 * 1000;
  let lastSent = 0, busy = false;
  const who = () => { try { const c = UserContext.get(); return c && c.uid ? c : null; } catch (e) { return null; } };
  const key = () => 'amv-loc:' + who().uid;
  const read = () => { try { return localStorage.getItem(key()) || ''; } catch (e) { return ''; } };
  const write = v => { try { localStorage.setItem(key(), v); } catch (e) {} };
  const on = () => !!who() && read() === 'on';
  const card = () => document.getElementById('loc-invite');

  const position = () => new Promise((ok, no) => {
    if (!navigator.geolocation) return no({ code: 2 });
    navigator.geolocation.getCurrentPosition(ok, no, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  });
  async function send(){
    const p = await position(), c = p.coords;
    const r = await sb.rpc('my_location_set', { p_lat: c.latitude, p_lng: c.longitude, p_accuracy: Math.round(c.accuracy || 0) });
    if (r.error) throw r.error;
    lastSent = Date.now();
  }
  async function enable(){
    if (busy || !who()) return false;
    busy = true;
    try { await send(); write('on'); if (card()) card().remove(); toast(t('loc.done'), 'success'); return true; }
    catch (e) { toast(t(e && e.code === 1 ? 'loc.denied' : 'loc.fail'), 'error'); return false; }
    finally { busy = false; }
  }
  async function disable(){
    if (busy || !who()) return false;
    busy = true;
    try {
      const r = await sb.rpc('my_location_clear'); if (r.error) throw r.error;
      write('later:' + Date.now()); toast(t('loc.stopped'), 'success'); return true;
    } catch (e) { toast(t('loc.fail'), 'error'); return false; }
    finally { busy = false; }
  }
  /* partage déjà accepté : on rafraîchit sans jamais redemander (si le téléphone a retiré l'accord, rien ne se passe) */
  async function refresh(){
    if (busy || !on() || Date.now() - lastSent < EVERY) return;
    try { if (navigator.permissions) { const s = await navigator.permissions.query({ name: 'geolocation' }); if (s.state !== 'granted') return; } } catch (e) {}
    busy = true; try { await send(); } catch (e) {} finally { busy = false; }
  }
  function invite(){
    const c = who(); if (!c || c.role === 'admin' || !navigator.geolocation) return;
    const v = read(); if (v === 'on' || (v.indexOf('later:') === 0 && Date.now() - Number(v.slice(6)) < AGAIN)) return;
    const under = document.querySelector('#home .om-home .om-card'); if (!under || card()) return;   /* la carte crypto chevauche le bandeau : l'invitation vient après elle */
    under.insertAdjacentHTML('afterend', '<section class="om-sec loc-invite" id="loc-invite"><div class="loc-tx"><b>' + escapeHtml(t('loc.title')) + '</b><small>' + escapeHtml(t('loc.text')) + '</small></div>' +
      '<button type="button" class="btn btn-primary" data-loc="on">' + escapeHtml(t('loc.on')) + '</button>' +
      '<button type="button" class="loc-x" data-loc="later" aria-label="' + escapeHtml(t('loc.later')) + '">' + icon('close', 18) + '</button></section>');
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-loc]'); if (!b || !who()) return;
    if (b.getAttribute('data-loc') === 'on') enable();
    else { write('later:' + Date.now()); if (card()) card().remove(); }
  });
  R.on(info => { if (info && info.id === 'home') { invite(); refresh(); } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });
  return { on, enable, disable };
})();
