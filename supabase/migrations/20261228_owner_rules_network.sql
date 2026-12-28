-- 20.1.1.79 — règles du propriétaire et réseau Amvora (28/12/2026 : « tout doit être comme mes règles, le réseau, le serveur, tout est à moi »).
-- 1. platform_owner : un seul propriétaire. Lui seul lit et change les règles, avec son code. Son compte peut être libre des règles de sortie.
-- 2. exit_rules : frais et plafond par crypto et par réseau (les frais d'avant restent la valeur de départ des cryptos natives).
-- 3. amvora_blocks / amvora_entries : registre privé. Chaque opération confirmée est scellée dans un bloc ; on ajoute, on ne modifie ni ne supprime.
-- Rien n'est supprimé, aucun solde ni aucun historique n'est touché. Retour arrière : 20261228_owner_rules_network_rollback.sql

insert into public.function_backups (tag, name, definition)
select '20261228_owner_rules', p.proname, pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('_crypto_withdraw_fee', 'crypto_withdraw_overview', '_ext_wallet_guard', 'ext_wallet_check', 'ext_wallet_add');

/* ---------- propriétaire ---------- */
create table if not exists public.platform_owner (
  one boolean primary key default true check (one),
  user_id uuid not null references public.profiles(id),
  free boolean not null default true
);
alter table public.platform_owner enable row level security;
revoke all on public.platform_owner from anon, authenticated;
insert into public.platform_owner (user_id) select id from public.profiles where yor_id = 'YOR-ASFNLS' and role = 'admin' on conflict do nothing;

create or replace function public._is_owner(p_user uuid) returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.platform_owner o join public.profiles p on p.id = o.user_id where o.user_id = p_user and p.role = 'admin' and p.status = 'ACTIVE') $$;
create or replace function public._owner_free(p_user uuid) returns boolean language sql stable security definer set search_path to '' as $$
  select public._is_owner(p_user) and coalesce((select free from public.platform_owner), false) $$;

/* ---------- frais et plafonds ---------- */
create table if not exists public.exit_rules (
  asset text not null, network text not null,
  fee numeric not null default 0 check (fee >= 0 and fee < 1000000),
  max_amount numeric check (max_amount is null or max_amount > 0),
  updated_at timestamptz not null default now(),
  primary key (asset, network),
  foreign key (asset, network) references public.asset_networks (asset, network)
);
alter table public.exit_rules enable row level security;
revoke all on public.exit_rules from anon, authenticated;
insert into public.app_settings (key, value) values ('ext_max_open', '3'::jsonb) on conflict (key) do nothing;
-- USDT et USDC partaient à 0 de frais : le propriétaire payait le réseau. Valeurs de départ, à changer dans « Mes règles ».
insert into public.exit_rules (asset, network, fee) values ('USDT','tron',2), ('USDT','ethereum',1), ('USDT','bsc',0.5), ('USDT','polygon',0.5),
  ('USDC','ethereum',1), ('USDC','bsc',0.5), ('USDC','polygon',0.5), ('USDC','solana',0.5) on conflict (asset, network) do nothing;

create or replace function public._exit_fee_base(p_asset text, p_network text) returns numeric language sql stable security definer set search_path to '' as $$
  select coalesce(
    (select r.fee from public.exit_rules r where r.asset = upper(p_asset) and r.network = lower(p_network)),
    case when (upper(p_asset), lower(p_network)) in (('BTC','bitcoin'),('LTC','litecoin'),('ETH','ethereum'),('BNB','bsc'),('SOL','solana'),('XRP','xrp'))
      then (select fee from public.network_fees where network = lower(p_network)) end, 0) $$;

create or replace function public._crypto_withdraw_fee(p_asset text, p_network text) returns numeric language sql stable security definer set search_path to '' as $$
  select case when public._owner_free((select auth.uid())) then 0 else public._exit_fee_base(p_asset, p_network) end $$;

create or replace function public.crypto_withdraw_overview() returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v_u uuid := (select auth.uid()); v_free boolean;
begin
  if v_u is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  v_free := public._owner_free(v_u);
  return jsonb_build_object(
    'enabled', public._setting_bool('withdraw_enabled', true),
    'kyc_required', public._setting_bool('require_kyc_for_withdraw', true) and not public._kyc_ok(v_u),
    'hold', (select jsonb_build_object('started_at', h.started_at, 'opens_at', h.opens_at, 'can_submit', now() >= h.opens_at) from public.crypto_withdraw_holds h where h.user_id = v_u and not public._kyc_ok(v_u)),
    'networks', coalesce((select jsonb_agg(jsonb_build_object('asset', a.asset, 'network', a.network, 'fee', public._crypto_withdraw_fee(a.asset, a.network),
        'max', case when v_free then null else r.max_amount end) order by a.asset, a.network)
      from public.asset_networks a left join public.exit_rules r on r.asset = a.asset and r.network = a.network), '[]'::jsonb),
    'balances', coalesce((select jsonb_object_agg(asset, avail) from (select asset, sum(available_balance) avail from public.crypto_wallets where user_id = v_u group by asset) s), '{}'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'reference', w.reference, 'asset', w.asset, 'network', w.network, 'address', w.address, 'memo', w.memo,
        'amount', w.amount, 'fee', w.fee, 'status', w.status, 'tx_hash', w.tx_hash, 'admin_note', w.admin_note, 'transaction_id', w.transaction_id,
        'created_at', w.created_at, 'processing_at', w.processing_at, 'completed_at', w.completed_at, 'decided_at', w.decided_at) order by w.created_at desc)
      from public.crypto_withdrawals w where w.user_id = v_u), '[]'::jsonb));
end $$;

/* ---------- chaque sortie, quel que soit son chemin, passe par ces règles ---------- */
create or replace function public._ext_wallet_guard() returns trigger language plpgsql security definer set search_path to '' as $$
declare m numeric;
begin
  if public._owner_free(new.user_id) then return new; end if;
  perform public._ext_wallet_require(new.network, new.address);
  select max_amount into m from public.exit_rules where asset = new.asset and network = new.network;
  if m is not null and new.amount > m then raise exception 'over_limit' using errcode = '22023'; end if;
  if (select count(*) from public.crypto_withdrawals where user_id = new.user_id and status in ('PENDING', 'PROCESSING')) >= public._setting_num('ext_max_open', 3) then
    raise exception 'too_many_open' using errcode = '54000'; end if;
  return new;
end $$;

/* `open` : aucune règle ne s'applique à cette personne ou à ce moment, l'écran ne bloque rien */
create or replace function public.ext_wallet_check(p_network text, p_address text) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v_u uuid := (select auth.uid()); s jsonb;
begin
  if v_u is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if not public._crypto_address_ok(p_network, btrim(p_address)) then raise exception 'invalid_address' using errcode = '22023'; end if;
  s := public._ext_wallet_state(p_network, p_address);
  if s ->> 'status' <> 'READY' and (public._owner_free(v_u) or not public._setting_bool('ext_wallet_required', true)) then
    s := s || jsonb_build_object('status', 'READY', 'open', true); end if;
  return s;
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
  h := case when public._owner_free(v_u) then 0 else public._setting_num('ext_wallet_wait_hours', 24) end;
  insert into public.external_wallets (user_id, network, address, memo, label, opens_at) values (v_u, v_net, v_addr, v_memo, v_label, now() + h * interval '1 hour') returning * into w;
  insert into public.notifications (user_id, type, title, message, data) values (v_u, 'EXTERNAL_WALLET', 'External wallet added', v_label || ' · ' || left(v_addr, 6) || '…' || right(v_addr, 4),
    jsonb_build_object('network', v_net, 'opens_at', w.opens_at));
  insert into public.audit_log (actor_id, action, target_id, details) values (v_u, 'EXTERNAL_WALLET_ADDED', v_u, jsonb_build_object('id', w.id, 'network', v_net, 'address', v_addr, 'opens_at', w.opens_at));
  return jsonb_build_object('ok', true, 'id', w.id, 'opens_at', w.opens_at);
end $$;

/* ---------- les règles, lues par les membres ; lues en entier et changées par le propriétaire ---------- */
create or replace function public.vault_rules() returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v_u uuid := (select auth.uid());
begin
  if v_u is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  return jsonb_build_object('enabled', public._setting_bool('withdraw_enabled', true), 'member_only', public._setting_bool('ext_wallet_required', true),
    'wait_hours', public._setting_num('ext_wallet_wait_hours', 24), 'max_open', public._setting_num('ext_max_open', 3), 'owner', public._is_owner(v_u), 'free', public._owner_free(v_u));
end $$;

create or replace function public.owner_rules_get() returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not public._is_owner((select auth.uid())) or not public.mfa_ok() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object('withdraw_enabled', public._setting_bool('withdraw_enabled', true), 'ext_wallet_required', public._setting_bool('ext_wallet_required', true),
    'ext_wallet_wait_hours', public._setting_num('ext_wallet_wait_hours', 24), 'ext_max_open', public._setting_num('ext_max_open', 3),
    'owner_free', (select free from public.platform_owner),
    'exits', (select jsonb_agg(jsonb_build_object('asset', a.asset, 'network', a.network, 'fee', public._exit_fee_base(a.asset, a.network), 'max', r.max_amount) order by a.asset, a.network)
      from public.asset_networks a left join public.exit_rules r on r.asset = a.asset and r.network = a.network));
end $$;

create or replace function public.owner_rules_set(p_rules jsonb, p_pin_grant uuid default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_u uuid := (select auth.uid()); v_before jsonb; k text; v jsonb; x jsonb; f numeric; m numeric;
begin
  if not public._is_owner(v_u) or not public.mfa_ok() then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(p_rules) is distinct from 'object' then raise exception 'invalid_value' using errcode = '22023'; end if;
  for k, v in select * from jsonb_each(p_rules) loop
    if k in ('withdraw_enabled', 'ext_wallet_required', 'owner_free') then
      if jsonb_typeof(v) <> 'boolean' then raise exception 'invalid_value' using errcode = '22023'; end if;
    elsif k in ('ext_wallet_wait_hours', 'ext_max_open') then
      if jsonb_typeof(v) <> 'number' then raise exception 'invalid_value' using errcode = '22023'; end if;
      f := (v #>> '{}')::numeric;
      if f <> trunc(f) or (k = 'ext_wallet_wait_hours' and f not between 0 and 168) or (k = 'ext_max_open' and f not between 1 and 3) then raise exception 'invalid_value' using errcode = '22023'; end if;
    elsif k = 'exits' then
      if jsonb_typeof(v) <> 'array' then raise exception 'invalid_value' using errcode = '22023'; end if;
    else raise exception 'unknown_setting' using errcode = '22023'; end if;
  end loop;
  perform public._consume_grant(p_pin_grant);
  v_before := public.owner_rules_get();
  insert into public.app_settings (key, value, updated_by)
    select e.key, e.value, v_u from jsonb_each(p_rules) e where e.key in ('withdraw_enabled', 'ext_wallet_required', 'ext_wallet_wait_hours', 'ext_max_open')
    on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = excluded.updated_by;
  if p_rules ? 'owner_free' then update public.platform_owner set free = (p_rules ->> 'owner_free')::boolean where one; end if;
  for x in select * from jsonb_array_elements(coalesce(p_rules -> 'exits', '[]'::jsonb)) loop
    if jsonb_typeof(x -> 'fee') is distinct from 'number' or coalesce(jsonb_typeof(x -> 'max'), 'null') not in ('number', 'null') then raise exception 'invalid_value' using errcode = '22023'; end if;
    f := round((x ->> 'fee')::numeric, 8); m := round((x ->> 'max')::numeric, 8);
    if f < 0 or f >= 1000000 or m <= 0 then raise exception 'invalid_value' using errcode = '22023'; end if;
    if not exists (select 1 from public.asset_networks where asset = x ->> 'asset' and network = x ->> 'network') then raise exception 'unsupported_asset_network' using errcode = '22023'; end if;
    insert into public.exit_rules (asset, network, fee, max_amount) values (x ->> 'asset', x ->> 'network', f, m)
      on conflict (asset, network) do update set fee = excluded.fee, max_amount = excluded.max_amount, updated_at = now();
  end loop;
  insert into public.audit_log (actor_id, action, target_id, details) values (v_u, 'OWNER_RULES', v_u, jsonb_build_object('before', v_before, 'change', p_rules));
  return public.owner_rules_get();
end $$;

/* ---------- réseau Amvora : registre privé, par blocs ---------- */
create table if not exists public.amvora_blocks (
  height bigint primary key check (height >= 0),
  prev_hash text not null, hash text not null unique, root text not null, n int not null, sealed_at timestamptz not null
);
create table if not exists public.amvora_entries (
  block bigint not null references public.amvora_blocks(height), idx int not null,
  transaction_id uuid not null references public.transactions(id), status text not null, digest text not null,
  primary key (block, idx), unique (transaction_id, status)
);
alter table public.amvora_blocks enable row level security;
alter table public.amvora_entries enable row level security;
revoke all on public.amvora_blocks, public.amvora_entries from anon, authenticated;

create or replace function public._amvora_append_only() returns trigger language plpgsql set search_path to '' as $$
begin raise exception 'append_only' using errcode = '42501'; end $$;
drop trigger if exists append_only on public.amvora_blocks;
create trigger append_only before update or delete or truncate on public.amvora_blocks for each statement execute function public._amvora_append_only();
drop trigger if exists append_only on public.amvora_entries;
create trigger append_only before update or delete or truncate on public.amvora_entries for each statement execute function public._amvora_append_only();

/* l'empreinte d'une opération : ce qui ne doit plus jamais changer une fois confirmé */
create or replace function public._amvora_digest(t public.transactions, p_status text) returns text language sql stable set search_path to '' as $$
  select encode(sha256(convert_to(concat_ws('|', t.id, coalesce(t.reference, ''), t.kind, coalesce(t.sender_id::text, ''), coalesce(t.receiver_id::text, ''), coalesce(t.asset, ''), coalesce(t.network, ''),
    trim_scale(t.amount), trim_scale(coalesce(t.fee, 0)), trim_scale(coalesce(t.total, 0)), extract(epoch from t.created_at), p_status), 'UTF8')), 'hex') $$;
create or replace function public._amvora_hash(p_height bigint, p_prev text, p_root text, p_n int, p_at timestamptz) returns text language sql stable set search_path to '' as $$
  select encode(sha256(convert_to(concat_ws('|', 'AMVORA', p_height, p_prev, p_root, p_n, extract(epoch from p_at)), 'UTF8')), 'hex') $$;

/* bloc d'origine, vide */
insert into public.amvora_blocks (height, prev_hash, hash, root, n, sealed_at)
  select 0, repeat('0', 64), public._amvora_hash(0, repeat('0', 64), r, 0, a), r, 0, a from (select encode(sha256(''::bytea), 'hex') r, clock_timestamp() a) o
  on conflict do nothing;

/* scelle les opérations confirmées en attente (50 par bloc). Hors des paiements : un incident ici ne peut pas bloquer un transfert.
   Les opérations d'essai (meta.demo) n'entrent pas dans le registre. */
create or replace function public._amvora_seal() returns int language plpgsql security definer set search_path to '' as $$
declare p public.amvora_blocks; recs public.transactions[]; d text[]; r public.transactions; v_root text; v_at timestamptz; v_hash text; made int := 0;
begin
  if not pg_try_advisory_xact_lock(hashtextextended('amvora_chain', 7)) then return 0; end if;
  loop
    select array_agg(q.t order by q.at, (q.t).id) into recs from (
      select t, coalesce(t.confirmed_at, t.created_at) as at from public.transactions t
      where t.status in ('CONFIRMED', 'COMPLETED', 'REFUNDED') and coalesce(t.meta ->> 'demo', '') <> 'true'
        and not exists (select 1 from public.amvora_entries e where e.transaction_id = t.id and e.status = t.status)
      order by coalesce(t.confirmed_at, t.created_at), t.id limit 50) q;
    exit when recs is null;
    d := '{}';
    foreach r in array recs loop d := d || public._amvora_digest(r, r.status); end loop;
    select * into p from public.amvora_blocks order by height desc limit 1;
    v_root := encode(sha256(convert_to(array_to_string(d, ''), 'UTF8')), 'hex'); v_at := clock_timestamp();
    v_hash := public._amvora_hash(p.height + 1, p.hash, v_root, array_length(d, 1), v_at);
    insert into public.amvora_blocks (height, prev_hash, hash, root, n, sealed_at) values (p.height + 1, p.hash, v_hash, v_root, array_length(d, 1), v_at);
    for i in 1 .. array_length(d, 1) loop
      insert into public.amvora_entries (block, idx, transaction_id, status, digest) values (p.height + 1, i, (recs[i]).id, (recs[i]).status, d[i]);
    end loop;
    made := made + 1;
  end loop;
  return made;
end $$;

/* la tête de la chaîne : hauteur, empreinte, heure. Le nombre d'opérations n'est donné qu'au propriétaire. */
create or replace function public.amvora_chain() returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_u uuid := (select auth.uid());
begin
  if v_u is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  perform public._amvora_seal();
  return (select jsonb_build_object('height', b.height, 'hash', b.hash, 'at', floor(extract(epoch from b.sealed_at) * 1000), 'now', floor(extract(epoch from clock_timestamp()) * 1000))
      from public.amvora_blocks b order by b.height desc limit 1)
    || case when public._is_owner(v_u) then jsonb_build_object('entries', (select count(*) from public.amvora_entries)) else '{}'::jsonb end;
end $$;

/* la preuve d'une opération, pour les deux personnes concernées */
create or replace function public.amvora_proof(p_tx uuid) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_u uuid := (select auth.uid()); t public.transactions;
begin
  if v_u is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  select * into t from public.transactions where id = p_tx and (sender_id = v_u or receiver_id = v_u or public.is_admin());
  if t.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform public._amvora_seal();
  return (select jsonb_build_object('block', b.height, 'hash', b.hash, 'digest', e.digest, 'at', floor(extract(epoch from b.sealed_at) * 1000), 'intact', e.digest = public._amvora_digest(t, e.status))
    from public.amvora_entries e join public.amvora_blocks b on b.height = e.block where e.transaction_id = p_tx order by b.height desc limit 1);
end $$;

/* recalcule toute la chaîne, et compare chaque opération scellée à ce que la base contient aujourd'hui */
create or replace function public.amvora_verify() returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare b public.amvora_blocks; v_prev text := repeat('0', 64); h bigint := 0; v_root text; v_n int; v_bad bigint; v_alt jsonb;
begin
  if not public._is_owner((select auth.uid())) then raise exception 'forbidden' using errcode = '42501'; end if;
  for b in select * from public.amvora_blocks order by height loop
    select encode(sha256(convert_to(coalesce(string_agg(digest, '' order by idx), ''), 'UTF8')), 'hex'), count(*) into v_root, v_n from public.amvora_entries where block = b.height;
    if b.height <> h or b.prev_hash <> v_prev or b.root <> v_root or b.n <> v_n or b.hash <> public._amvora_hash(b.height, b.prev_hash, b.root, b.n, b.sealed_at) then v_bad := h; exit; end if;
    v_prev := b.hash; h := h + 1;
  end loop;
  select jsonb_agg(t.reference) into v_alt from public.amvora_entries e join public.transactions t on t.id = e.transaction_id where e.digest <> public._amvora_digest(t, e.status);
  return jsonb_build_object('ok', v_bad is null and v_alt is null, 'blocks', h, 'entries', (select count(*) from public.amvora_entries), 'bad_block', v_bad, 'altered', coalesce(v_alt, '[]'::jsonb));
end $$;

/* ---------- droits ---------- */
revoke all on function public._is_owner(uuid), public._owner_free(uuid), public._exit_fee_base(text, text), public._crypto_withdraw_fee(text, text), public._ext_wallet_guard(), public._amvora_append_only(),
  public._amvora_digest(public.transactions, text), public._amvora_hash(bigint, text, text, int, timestamptz), public._amvora_seal(),
  public.crypto_withdraw_overview(), public.ext_wallet_check(text, text), public.ext_wallet_add(text, text, text, text, uuid), public.vault_rules(), public.owner_rules_get(), public.owner_rules_set(jsonb, uuid),
  public.amvora_chain(), public.amvora_proof(uuid), public.amvora_verify() from public, anon, authenticated;
grant execute on function public.crypto_withdraw_overview(), public.ext_wallet_check(text, text), public.ext_wallet_add(text, text, text, text, uuid), public.vault_rules(), public.owner_rules_get(), public.owner_rules_set(jsonb, uuid),
  public.amvora_chain(), public.amvora_proof(uuid), public.amvora_verify() to authenticated;

select cron.schedule('amvora-seal', '* * * * *', 'select public._amvora_seal()');
