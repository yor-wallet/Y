-- Propriétaire, 30/12/2026 à 23 h (Oman) : « tous les retraits, crypto, transferts sont bloqués jusqu'à demain 10 h ; pour l'admin, uniquement les crypto ».
-- app_settings.withdraw_paused = {"until": …} : se lève seule. Aucune fonction remplacée, aucune donnée modifiée ; les demandes déjà faites ne sont pas touchées.
-- Retrait bancaire : refusé aux comptes, permis aux administrateurs. Envoi et retrait crypto : refusés à tous.
-- Pour lever avant l'heure : mettre « until » dans le passé. Retour arrière : 20261231_withdraw_pause_rollback.sql
create or replace function public.withdraw_paused_until() returns timestamptz
language sql stable security definer set search_path = public as $$
  select t from (select (value->>'until')::timestamptz t from public.app_settings where key = 'withdraw_paused') x where t > now()
$$;
revoke all on function public.withdraw_paused_until() from public, anon;
grant execute on function public.withdraw_paused_until() to authenticated;

create or replace function public._trg_withdraw_pause() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.withdraw_paused_until() is null then return new; end if;
  if tg_table_name = 'withdrawal_requests' then
    if exists (select 1 from public.profiles p where p.id = new.user_id and p.role::text = 'admin') then return new; end if;
  elsif tg_table_name = 'transactions' then
    if new.kind::text not in ('CRYPTO_TRANSFER', 'CRYPTO_SEND', 'CRYPTO_WITHDRAWAL') then return new; end if;
  end if;
  raise exception 'withdraw_paused';
end $$;
revoke all on function public._trg_withdraw_pause() from public, anon, authenticated;

drop trigger if exists trg_withdraw_pause on public.withdrawal_requests;
create trigger trg_withdraw_pause before insert on public.withdrawal_requests for each row execute function public._trg_withdraw_pause();
drop trigger if exists trg_withdraw_pause on public.crypto_withdrawals;
create trigger trg_withdraw_pause before insert on public.crypto_withdrawals for each row execute function public._trg_withdraw_pause();
drop trigger if exists trg_withdraw_pause on public.transactions;
create trigger trg_withdraw_pause before insert on public.transactions for each row execute function public._trg_withdraw_pause();

insert into public.app_settings (key, value) values ('withdraw_paused', '{"until": "2026-12-31T10:00:00+04:00"}'::jsonb)
  on conflict (key) do update set value = excluded.value;
