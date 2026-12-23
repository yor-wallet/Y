-- 20261223 — SMS : seules les opérations d'un administrateur en déclenchent (demande du propriétaire, 23/12/2026).
-- Un verrou commun aux deux départs de SMS (transferts / factures, transfert de crédit). Aucune donnée touchée.
insert into public.function_backups (tag, name, definition)
select '20261223_sms_admin_only', p.proname, pg_get_functiondef(p.oid)
  from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('_dispatch_transfer_sms', 'dispatch_topup_sms');

create or replace function public._tx_by_admin(p_tx uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.transactions t join public.profiles p on p.id = t.sender_id where t.id = p_tx and p.role = 'admin')
$$;
revoke all on function public._tx_by_admin(uuid) from public, anon, authenticated;

create or replace function public._dispatch_transfer_sms(p_tx uuid) returns void
 language plpgsql security definer set search_path to '' as $function$
declare v_secret text;
begin
  if not public._tx_by_admin(p_tx) then return; end if;
  select value into v_secret from public.app_private where key = 'email_webhook_secret';
  perform public._transfer_sms_done(p_tx, jsonb_build_object('status', 'QUEUED', 'at', now()));
  perform net.http_post(
    url := 'https://gebjmguoauvutiqvoswl.supabase.co/functions/v1/credit-topup',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret),
    body := jsonb_build_object('tx_id', p_tx, 'kind', 'transfer'),
    timeout_milliseconds := 5000);
exception when others then
  perform public._transfer_sms_done(p_tx, jsonb_build_object('status', 'NOT_SENT', 'at', now(), 'detail', 'dispatch_error'));
end $function$;

create or replace function public.dispatch_topup_sms(p_tx uuid) returns void
 language plpgsql security definer set search_path to '' as $function$
declare v_secret text;
begin
  if not public._tx_by_admin(p_tx) then return; end if;
  select value into v_secret from public.app_private where key = 'email_webhook_secret';
  perform net.http_post(
    url := 'https://gebjmguoauvutiqvoswl.supabase.co/functions/v1/credit-topup',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret),
    body := jsonb_build_object('tx_id', p_tx),
    timeout_milliseconds := 5000);
exception when others then null;   -- an SMS problem must never break a financial transaction
end $function$;
