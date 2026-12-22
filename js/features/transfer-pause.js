/* 20.1.1.74 — transferts en pause (propriétaire, 23/12/2026 : « désactive les transferts… dès qu'on amène le numéro, service
   indisponible momentanément… problème technique, attendre jusqu'à 6 h »). Le serveur refuse lui-même les nouveaux transferts
   (déclencheur transactions, migration 20261226) ; ici : le message, dès que le numéro est saisi et au moment d'envoyer.
   La pause se lève seule à l'heure donnée par le serveur (transfers_paused_until). */
Object.assign(TR.en, { 'pause.title':'Technical service', 'pause.text':'Transfers are stopped for the moment. The service will resume at {h} (Oman time).', 'pause.ok':'OK' });
Object.assign(TR.fr, { 'pause.title':'Service technique', 'pause.text':'Les transferts sont momentanément arrêtés. Le service reprendra à {h} (heure d’Oman).', 'pause.ok':'OK' });
Object.assign(TR.ar, { 'pause.title':'خدمة فنية', 'pause.text':'التحويلات متوقفة مؤقتاً. ستعود الخدمة الساعة {h} صباحاً (بتوقيت عُمان).', 'pause.ok':'حسناً' });

const TransferPause = (() => {
  const FIELDS = { 'om-lt-phone': v => v.replace(/\D/g, '').length >= 8, 'at-phone': v => v.replace(/\D/g, '').length >= 8, 'tp-phone': v => v.replace(/\D/g, '').length >= 8,
    'at-acc': v => v.replace(/\s/g, '').length >= 8, 'si-to': v => v.replace(/[^a-z0-9]/gi, '').length >= 6 };
  const GO = '#si-next,#si-go,#at-next,#at-go,#tp-go';
  let until = 0, asked = 0, seen = '';
  const paused = () => until > Date.now();
  async function refresh(){
    if (Date.now() - asked < 20000) return paused();
    asked = Date.now();
    try { const r = await sb.rpc('transfers_paused_until'); if (!r.error) until = r.data ? Date.parse(r.data) : 0; } catch (e) {}
    return paused();
  }
  function show(){
    if (document.getElementById('pause-box')) return;
    const h = new Intl.DateTimeFormat(document.documentElement.lang === 'ar' ? 'ar-u-nu-latn' : 'fr-FR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Muscat' }).format(until);
    document.body.insertAdjacentHTML('beforeend', '<div id="pause-box" class="pause-box" role="alertdialog" aria-modal="true" aria-labelledby="pause-t"><div class="pause-card">' +
      '<span class="pause-ic" aria-hidden="true">' + icon('clock', 30) + '</span><b id="pause-t">' + escapeHtml(t('pause.title')) + '</b><p>' + escapeHtml(t('pause.text').replace('{h}', h)) + '</p>' +
      /* « en arabe aussi » : le message arabe est toujours affiché, quelle que soit la langue de l'application */
      (LANG === 'ar' ? '' : '<div class="pause-ar" dir="rtl" lang="ar"><b>' + escapeHtml(TR.ar['pause.title']) + '</b><p>' + escapeHtml(TR.ar['pause.text'].replace('{h}', h)) + '</p></div>') +
      '<button type="button" class="btn btn-primary btn-block" id="pause-ok">' + escapeHtml(t('pause.ok')) + '</button></div></div>');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    document.getElementById('pause-ok').addEventListener('click', () => document.getElementById('pause-box').remove());
  }
  document.addEventListener('input', async e => {
    const el = e.target, full = el && FIELDS[el.id]; if (!full) return;
    if (!full(el.value)) { seen = ''; refresh(); return; }
    const key = el.id + ':' + el.value.replace(/\s/g, '');
    if (key === seen) return;
    if (await refresh()) { seen = key; show(); }
  }, true);
  document.addEventListener('focusin', e => { if (e.target && FIELDS[e.target.id]) refresh(); }, true);
  /* un bénéficiaire choisi dans la liste mène directement au montant, sans saisir de numéro : même message */
  if (typeof R !== 'undefined') R.on(async info => { if (info && info.id === 'admin-transfer' && document.getElementById('at-amt') && await refresh()) show(); });
  /* envoyer : rien ne part tant que la pause dure (le glissement commence au contact : pointerdown) */
  ['pointerdown', 'click', 'keydown'].forEach(type => window.addEventListener(type, e => {
    const b = e.target && e.target.closest && e.target.closest(GO);
    if (!b) return;
    if (type === 'keydown' && !['Enter', ' ', 'ArrowRight', 'ArrowLeft'].includes(e.key)) return;
    if (paused()) { e.preventDefault(); e.stopImmediatePropagation(); show(); }
    else refresh();
  }, true));
  return { refresh, show, paused };
})();
