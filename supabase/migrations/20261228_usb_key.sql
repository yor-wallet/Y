-- 20.1.1.83 — CLÉ USB AMVORA (propriétaire, 28/12/2026) : des fonds du réseau Amvora placés sur une clé USB.
-- La clé privée (Ed25519, tirée de 24 mots) reste chiffrée sur la clé USB ; le serveur ne connaît que la clé publique.
-- Charger : le propriétaire, avec son code, sur une clé déjà relue (signature reçue). Dépenser / restaurer : toute personne
-- qui détient la clé, connectée à son compte, avec un message signé vérifié par la fonction Edge `usb-key` (service_role).
-- Objets NOUVEAUX ; seules my_transactions / my_transaction_detail sont remplacées (nom « Boost » évité pour la clé),
-- sauvegardées dans function_backups (tag 20261228_usb_key). Retour arrière : 20261228_usb_key_rollback.sql.

insert into public.function_backups (tag, name, definition)
select '20261228_usb_key', p.proname, pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('my_transactions', 'my_transaction_detail');

create table if not exists public.usb_keys (
  id uuid primary key default gen_random_uuid(),
  public_key text not null unique check (public_key ~ '^[0-9a-f]{64}$'),
  label text not null check (length(label) between 1 and 40),
  created_by uuid not null references public.profiles(id) on delete restrict,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'DISABLED')),
  proven_at timestamptz,                         -- une signature valable a été reçue : la clé USB se relit
  last_nonce bigint not null default 0,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.usb_key_balances (
  key_id uuid not null references public.usb_keys(id) on delete restrict,
  asset text not null,
  network text not null,                         -- réseau d'origine du dépôt : les totaux par réseau sont conservés
  amount numeric(38, 10) not null default 0 check (amount >= 0),
  updated_at timestamptz not null default now(),
  primary key (key_id, asset, network)
);
create table if not exists public.usb_key_ops (
  id uuid primary key default gen_random_uuid(),
  key_id uuid not null references public.usb_keys(id) on delete restrict,
  op text not null check (op in ('LOAD', 'SPEND', 'RESTORE')),
  user_id uuid not null references public.profiles(id) on delete restrict,
  asset text not null,
  amount numeric(38, 10) not null check (amount > 0),
  nonce bigint,
  transaction_id uuid not null references public.transactions(id) on delete restrict,
  request text,                                  -- le message signé (rejeu à l'identique = même réponse, rien de plus)
  result jsonb,
  created_at timestamptz not null default now()
);
create unique index if not exists usb_key_ops_nonce_idx on public.usb_key_ops (key_id, nonce) where nonce is not null;
create index if not exists usb_key_ops_key_idx on public.usb_key_ops (key_id, created_at desc);
alter table public.usb_keys enable row level security;            -- aucune policy : invisible par l'API
alter table public.usb_key_balances enable row level security;
alter table public.usb_key_ops enable row level security;
revoke all on public.usb_keys, public.usb_key_balances, public.usb_key_ops from anon, authenticated;

-- soldes d'une clé, par crypto
create or replace function public._usb_balances(p_key uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('asset', x.asset, 'amount', trim_scale(x.amount)) order by x.asset), '[]'::jsonb)
  from (select asset, sum(amount) as amount from public.usb_key_balances where key_id = p_key group by asset having sum(amount) > 0) x $$;

-- dernières opérations d'une clé (jamais de nom d'une autre personne)
create or replace function public._usb_history(p_key uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('op', x.op, 'asset', x.asset, 'amount', trim_scale(x.amount), 'reference', x.reference, 'created_at', x.created_at) order by x.created_at desc), '[]'::jsonb)
  from (select o.op, o.asset, o.amount, o.created_at, t.reference from public.usb_key_ops o join public.transactions t on t.id = o.transaction_id
        where o.key_id = p_key order by o.created_at desc limit 20) x $$;

create or replace function public.usb_key_list() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_owner boolean;
begin
  if v_uid is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  v_owner := public._is_owner(v_uid) and public.mfa_ok();
  return jsonb_build_object('enabled', public._setting_bool('usb_keys_enabled', true), 'owner', v_owner,
    'keys', case when not v_owner then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'label', k.label, 'public_key', k.public_key,
        'status', k.status, 'proven', k.proven_at is not null, 'created_at', k.created_at, 'last_used_at', k.last_used_at,
        'balances', public._usb_balances(k.id), 'ops', public._usb_history(k.id)) order by k.created_at desc)
      from public.usb_keys k where k.created_by = v_uid), '[]'::jsonb) end);
end $$;

create or replace function public.usb_key_create(p_public_key text, p_label text, p_pin_grant uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_pk text := lower(btrim(coalesce(p_public_key, ''))); v_label text := left(btrim(coalesce(p_label, '')), 40); v_id uuid;
begin
  if v_uid is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if not public._is_owner(v_uid) then raise exception 'forbidden' using errcode = '42501'; end if;
  if not public._setting_bool('usb_keys_enabled', true) then raise exception 'usb_disabled' using errcode = '22023'; end if;
  if v_pk !~ '^[0-9a-f]{64}$' then raise exception 'invalid_public_key' using errcode = '22023'; end if;
  if v_label = '' then raise exception 'label_required' using errcode = '22023'; end if;
  if (select count(*) from public.usb_keys where created_by = v_uid and status = 'ACTIVE') >= 10 then raise exception 'too_many_keys' using errcode = '22023'; end if;
  perform public._consume_grant(p_pin_grant);      -- code PIN + double vérification (mfa_ok)
  insert into public.usb_keys (public_key, label, created_by) values (v_pk, v_label, v_uid) returning id into v_id;
  insert into public.audit_log (actor_id, action, target_id, details) values (v_uid, 'USB_KEY_CREATED', v_uid, jsonb_build_object('key', v_id, 'label', v_label));
  return jsonb_build_object('ok', true, 'id', v_id, 'label', v_label);
end $$;

-- charger : du portefeuille du propriétaire vers la clé (VAULT_IN)
create or replace function public.usb_key_load(p_key_id uuid, p_asset text, p_amount numeric, p_idempotency_key text, p_pin_grant uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid()); v_asset text := upper(btrim(coalesce(p_asset, ''))); v_amt numeric(38,10) := round(coalesce(p_amount, 0), 8);
  k public.usb_keys; w record; v_left numeric; v_part numeric; v_have numeric; v_bal numeric; v_yor text; v_tx uuid; v_ref text; v_at timestamptz; v_rows int; v_result jsonb; v_cached jsonb;
begin
  if v_uid is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if p_idempotency_key is null or length(p_idempotency_key) < 8 then raise exception 'idempotency_key_required' using errcode = '22023'; end if;
  v_cached := public._idem_replay(p_idempotency_key); if v_cached is not null then return v_cached; end if;
  if not public._is_owner(v_uid) then raise exception 'forbidden' using errcode = '42501'; end if;
  if not public._setting_bool('usb_keys_enabled', true) then raise exception 'usb_disabled' using errcode = '22023'; end if;
  if public.transfers_paused_until() is not null then raise exception 'transfers_paused' using errcode = '22023'; end if;
  if v_amt <= 0 then raise exception 'invalid_amount' using errcode = '22023'; end if;
  perform public._consume_grant(p_pin_grant);
  insert into public.idempotency_keys (user_id, key) values (v_uid, p_idempotency_key) on conflict do nothing;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then select result into v_cached from public.idempotency_keys where user_id = v_uid and key = p_idempotency_key; return v_cached; end if;

  select * into k from public.usb_keys where id = p_key_id and created_by = v_uid for update;
  if k.id is null then raise exception 'key_unknown' using errcode = 'P0002'; end if;
  if k.status <> 'ACTIVE' then raise exception 'key_disabled' using errcode = '22023'; end if;
  if k.proven_at is null then raise exception 'key_not_proven' using errcode = '22023'; end if;   -- la clé USB doit d'abord se relire
  select yor_id into v_yor from public.profiles where id = v_uid and status = 'ACTIVE';
  if v_yor is null then raise exception 'account_inactive' using errcode = '42501'; end if;

  perform 1 from public.crypto_wallets where user_id = v_uid and asset = v_asset order by network for update;
  select coalesce(sum(available_balance), 0) into v_have from public.crypto_wallets where user_id = v_uid and asset = v_asset;
  if v_have < v_amt then raise exception 'insufficient_balance' using errcode = '23514'; end if;

  v_at := clock_timestamp(); v_ref := public.new_tx_reference();
  insert into public.transactions (reference, kind, sender_id, receiver_id, sender_yor_id, receiver_yor_id, asset, network, amount, fee, total, status, confirmed_at, meta)
    values (v_ref, 'VAULT_IN', v_uid, v_uid, v_yor, v_yor, v_asset, 'Amvora', v_amt, 0, v_amt, 'CONFIRMED', v_at,
            jsonb_build_object('confirm', 'AUTO', 'confirmedAt', v_at, 'flow', 'USB_KEY', 'usbKey', k.id, 'usbLabel', k.label))
    returning id into v_tx;
  v_left := v_amt;
  for w in select network, available_balance from public.crypto_wallets where user_id = v_uid and asset = v_asset and available_balance > 0 order by available_balance desc, network loop
    exit when v_left <= 0;
    v_part := least(w.available_balance, v_left); v_left := v_left - v_part;
    update public.crypto_wallets set balance = balance - v_part, available_balance = available_balance - v_part
      where user_id = v_uid and asset = v_asset and network = w.network returning balance into v_bal;
    insert into public.usb_key_balances (key_id, asset, network, amount) values (k.id, v_asset, w.network, v_part)
      on conflict (key_id, asset, network) do update set amount = public.usb_key_balances.amount + excluded.amount, updated_at = now();
    insert into public.ledger_entries (transaction_id, user_id, asset, delta, balance_after) values (v_tx, v_uid, v_asset, -v_part, v_bal);
  end loop;
  if v_left <> 0 then raise exception 'insufficient_balance' using errcode = '23514'; end if;
  insert into public.tx_events (transaction_id, user_id, status, label) values (v_tx, v_uid, 'CONFIRMED', 'AUTO_CONFIRMED');
  v_result := jsonb_build_object('ok', true, 'transaction_id', v_tx, 'reference', v_ref, 'asset', v_asset, 'amount', trim_scale(v_amt), 'balances', public._usb_balances(k.id));
  insert into public.usb_key_ops (key_id, op, user_id, asset, amount, transaction_id, result) values (k.id, 'LOAD', v_uid, v_asset, v_amt, v_tx, v_result);
  update public.usb_keys set last_used_at = now() where id = k.id;
  insert into public.audit_log (actor_id, action, target_id, details) values (v_uid, 'TX_CONFIRMED', v_uid,
    jsonb_build_object('transaction', v_tx, 'reference', v_ref, 'kind', 'VAULT_IN', 'flow', 'USB_KEY', 'amount', v_amt, 'asset', v_asset, 'key', k.id, 'auto', true));
  update public.idempotency_keys set result = v_result where user_id = v_uid and key = p_idempotency_key;
  return v_result;
end $$;

-- appelée seulement par la fonction Edge `usb-key`, après vérification de la signature (service_role)
create or replace function public.usb_key_apply(p_user uuid, p_public_key text, p_op text, p_asset text, p_amount numeric, p_to text, p_nonce bigint, p_aal text, p_request text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_asset text := upper(btrim(coalesce(p_asset, ''))); v_amt numeric(38,10) := round(coalesce(p_amount, 0), 8);
  k public.usb_keys; o public.usb_key_ops; w record; v_left numeric; v_part numeric; v_have numeric; v_bal numeric;
  v_yor text; v_name text; v_to uuid; v_to_yor text; v_to_name text; v_tx uuid; v_ref text; v_at timestamptz; v_txt text; v_result jsonb; v_kind text;
begin
  if p_op not in ('info', 'spend', 'restore') then raise exception 'invalid_op' using errcode = '22023'; end if;
  select yor_id, coalesce(nullif(btrim(first_name || ' ' || last_name), ''), yor_id) into v_yor, v_name from public.profiles where id = p_user and status = 'ACTIVE';
  if v_yor is null then raise exception 'account_inactive' using errcode = '42501'; end if;
  if coalesce(p_aal, 'aal1') <> 'aal2' and exists (select 1 from auth.mfa_factors f where f.user_id = p_user and f.status = 'verified') then
    raise exception 'mfa_required' using errcode = '42501';
  end if;
  select * into k from public.usb_keys where public_key = lower(coalesce(p_public_key, '')) for update;
  if k.id is null then raise exception 'key_unknown' using errcode = 'P0002'; end if;
  if k.status <> 'ACTIVE' then raise exception 'key_disabled' using errcode = '22023'; end if;

  if p_op = 'info' then
    if k.proven_at is null then update public.usb_keys set proven_at = now() where id = k.id; end if;
    return jsonb_build_object('ok', true, 'id', k.id, 'label', k.label, 'created_at', k.created_at, 'last_nonce', k.last_nonce,
      'balances', public._usb_balances(k.id), 'ops', public._usb_history(k.id));
  end if;

  if not public._setting_bool('usb_keys_enabled', true) then raise exception 'usb_disabled' using errcode = '22023'; end if;
  select * into o from public.usb_key_ops where key_id = k.id and nonce = p_nonce;
  if o.id is not null then
    if o.user_id = p_user and o.request = p_request then return o.result; end if;
    raise exception 'nonce_used' using errcode = '22023';
  end if;
  if p_nonce is null or p_nonce <= k.last_nonce then raise exception 'nonce_old' using errcode = '22023'; end if;
  if public.transfers_paused_until() is not null then raise exception 'transfers_paused' using errcode = '22023'; end if;
  if v_amt <= 0 then raise exception 'invalid_amount' using errcode = '22023'; end if;

  if p_op = 'spend' then
    select id, yor_id, coalesce(nullif(btrim(first_name || ' ' || last_name), ''), yor_id) into v_to, v_to_yor, v_to_name
      from public.profiles where yor_id = upper(btrim(coalesce(p_to, ''))) and status = 'ACTIVE';
    if v_to is null then raise exception 'recipient_not_found' using errcode = 'P0002'; end if;
    if v_to = p_user then raise exception 'self_transfer' using errcode = '22023'; end if;   -- vers son propre compte : « restaurer »
    v_kind := 'CRYPTO_TRANSFER';
  else
    v_to := p_user; v_to_yor := v_yor; v_to_name := v_name; v_kind := 'VAULT_OUT';
  end if;

  perform 1 from public.usb_key_balances where key_id = k.id and asset = v_asset order by network for update;
  select coalesce(sum(amount), 0) into v_have from public.usb_key_balances where key_id = k.id and asset = v_asset;
  if v_have < v_amt then raise exception 'insufficient_balance' using errcode = '23514'; end if;
  insert into public.crypto_wallets (user_id, asset, network)
    select v_to, v_asset, b.network from public.usb_key_balances b where b.key_id = k.id and b.asset = v_asset and b.amount > 0
    on conflict (user_id, asset, network) do nothing;
  perform 1 from public.crypto_wallets where user_id = v_to and asset = v_asset order by network for update;

  v_at := clock_timestamp(); v_ref := public.new_tx_reference();
  insert into public.transactions (reference, kind, sender_id, receiver_id, sender_yor_id, receiver_yor_id, asset, network, amount, fee, total, status, confirmed_at, meta)
    values (v_ref, v_kind, p_user, v_to, v_yor, v_to_yor, v_asset, 'Amvora', v_amt, 0, v_amt, 'CONFIRMED', v_at,
            jsonb_build_object('confirm', 'AUTO', 'confirmedAt', v_at, 'flow', 'USB_KEY', 'usbKey', k.id, 'usbLabel', k.label))
    returning id into v_tx;
  v_left := v_amt;
  for w in select network, amount from public.usb_key_balances where key_id = k.id and asset = v_asset and amount > 0 order by amount desc, network loop
    exit when v_left <= 0;
    v_part := least(w.amount, v_left); v_left := v_left - v_part;
    update public.usb_key_balances set amount = amount - v_part, updated_at = now() where key_id = k.id and asset = v_asset and network = w.network;
    update public.crypto_wallets set balance = balance + v_part, available_balance = available_balance + v_part
      where user_id = v_to and asset = v_asset and network = w.network returning balance into v_bal;
    insert into public.ledger_entries (transaction_id, user_id, asset, delta, balance_after) values (v_tx, v_to, v_asset, v_part, v_bal);
  end loop;
  if v_left <> 0 then raise exception 'insufficient_balance' using errcode = '23514'; end if;

  v_txt := trim(trailing '.' from trim(trailing '0' from v_amt::text));
  insert into public.tx_events (transaction_id, user_id, status, label) values (v_tx, v_to, 'CONFIRMED', 'AUTO_CONFIRMED');
  if p_op = 'spend' then
    insert into public.tx_events (transaction_id, user_id, status, label) values (v_tx, p_user, 'CONFIRMED', 'AUTO_CONFIRMED');
    insert into public.notifications (user_id, type, title, message, transaction_id, data) values
      (v_to, 'CRYPTO_RECEIVED', 'Money received', 'You received ' || v_txt || ' ' || v_asset || ' from ' || v_name, v_tx,
         jsonb_build_object('amount', v_amt, 'currency', v_asset, 'asset', v_asset, 'from', v_name, 'reference', v_ref, 'confirmedAt', v_at)),
      (p_user, 'CRYPTO_SENT', 'Transfer sent', v_txt || ' ' || v_asset || ' sent to ' || v_to_name, v_tx,
         jsonb_build_object('amount', v_amt, 'currency', v_asset, 'asset', v_asset, 'to', v_to_name, 'reference', v_ref, 'confirmedAt', v_at));
    begin
      perform public._queue_user_email(v_to, v_tx, 'FUNDS_RECEIVED', v_tx::text,
        jsonb_build_object('reference', v_ref, 'amount', v_amt, 'asset', v_asset, 'network', 'Amvora', 'confirmed_at', v_at));
      perform public._queue_user_email(p_user, v_tx, 'TRANSFER_CONFIRMED', v_tx::text,
        jsonb_build_object('reference', v_ref, 'amount', v_amt, 'asset', v_asset, 'network', 'Amvora', 'confirmed_at', v_at));
      perform public.dispatch_email_worker(null);
    exception when others then
      raise warning 'usb_key_apply e-mail: %', sqlerrm;
    end;
  end if;
  -- le créateur de la clé est averti quand quelqu'un d'autre s'en sert (clé perdue ou prêtée)
  if k.created_by <> p_user then
    insert into public.notifications (user_id, type, title, message, transaction_id, data) values
      (k.created_by, 'USB_KEY', 'USB key used', v_txt || ' ' || v_asset || ' left your USB key "' || k.label || '"', v_tx,
         jsonb_build_object('op', upper(p_op), 'amount', v_amt, 'asset', v_asset, 'label', k.label, 'reference', v_ref, 'confirmedAt', v_at));
  end if;

  v_result := jsonb_build_object('ok', true, 'transaction_id', v_tx, 'reference', v_ref, 'op', p_op, 'asset', v_asset, 'amount', trim_scale(v_amt),
    'to', case when p_op = 'spend' then v_to_yor end, 'balances', public._usb_balances(k.id), 'confirmed_at', v_at);
  insert into public.usb_key_ops (key_id, op, user_id, asset, amount, nonce, transaction_id, request, result)
    values (k.id, upper(p_op), p_user, v_asset, v_amt, p_nonce, v_tx, p_request, v_result);
  update public.usb_keys set last_nonce = p_nonce, last_used_at = now() where id = k.id;
  insert into public.audit_log (actor_id, action, target_id, details) values (p_user, 'TX_CONFIRMED', v_to,
    jsonb_build_object('transaction', v_tx, 'reference', v_ref, 'kind', v_kind, 'flow', 'USB_KEY', 'amount', v_amt, 'asset', v_asset, 'key', k.id, 'auto', true));
  return v_result;
end $$;

revoke all on function public._usb_balances(uuid), public._usb_history(uuid) from public, anon, authenticated;
revoke all on function public.usb_key_list(), public.usb_key_create(text, text, uuid), public.usb_key_load(uuid, text, numeric, text, uuid) from public, anon;
grant execute on function public.usb_key_list(), public.usb_key_create(text, text, uuid), public.usb_key_load(uuid, text, numeric, text, uuid) to authenticated;
revoke all on function public.usb_key_apply(uuid, text, text, text, numeric, text, bigint, text, text) from public, anon, authenticated;
grant execute on function public.usb_key_apply(uuid, text, text, text, numeric, text, bigint, text, text) to service_role;

-- les mouvements de la clé ne sont pas des « Boost » : l'application les nomme d'après meta.flow = 'USB_KEY'
create or replace function public.my_transactions(p_limit integer default 200)
returns table(id uuid, reference text, kind text, direction text, asset text, network text, amount numeric, fee numeric, total numeric, status text, note text, meta jsonb, counterparty_yor_id text, counterparty_name text, created_at timestamptz)
language sql stable security definer set search_path to '' as $$
  select t.id, t.reference, t.kind,
         case when t.kind in ('ADMIN_DEPOSIT', 'SIGNUP_BONUS', 'CREDIT_GRANT', 'EARN_YIELD', 'VAULT_OUT', 'INVEST_PAYOUT') then 'IN'
              when t.kind in ('VAULT_IN', 'CREDIT_REPAY', 'BANK_WITHDRAWAL') then 'OUT'
              when t.sender_id = (select auth.uid()) then 'OUT' else 'IN' end,
         t.asset, t.network, t.amount, t.fee, t.total, t.status, t.note, t.meta,
         case when t.kind in ('FIAT_TRANSFER','CRYPTO_TRANSFER') then
                (case when t.sender_id = (select auth.uid()) then t.receiver_yor_id else t.sender_yor_id end) end,
         case when t.kind in ('ADMIN_DEPOSIT', 'SIGNUP_BONUS', 'CREDIT_GRANT', 'EARN_YIELD', 'CREDIT_REPAY', 'INVEST_PAYOUT', 'BANK_WITHDRAWAL') then 'Live X Digitale'
              when t.kind in ('VAULT_IN', 'VAULT_OUT') and t.meta ->> 'flow' = 'USB_KEY' then null
              when t.kind in ('VAULT_IN', 'VAULT_OUT') then 'Boost'
              when t.kind in ('FIAT_TRANSFER','CRYPTO_TRANSFER') then coalesce(nullif(btrim(cp.first_name || ' ' || cp.last_name), ''), cp.yor_id) end,
         t.created_at
  from public.transactions t
  left join public.profiles cp
    on cp.id = case when t.sender_id = (select auth.uid()) then t.receiver_id else t.sender_id end
  where (t.sender_id = (select auth.uid()) or t.receiver_id = (select auth.uid()))
  order by t.created_at desc
  limit least(greatest(coalesce(p_limit, 200), 1), 500);
$$;

create or replace function public.my_transaction_detail(p_id uuid default null, p_reference text default null)
returns table(id uuid, reference text, kind text, direction text, asset text, network text, amount numeric, fee numeric, total numeric, status text, note text, meta jsonb, counterparty_yor_id text, counterparty_name text, created_at timestamptz, confirmed_at timestamptz)
language sql stable security definer set search_path to '' as $$
  select t.id, t.reference, t.kind,
         case when t.kind in ('ADMIN_DEPOSIT', 'SIGNUP_BONUS', 'CREDIT_GRANT', 'EARN_YIELD', 'VAULT_OUT', 'INVEST_PAYOUT') then 'IN'
              when t.kind in ('VAULT_IN', 'CREDIT_REPAY', 'BANK_WITHDRAWAL') then 'OUT'
              when t.sender_id = (select auth.uid()) then 'OUT' else 'IN' end,
         t.asset, t.network, t.amount, t.fee, t.total, t.status, t.note, t.meta,
         case when t.kind in ('FIAT_TRANSFER','CRYPTO_TRANSFER') then
                (case when t.sender_id = (select auth.uid()) then t.receiver_yor_id else t.sender_yor_id end) end,
         case when t.kind in ('ADMIN_DEPOSIT', 'SIGNUP_BONUS', 'CREDIT_GRANT', 'EARN_YIELD', 'CREDIT_REPAY', 'INVEST_PAYOUT', 'BANK_WITHDRAWAL') then 'Live X Digitale'
              when t.kind in ('VAULT_IN', 'VAULT_OUT') and t.meta ->> 'flow' = 'USB_KEY' then null
              when t.kind in ('VAULT_IN', 'VAULT_OUT') then 'Boost'
              when t.kind in ('FIAT_TRANSFER','CRYPTO_TRANSFER') then coalesce(nullif(btrim(cp.first_name || ' ' || cp.last_name), ''), cp.yor_id) end,
         t.created_at, t.confirmed_at
  from public.transactions t
  left join public.profiles cp
    on cp.id = case when t.sender_id = (select auth.uid()) then t.receiver_id else t.sender_id end
  where (t.sender_id = (select auth.uid()) or t.receiver_id = (select auth.uid()))
    and ((p_id is not null and t.id = p_id)
      or (p_id is null and p_reference is not null and btrim(p_reference) <> ''
          and upper(t.reference) in (upper(btrim(p_reference)), upper(regexp_replace(btrim(p_reference), '^FRD-', 'YOR-')))))
  order by t.created_at desc
  limit 1;
$$;
