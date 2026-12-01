-- DYT 20.0.4 — le statut du SMS d'une facture (flow ADMIN_BILL, facture par référence de compte) s'écrit aussi dans transactions.meta.sms.
-- Seule _transfer_sms_done change (flow ADMIN_DIRECT ou ADMIN_BILL). Aucune donnée touchée.
-- Retour arrière : 20261209_bill_sms_status_rollback.sql
create or replace function public._transfer_sms_done(p_tx uuid, p_patch jsonb) returns void
 language plpgsql security definer set search_path to ''
as $function$
begin
  update public.transactions
     set meta = jsonb_set(meta, '{sms}', coalesce(meta -> 'sms', '{}'::jsonb) || coalesce(p_patch, '{}'::jsonb), true)
   where id = p_tx and kind = 'FIAT_EXTERNAL' and meta ->> 'flow' in ('ADMIN_DIRECT', 'ADMIN_BILL');
end $function$;

revoke all on function public._transfer_sms_done(uuid, jsonb) from public, anon, authenticated;
grant execute on function public._transfer_sms_done(uuid, jsonb) to service_role;
