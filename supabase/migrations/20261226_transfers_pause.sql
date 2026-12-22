-- Appliquée le 22/12/2026 puis levée le même soir à la demande du propriétaire (« tu peux oublier ça ») : la pause est expirée, les transferts passent. Le mécanisme reste inactif.
-- « Désactive les transferts… problème technique, attendre jusqu'à 6 h » (propriétaire, 23/12/2026).
-- Pause réversible : app_settings.transfers_paused = {"until": "<horodatage>"} ; elle se lève seule à l'heure dite.
-- Un déclencheur refuse tout NOUVEAU transfert (aucune fonction existante n'est remplacée, aucune donnée modifiée).
create or replace function public.transfers_paused_until() returns timestamptz
language sql stable security definer set search_path = public as $$
  select t from (select (value->>'until')::timestamptz t from public.app_settings where key = 'transfers_paused') x where t > now()
$$;
revoke all on function public.transfers_paused_until() from public, anon;
grant execute on function public.transfers_paused_until() to authenticated;

create or replace function public._trg_transfers_pause() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind::text in ('FIAT_TRANSFER','FIAT_EXTERNAL','CRYPTO_TRANSFER','CRYPTO_SEND','CREDIT_TOPUP')
     and public.transfers_paused_until() is not null then
    raise exception 'transfers_paused';
  end if;
  return new;
end $$;
revoke all on function public._trg_transfers_pause() from public, anon, authenticated;

drop trigger if exists trg_transfers_pause on public.transactions;
create trigger trg_transfers_pause before insert on public.transactions for each row execute function public._trg_transfers_pause();
