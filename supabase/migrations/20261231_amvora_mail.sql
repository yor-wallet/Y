-- ============================================================
-- Amvora 20.1.1.99 — tous les e-mails partent d'Amvora (propriétaire, 30/12/2026 : « Désactive Doom. Et puis renvoie tous les emails vers Amvora »)
-- 1. mail_off = ["brevo"] : l'ancien compte Brevo « DOoM » (envois coupés par Brevo depuis le 13/12) n'est plus utilisé. Sa clé reste dans le Vault : rien n'est supprimé.
-- 2. La clé de la boîte d'Amvora est posée par la fonction Edge send-email, après un vrai essai, pour le propriétaire seul. Elle n'est jamais relue par un écran.
-- 3. hook_send_email : les e-mails de compte (inscription, mot de passe) passent par send-email. À activer dans la configuration Auth APRÈS cette migration :
--    hook_send_email_uri = pg-functions://postgres/public/hook_send_email
-- Retour arrière : 20261231_amvora_mail_rollback.sql — DÉSACTIVER D'ABORD ce hook dans la configuration Auth, sinon plus personne ne peut s'inscrire.
-- ============================================================
insert into public.function_backups (tag, name, definition)
  select '20261231_amvora_mail', p.proname, pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'get_email_provider_secret';

insert into public.app_settings (key, value) values ('mail_off', '["brevo"]'::jsonb)
  on conflict (key) do update set value = excluded.value, updated_at = now();

create or replace function public.get_email_provider_secret(p_name text) returns text
language sql stable security definer set search_path to '' as $$
  select ds.decrypted_secret from vault.decrypted_secrets ds
  where ds.name = p_name and p_name in ('brevo_api_key', 'smtp_pass', 'resend_api_key', 'amvora_brevo_key')
  order by ds.updated_at desc limit 1
$$;

/* appelée par send-email seulement (service_role), une fois le message d'essai accepté */
create or replace function public._mail_route_store(p_name text, p_secret text, p_owner uuid, p_from text) returns void
language plpgsql security definer set search_path to '' as $$
declare v_id uuid;
begin
  if not public._is_owner(p_owner) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_name is null or p_name not in ('smtp_pass', 'amvora_brevo_key') or length(coalesce(p_secret, '')) < 12 then raise exception 'bad_request' using errcode = '22023'; end if;
  select s.id into v_id from vault.secrets s where s.name = p_name;
  if v_id is null then perform vault.create_secret(p_secret, p_name, 'Amvora : envoi des e-mails');
  else perform vault.update_secret(v_id, p_secret); end if;
  insert into public.app_settings (key, value, updated_by) values ('mail_route', jsonb_build_object('name', p_name, 'from', p_from, 'since', now()), p_owner)
    on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = excluded.updated_by;
end $$;

/* les inscriptions jamais confirmées depuis que les e-mails se perdent (premiers refus : 9/12) : leur lien repart quand la boîte s'ouvre */
create or replace function public._mail_unconfirmed() returns table (email text)
language sql stable security definer set search_path to '' as $$
  select u.email::text from auth.users u
  where u.email_confirmed_at is null and u.email is not null and u.deleted_at is null and coalesce(u.banned_until, '-infinity'::timestamptz) < now()
    and u.created_at > greatest('2026-12-09 00:00+00'::timestamptz, now() - interval '30 days')
  order by u.created_at desc limit 25
$$;

/* « Mes règles » → « E-mails d'Amvora » : l'état, jamais la clé */
create or replace function public.mail_route_get() returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare v jsonb;
begin
  if not public._is_owner(auth.uid()) then raise exception 'forbidden' using errcode = '42501'; end if;
  select s.value into v from public.app_settings s where s.key = 'mail_route';
  return jsonb_build_object('on', v is not null, 'from', coalesce(v ->> 'from', 'yordigitalefinance@gmail.com'), 'since', v ->> 'since',
    'waiting', (select count(*) from public.email_logs l where l.status in ('PENDING', 'FAILED', 'SENDING') and l.attempts < 5),
    'members', (select count(*) from public._mail_unconfirmed()));
end $$;

/* Supabase Auth → notre fonction, sans attendre (2 s au plus sont permises ici). Un e-mail qui ne part pas n'empêche jamais un compte de se créer. */
create or replace function public.hook_send_email(event jsonb) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare v_secret text;
begin
  select a.value into v_secret from public.app_private a where a.key = 'email_webhook_secret';
  perform net.http_post(url := 'https://gebjmguoauvutiqvoswl.supabase.co/functions/v1/send-email',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret),
    body := jsonb_build_object('auth', event), timeout_milliseconds := 8000);
  return '{}'::jsonb;
exception when others then
  return '{}'::jsonb;
end $$;

revoke all on function public.get_email_provider_secret(text), public._mail_route_store(text, text, uuid, text), public._mail_unconfirmed(), public.hook_send_email(jsonb), public.mail_route_get() from public, anon, authenticated;
grant execute on function public.get_email_provider_secret(text), public._mail_route_store(text, text, uuid, text), public._mail_unconfirmed() to service_role;
grant execute on function public.mail_route_get() to authenticated;
grant execute on function public.hook_send_email(jsonb) to supabase_auth_admin;
