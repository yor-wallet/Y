-- 20.1.1.30 — Coffre crypto : la personne met de côté (cache) une partie d'un solde crypto, puis la reprend.
-- Aucun rendement, aucun intérêt, aucune opération « transactions » : seulement un déplacement entre le solde disponible
-- d'un portefeuille (crypto_wallets) et une réserve à part (crypto_vault), avec un journal (crypto_vault_log).
-- Objets NOUVEAUX seulement (aucune fonction existante remplacée, donc pas de sauvegarde function_backups nécessaire) ;
-- le « coffre » en OMR (vaults, vault_move…) n'est pas touché. Retour arrière : 20261216_crypto_vault_rollback.sql.

create table if not exists public.crypto_vault (
  user_id uuid not null references auth.users(id) on delete restrict,
  asset text not null,
  network text not null,
  amount numeric(38, 12) not null default 0 check (amount >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, asset, network)
);
create table if not exists public.crypto_vault_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  asset text not null,
  network text not null,
  direction text not null check (direction in ('in', 'out')),
  amount numeric(38, 12) not null check (amount > 0),
  reference text not null,
  created_at timestamptz not null default now()
);
create index if not exists crypto_vault_log_user_idx on public.crypto_vault_log (user_id, created_at desc);
alter table public.crypto_vault enable row level security;       -- aucune policy : invisible par l'API, seules les fonctions ci-dessous y touchent
alter table public.crypto_vault_log enable row level security;
revoke all on public.crypto_vault from anon, authenticated;
revoke all on public.crypto_vault_log from anon, authenticated;

create or replace function public.crypto_vault_move(p_asset text, p_network text, p_amount numeric, p_direction text, p_idempotency_key text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid()); v_rows int; v_cached jsonb; v_result jsonb;
  v_asset text := upper(btrim(coalesce(p_asset, ''))); v_net text := lower(btrim(coalesce(p_network, '')));
  v_dir text := lower(coalesce(p_direction, '')); v_amt numeric := round(coalesce(p_amount, 0), 8);
  v_avail numeric; v_vault numeric; v_ref text;
begin
  if v_uid is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if p_idempotency_key is null or length(p_idempotency_key) < 8 then raise exception 'idempotency_key_required' using errcode = '22023'; end if;
  if v_dir not in ('in', 'out') then raise exception 'invalid_direction' using errcode = '22023'; end if;
  if v_asset not in ('BTC','ETH','USDT','USDC','BNB','SOL','TRX','XRP','LTC','DOGE','ADA','AVAX','POL') then raise exception 'unsupported_asset' using errcode = '22023'; end if;
  if v_amt <= 0 then raise exception 'invalid_amount' using errcode = '22023'; end if;
  if not public._setting_bool('crypto_vault_enabled', true) then raise exception 'vault_disabled' using errcode = '22023'; end if;

  insert into public.idempotency_keys (user_id, key) values (v_uid, p_idempotency_key) on conflict do nothing;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then select result into v_cached from public.idempotency_keys where user_id = v_uid and key = p_idempotency_key; return v_cached; end if;

  select available_balance into v_avail from public.crypto_wallets where user_id = v_uid and asset = v_asset and network = v_net for update;
  if not found then raise exception 'wallet_missing' using errcode = 'P0002'; end if;
  insert into public.crypto_vault (user_id, asset, network) values (v_uid, v_asset, v_net) on conflict do nothing;
  select amount into v_vault from public.crypto_vault where user_id = v_uid and asset = v_asset and network = v_net for update;

  if v_dir = 'in' then
    if v_avail < v_amt then raise exception 'insufficient_balance' using errcode = '23514'; end if;
    update public.crypto_wallets set balance = balance - v_amt, available_balance = available_balance - v_amt where user_id = v_uid and asset = v_asset and network = v_net;
    update public.crypto_vault set amount = amount + v_amt, updated_at = now() where user_id = v_uid and asset = v_asset and network = v_net;
  else
    if v_vault < v_amt then raise exception 'insufficient_vault' using errcode = '23514'; end if;
    update public.crypto_vault set amount = amount - v_amt, updated_at = now() where user_id = v_uid and asset = v_asset and network = v_net;
    update public.crypto_wallets set balance = balance + v_amt, available_balance = available_balance + v_amt where user_id = v_uid and asset = v_asset and network = v_net;
  end if;
  v_ref := public.new_tx_reference();
  insert into public.crypto_vault_log (user_id, asset, network, direction, amount, reference) values (v_uid, v_asset, v_net, v_dir, v_amt, v_ref);

  select jsonb_build_object('ok', true, 'reference', v_ref, 'direction', v_dir, 'asset', v_asset, 'network', v_net, 'amount', v_amt,
    'vault', (select amount from public.crypto_vault where user_id = v_uid and asset = v_asset and network = v_net),
    'available', (select available_balance from public.crypto_wallets where user_id = v_uid and asset = v_asset and network = v_net)) into v_result;
  update public.idempotency_keys set result = v_result where user_id = v_uid and key = p_idempotency_key;
  return v_result;
end $$;

create or replace function public.crypto_vault_list()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  return jsonb_build_object(
    'enabled', public._setting_bool('crypto_vault_enabled', true),
    'items', coalesce((select jsonb_agg(jsonb_build_object('asset', v.asset, 'network', v.network, 'amount', v.amount, 'updated_at', v.updated_at) order by v.updated_at desc)
                       from public.crypto_vault v where v.user_id = v_uid and v.amount > 0), '[]'::jsonb),
    'log', coalesce((select jsonb_agg(jsonb_build_object('asset', l.asset, 'network', l.network, 'direction', l.direction, 'amount', l.amount, 'reference', l.reference, 'created_at', l.created_at) order by l.created_at desc)
                     from (select * from public.crypto_vault_log where user_id = v_uid order by created_at desc limit 20) l), '[]'::jsonb));
end $$;

create or replace function public.admin_crypto_vault_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object('totals', coalesce((select jsonb_agg(jsonb_build_object('asset', asset, 'network', network, 'amount', s, 'people', n) order by asset)
    from (select asset, network, sum(amount) s, count(*) n from public.crypto_vault where amount > 0 group by asset, network) t), '[]'::jsonb));
end $$;

revoke all on function public.crypto_vault_move(text, text, numeric, text, text) from public, anon;
revoke all on function public.crypto_vault_list() from public, anon;
revoke all on function public.admin_crypto_vault_overview() from public, anon;
grant execute on function public.crypto_vault_move(text, text, numeric, text, text) to authenticated;
grant execute on function public.crypto_vault_list() to authenticated;
grant execute on function public.admin_crypto_vault_overview() to authenticated;
