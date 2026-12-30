-- Retour arrière de 20261231_amvora_mail.sql
-- AVANT TOUT : dans la configuration Auth, éteindre le hook « Send Email » (hook_send_email_enabled = false). Sinon plus personne ne peut s'inscrire.
-- Rien n'est supprimé : la clé reste dans le Vault, le réglage est seulement remis comme avant (l'ancien compte Brevo est de nouveau utilisé).
update public.app_settings set value = '[]'::jsonb, updated_at = now() where key = 'mail_off';

create or replace function public.get_email_provider_secret(p_name text) returns text
language sql stable security definer set search_path to '' as $$
  select ds.decrypted_secret from vault.decrypted_secrets ds
  where ds.name = p_name and p_name in ('brevo_api_key', 'smtp_pass', 'resend_api_key')
  order by ds.updated_at desc limit 1
$$;

drop function if exists public.hook_send_email(jsonb);
drop function if exists public.mail_route_get();
drop function if exists public._mail_unconfirmed();
drop function if exists public._mail_route_store(text, text, uuid, text);
