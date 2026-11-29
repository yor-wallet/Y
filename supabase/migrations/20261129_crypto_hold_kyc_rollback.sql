-- DYT 19.2.0 — RETOUR ARRIÈRE du gel interne des retraits crypto (ne supprime AUCUNE donnée : les tables crypto_withdraw_holds et kyc_scheduled restent)
-- 1. le gel est coupé tout de suite (un retrait crypto d'un compte non vérifié redonne l'ancienne erreur kyc_required)
update public.app_settings set value = 'false'::jsonb where key = 'crypto_hold_enabled';
-- 2. la tâche planifiée qui publie les verdicts mis de côté est arrêtée
select cron.unschedule('kyc-release') where exists (select 1 from cron.job where jobname = 'kyc-release');
-- 3. les cinq fonctions remplacées sont rétablies depuis la sauvegarde faite par la migration
do $$ declare r record; begin
  for r in select definition from public.function_backups where tag = '19.2.0-before' loop execute r.definition; end loop;
end $$;
-- 4. la file d'administration ajoutée par 19.2.0 est retirée (l'ancienne admin_kyc_list n'a jamais été modifiée)
drop function if exists public.admin_kyc_queue(text, integer);
