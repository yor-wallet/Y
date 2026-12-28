-- Coffre crypto : une sortie ne part que vers un portefeuille externe enregistré par un membre Amvora actif.
-- La règle s'allume avec app_settings.ext_wallet_required = true (éteinte à l'installation, allumée quand l'écran est en ligne).
-- Un portefeuille neuf attend `ext_wallet_wait_hours` (24 h) avant de recevoir. Rien n'est supprimé : retirer = REMOVED.
create table if not exists public.external_wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  network text not null,
  address text not null,
  memo text,
  label text not null,
  status text not null default 'ACTIVE' check (status in ('ACTIVE','REMOVED')),
  created_at timestamptz not null default now(),
  opens_at timestamptz not null,
  removed_at timestamptz
);
create unique index if not exists external_wallets_one on public.external_wallets (user_id, network, address) where status = 'ACTIVE';
create index if not exists external_wallets_addr on public.external_wallets (network, address) where status = 'ACTIVE';
alter table public.external_wallets enable row level security;
revoke all on public.external_wallets from anon, authenticated;

insert into public.app_settings (key, value) values ('ext_wallet_required', 'false'::jsonb), ('ext_wallet_wait_hours', '24'::jsonb) on conflict (key) do nothing;

-- les adresses 0x et bech32 ne dépendent pas de la casse ; les autres oui
create or replace function public._ext_norm(p_network text, p_address text) returns text language sql immutable set search_path to '' as $$
  select case when btrim(p_address) ~* '^(0x|bc1|ltc1)' then lower(btrim(p_address)) else btrim(p_address) end $$;

create or replace function public._ext_wallet_state(p_network text, p_address text) returns jsonb
language sql stable security definer set search_path to '' as $$
  select coalesce((
    select jsonb_build_object('status', case when bool_or(w.opens_at <= now()) then 'READY' else 'WAITING' end,
      'opens_at', min(w.opens_at), 'mine', coalesce(bool_or(w.user_id = (select auth.uid())), false))
    from public.external_wallets w join public.profiles p on p.id = w.user_id and p.status = 'ACTIVE'
    where w.status = 'ACTIVE' and w.network = lower(btrim(p_network)) and w.address = public._ext_norm(p_network, p_address)
    having count(*) > 0), jsonb_build_object('status', 'UNKNOWN', 'mine', false)) $$;

create or replace function public._ext_wallet_require(p_network text, p_address text) returns void
language plpgsql stable security definer set search_path to '' as $$
declare s text;
begin
  if not public._setting_bool('ext_wallet_required', true) then return; end if;
  s := public._ext_wallet_state(p_network, p_address) ->> 'status';
  if s = 'UNKNOWN' then raise exception 'recipient_not_member' using errcode = '42501'; end if;
  if s = 'WAITING' then raise exception 'wallet_waiting' using errcode = '42501'; end if;
end $$;

-- toute demande de sortie passe ici, quel que soit le chemin (site, application Android, anciennes fonctions)
create or replace function public._ext_wallet_guard() returns trigger language plpgsql security definer set search_path to '' as $$
begin perform public._ext_wallet_require(new.network, new.address); return new; end $$;
drop trigger if exists ext_wallet_guard on public.crypto_withdrawals;
create trigger ext_wallet_guard before insert on public.crypto_withdrawals for each row execute function public._ext_wallet_guard();

create or replace function public.ext_wallet_list() returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if (select auth.uid()) is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'network', network, 'address', address, 'memo', memo, 'label', label,
    'created_at', created_at, 'opens_at', opens_at, 'ready', opens_at <= now()) order by created_at desc)
    from public.external_wallets where user_id = (select auth.uid()) and status = 'ACTIVE'), '[]'::jsonb);
end $$;

create or replace function public.ext_wallet_check(p_network text, p_address text) returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if (select auth.uid()) is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if not public._crypto_address_ok(p_network, btrim(p_address)) then raise exception 'invalid_address' using errcode = '22023'; end if;
  return public._ext_wallet_state(p_network, p_address);
end $$;

create or replace function public.ext_wallet_add(p_network text, p_address text, p_label text, p_memo text default null, p_pin_grant uuid default null) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare v_u uuid := (select auth.uid()); v_net text := lower(btrim(coalesce(p_network,''))); v_addr text; v_label text := left(btrim(coalesce(p_label,'')), 40);
  v_memo text := nullif(btrim(coalesce(p_memo,'')), ''); w public.external_wallets; h numeric;
begin
  if v_u is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles where id = v_u and status = 'ACTIVE') then raise exception 'sender_inactive' using errcode = '42501'; end if;
  if not public._crypto_address_ok(v_net, btrim(coalesce(p_address,''))) then raise exception 'invalid_address' using errcode = '22023'; end if;
  if length(v_label) < 2 then raise exception 'invalid_label' using errcode = '22023'; end if;
  if v_memo is not null and (v_net <> 'xrp' or v_memo !~ '^[0-9]{1,10}$') then raise exception 'invalid_memo' using errcode = '22023'; end if;
  v_addr := public._ext_norm(v_net, p_address);
  if exists (select 1 from public.wallet_addresses where lower(address) = lower(v_addr)) or exists (select 1 from public.crypto_wallets where lower(address) = lower(v_addr)) then
    raise exception 'internal_address_not_allowed' using errcode = '22023'; end if;
  perform public._consume_grant(p_pin_grant);
  perform pg_advisory_xact_lock(hashtextextended(v_u::text, 28));
  if exists (select 1 from public.external_wallets where user_id = v_u and network = v_net and address = v_addr and status = 'ACTIVE') then raise exception 'wallet_exists' using errcode = '23505'; end if;
  if (select count(*) from public.external_wallets where user_id = v_u and status = 'ACTIVE') >= 20 then raise exception 'wallet_limit' using errcode = '54000'; end if;
  h := coalesce((select (value #>> '{}')::numeric from public.app_settings where key = 'ext_wallet_wait_hours'), 24);
  insert into public.external_wallets (user_id, network, address, memo, label, opens_at) values (v_u, v_net, v_addr, v_memo, v_label, now() + h * interval '1 hour') returning * into w;
  insert into public.notifications (user_id, type, title, message, data) values (v_u, 'EXTERNAL_WALLET', 'External wallet added', v_label || ' · ' || left(v_addr, 6) || '…' || right(v_addr, 4),
    jsonb_build_object('network', v_net, 'opens_at', w.opens_at));
  insert into public.audit_log (actor_id, action, target_id, details) values (v_u, 'EXTERNAL_WALLET_ADDED', v_u, jsonb_build_object('id', w.id, 'network', v_net, 'address', v_addr, 'opens_at', w.opens_at));
  return jsonb_build_object('ok', true, 'id', w.id, 'opens_at', w.opens_at);
end $$;

create or replace function public.ext_wallet_remove(p_id uuid) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_u uuid := (select auth.uid()); w public.external_wallets;
begin
  if v_u is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  update public.external_wallets set status = 'REMOVED', removed_at = now() where id = p_id and user_id = v_u and status = 'ACTIVE' returning * into w;
  if w.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  insert into public.audit_log (actor_id, action, target_id, details) values (v_u, 'EXTERNAL_WALLET_REMOVED', v_u, jsonb_build_object('id', w.id, 'network', w.network, 'address', w.address));
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public._ext_norm(text,text), public._ext_wallet_state(text,text), public._ext_wallet_require(text,text), public._ext_wallet_guard(),
  public.ext_wallet_list(), public.ext_wallet_check(text,text), public.ext_wallet_add(text,text,text,text,uuid), public.ext_wallet_remove(uuid) from public, anon, authenticated;
grant execute on function public.ext_wallet_list(), public.ext_wallet_check(text,text), public.ext_wallet_add(text,text,text,text,uuid), public.ext_wallet_remove(uuid) to authenticated;
