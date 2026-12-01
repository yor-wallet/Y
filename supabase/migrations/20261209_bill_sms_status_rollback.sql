-- DYT 20.0.4 — RETOUR ARRIÈRE : _transfer_sms_done ne concerne plus que le flow ADMIN_DIRECT (version 20261205).
create or replace function public._transfer_sms_done(p_tx uuid, p_patch jsonb) returns void
 language plpgsql security definer set search_path to ''
as $function$
begin
  update public.transactions
     set meta = jsonb_set(meta, '{sms}', coalesce(meta -> 'sms', '{}'::jsonb) || coalesce(p_patch, '{}'::jsonb), true)
   where id = p_tx and kind = 'FIAT_EXTERNAL' and meta ->> 'flow' = 'ADMIN_DIRECT';
end $function$;
