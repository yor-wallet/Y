/* 20.1.1.24 — Sentinelle (demande du propriétaire, 09/12/2026 : « tout compte qui n'est pas Gmail / iCloud … protège des faux comptes ou des hackeurs … les bloque »).
   Le contrôle réel est sur le serveur (crochet Supabase Auth « before user created » = public.hook_signup_guard, tâche pg_cron sentinel-sweep) :
   - inscription refusée si l'e-mail n'est ni Gmail (gmail.com, googlemail.com) ni iCloud (icloud.com, me.com, mac.com) ;
   - une adresse (IP) qui insiste (3 refus en 1 h) ou crée des comptes en rafale (3e en 1 h, 5e en 24 h) est mise en quarantaine 72 h ;
   - tout compte existant hors règle est bloqué (jamais supprimé) toutes les 10 minutes.
   Ici : textes ar/en/fr, contrôle immédiat dans le formulaire (pour la personne honnête) et piège à robots (champ invisible : un robot le remplit,
   il attend alors 15 s pour rien, et aucune requête ne part). Onglet « Sentinelle » de la console : admin-dy.js (secSec). */
const SENTINEL = (function(){
  const DOMAINS = ['gmail.com', 'googlemail.com', 'icloud.com', 'me.com', 'mac.com'];
  const allowed = email => DOMAINS.indexOf(String(email || '').trim().toLowerCase().split('@')[1] || '') !== -1;
  /* piège : vrai si le champ invisible a été rempli (un humain ne le voit pas, un lecteur d'écran l'ignore) */
  const trapped = () => { const h = document.getElementById('su-hp'); return !!(h && h.value); };
  const stall = () => new Promise(r => setTimeout(r, 15000));
  return { DOMAINS, allowed, trapped, stall };
})();

Object.assign(TR.en, {
  'auth.err.domain':'Only Gmail or iCloud addresses can open an account.', 'su.domainHint':'Gmail or iCloud address only',
  'adm.sec':'Sentinel', 'sec.state':'Account protection', 'sec.on':'Active — every sign-up is checked by the server',
  'sec.refused24':'Refused (24 h)', 'sec.blocked':'Blocked accounts', 'sec.quar':'Addresses in quarantine', 'sec.refusedAll':'Refused (total)',
  'sec.sweep':'Last check', 'sec.every':'Every 5 minutes', 'sec.rules':'Rules',
  'sec.r1':'Sign-up only with a Gmail or iCloud address, checked by the server (cannot be bypassed from the app).',
  'sec.r2':'An internet address that tries 3 times in 1 hour with another e-mail is put in quarantine for 72 hours.',
  'sec.r3':'More than 2 accounts in 1 hour, or 4 in 24 hours, from the same internet address: quarantine for 72 hours.',
  'sec.r4':'Every 5 minutes, any account outside the rule is blocked (never deleted); you can reactivate it from its page.',
  'sec.quarT':'Quarantine', 'sec.noQuar':'No address in quarantine.', 'sec.until':'until', 'sec.free':'Release',
  'sec.why.domain_attempts':'Repeated sign-ups with another e-mail', 'sec.why.signup_burst':'Accounts created in a burst',
  'sec.events':'Latest alerts', 'sec.noEvents':'No alert.',
  'sec.k.SIGNUP_DOMAIN':'Sign-up refused (e-mail)', 'sec.k.SIGNUP_QUARANTINE':'Sign-up refused (quarantine)', 'sec.k.IP_QUARANTINED':'Address put in quarantine',
  'sec.k.SENTINEL_BLOCK':'Account blocked by the sentinel', 'sec.k.IP_RELEASED':'Address released',
});
Object.assign(TR.fr, {
  'auth.err.domain':'Seules les adresses Gmail ou iCloud peuvent ouvrir un compte.', 'su.domainHint':'Adresse Gmail ou iCloud uniquement',
  'adm.sec':'Sentinelle', 'sec.state':'Protection des comptes', 'sec.on':'Active — chaque inscription est contrôlée par le serveur',
  'sec.refused24':'Refusées (24 h)', 'sec.blocked':'Comptes bloqués', 'sec.quar':'Adresses en quarantaine', 'sec.refusedAll':'Refusées (total)',
  'sec.sweep':'Dernier contrôle', 'sec.every':'Toutes les 5 minutes', 'sec.rules':'Règles',
  'sec.r1':'Inscription seulement avec une adresse Gmail ou iCloud, contrôlée par le serveur (impossible à contourner depuis l\'application).',
  'sec.r2':'Une adresse internet qui essaie 3 fois en 1 heure avec un autre e-mail est mise en quarantaine 72 heures.',
  'sec.r3':'Plus de 2 comptes en 1 heure, ou 4 en 24 heures, depuis la même adresse internet : quarantaine de 72 heures.',
  'sec.r4':'Toutes les 5 minutes, tout compte hors règle est bloqué (jamais supprimé) ; vous pouvez le réactiver depuis sa fiche.',
  'sec.quarT':'Quarantaine', 'sec.noQuar':'Aucune adresse en quarantaine.', 'sec.until':'jusqu\'au', 'sec.free':'Libérer',
  'sec.why.domain_attempts':'Inscriptions répétées avec un autre e-mail', 'sec.why.signup_burst':'Comptes créés en rafale',
  'sec.events':'Dernières alertes', 'sec.noEvents':'Aucune alerte.',
  'sec.k.SIGNUP_DOMAIN':'Inscription refusée (e-mail)', 'sec.k.SIGNUP_QUARANTINE':'Inscription refusée (quarantaine)', 'sec.k.IP_QUARANTINED':'Adresse mise en quarantaine',
  'sec.k.SENTINEL_BLOCK':'Compte bloqué par la sentinelle', 'sec.k.IP_RELEASED':'Adresse libérée',
});
Object.assign(TR.ar, {
  'auth.err.domain':'يمكن فتح حساب بعنوان Gmail أو iCloud فقط.', 'su.domainHint':'عنوان Gmail أو iCloud فقط',
  'adm.sec':'الحارس', 'sec.state':'حماية الحسابات', 'sec.on':'مفعّلة — يتحقق الخادم من كل تسجيل',
  'sec.refused24':'مرفوضة (24 ساعة)', 'sec.blocked':'حسابات محظورة', 'sec.quar':'عناوين في الحجر', 'sec.refusedAll':'مرفوضة (الإجمالي)',
  'sec.sweep':'آخر فحص', 'sec.every':'كل 5 دقائق', 'sec.rules':'القواعد',
  'sec.r1':'التسجيل بعنوان Gmail أو iCloud فقط، ويتحقق منه الخادم (لا يمكن تجاوزه من التطبيق).',
  'sec.r2':'عنوان إنترنت يحاول 3 مرات خلال ساعة ببريد آخر يوضع في الحجر 72 ساعة.',
  'sec.r3':'أكثر من حسابين خلال ساعة، أو 4 خلال 24 ساعة، من عنوان الإنترنت نفسه: حجر 72 ساعة.',
  'sec.r4':'كل 5 دقائق يُحظر أي حساب مخالف للقاعدة (دون حذفه)، ويمكنك إعادة تفعيله من صفحته.',
  'sec.quarT':'الحجر', 'sec.noQuar':'لا يوجد عنوان في الحجر.', 'sec.until':'حتى', 'sec.free':'إطلاق',
  'sec.why.domain_attempts':'محاولات تسجيل متكررة ببريد آخر', 'sec.why.signup_burst':'حسابات أُنشئت دفعة واحدة',
  'sec.events':'آخر التنبيهات', 'sec.noEvents':'لا توجد تنبيهات.',
  'sec.k.SIGNUP_DOMAIN':'تسجيل مرفوض (البريد)', 'sec.k.SIGNUP_QUARANTINE':'تسجيل مرفوض (الحجر)', 'sec.k.IP_QUARANTINED':'عنوان وُضع في الحجر',
  'sec.k.SENTINEL_BLOCK':'حساب حظره الحارس', 'sec.k.IP_RELEASED':'عنوان أُطلق',
});
