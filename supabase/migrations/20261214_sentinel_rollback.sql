-- Retour arrière de 20261214_sentinel.sql.
-- 1. Désactiver d'abord le crochet d'authentification (Supabase → Authentication → Hooks → « Before User Created »,
--    ou PATCH /v1/projects/<ref>/config/auth {"hook_before_user_created_enabled": false}) : sinon les inscriptions échouent.
-- 2. Puis :
select cron.unschedule('sentinel-sweep');
drop function if exists public.admin_security_unblock_ip(text);
drop function if exists public.admin_security_overview();
drop function if exists public.sentinel_sweep();
drop function if exists public.hook_signup_guard(jsonb);
drop function if exists public.email_domain_allowed(text);
-- Les tables security_events et security_blocklist (journal) sont CONSERVÉES : elles portent des données.
-- Les comptes bloqués par la sentinelle restent bloqués : les réactiver un par un depuis la fiche du compte (admin_user_set_status … 'ACTIVE').
