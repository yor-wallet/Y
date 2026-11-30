-- DYT 19.4.1 — SMS au destinataire d'un transfert d'argent par numéro (administrateur, confirmé tout de suite).
-- Contenu du SMS : montant, date (heure de Mascate), référence de l'opération, et le numéro de l'expéditeur (administrateur).
-- Circuit : déclencheur AFTER INSERT sur transactions (FIAT_EXTERNAL, flow ADMIN_DIRECT, channel NUMBER) → appel de la fonction
-- credit-topup (branche « transfer », secret x-webhook-secret, même chemin que le SMS du transfert de crédit).
-- Le statut réel du fournisseur est écrit dans transactions.meta.sms (accepted / delivered / failed / processing). Jamais « envoyé » sans accusé.
-- Ajout seulement : fonctions, déclencheur. Aucune donnée touchée. Pas de transfert par banque : pas de numéro de téléphone, donc pas de SMS.
-- Retour arrière : 20261205_transfer_sms_rollback.sql

create or replace function public._transfer_sms_done(p_tx uuid, p_patch jsonb) returns void
 language plpgsql security definer set search_path to ''
as $function$
begin
  update public.transactions
     set meta = jsonb_set(meta, '{sms}', coalesce(meta -> 'sms', '{}'::jsonb) || coalesce(p_patch, '{}'::jsonb), true)
   where id = p_tx and kind = 'FIAT_EXTERNAL' and meta ->> 'flow' = 'ADMIN_DIRECT';
end $function$;

create or replace function public._dispatch_transfer_sms(p_tx uuid) returns void
 language plpgsql security definer set search_path to ''
as $function$
declare v_secret text;
begin
  select value into v_secret from public.app_private where key = 'email_webhook_secret';
  perform public._transfer_sms_done(p_tx, jsonb_build_object('status', 'QUEUED', 'at', now()));
  perform net.http_post(
    url := 'https://gebjmguoauvutiqvoswl.supabase.co/functions/v1/credit-topup',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret),
    body := jsonb_build_object('tx_id', p_tx, 'kind', 'transfer'),
    timeout_milliseconds := 5000);
exception when others then
  -- an SMS problem must never break a financial transaction: the state says it was not sent
  perform public._transfer_sms_done(p_tx, jsonb_build_object('status', 'NOT_SENT', 'at', now(), 'detail', 'dispatch_error'));
end $function$;

create or replace function public._trg_transfer_sms() returns trigger
 language plpgsql security definer set search_path to ''
as $function$
begin
  perform public._dispatch_transfer_sms(new.id);
  return new;
end $function$;

drop trigger if exists trg_transfer_sms on public.transactions;
create trigger trg_transfer_sms after insert on public.transactions
  for each row when (new.kind = 'FIAT_EXTERNAL' and new.meta ->> 'flow' = 'ADMIN_DIRECT' and new.meta ->> 'channel' = 'NUMBER')
  execute function public._trg_transfer_sms();

revoke all on function public._transfer_sms_done(uuid, jsonb) from public, anon, authenticated;
grant execute on function public._transfer_sms_done(uuid, jsonb) to service_role;
revoke all on function public._dispatch_transfer_sms(uuid) from public, anon, authenticated;
revoke all on function public._trg_transfer_sms() from public, anon, authenticated;
