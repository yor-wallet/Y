-- ============================================================
-- Tartaros 20.1.1.86 — un explorateur complet : dollars, « De → À », comptes, statistiques, preuve recalculable
-- Demandes du propriétaire du 28/12/2026 : « enlève le Real Money dans Tartaros… uniquement en dollars » ; BscScan pour modèle : « il y a des
-- liens, tu appuies dessus, ça te montre les montants » ; « les graphiques, tu pousses ça au maximum ».
-- Confidentialité : aucun nom, nulle part. Un visiteur ne voit ni compte ni référence, jamais ; ni montant, sauf si le propriétaire ouvre lui-même les
-- montants (explorer_public_amounts, FERMÉ par défaut, comme le fil). Un membre ne voit que ses opérations et son compte.
-- Dollars : cours fixes de fx_rates (1 rial = 2,6008 $), dollars numériques = 1, sinon la contre-valeur enregistrée avec l'opération. Rien n'est converti
-- en base : c'est un affichage. Franc CFA (archivé) : une ancienne opération garde sa valeur au cours fixe ; le solde archivé n'entre pas dans les avoirs, comme dans l'application.
-- Aucune donnée modifiée. Fonctions remplacées : copie dans function_backups (tag « 20.1.1.86-before »). Retour arrière : 20261228_explorer_scan_rollback.sql.
-- ============================================================
insert into public.function_backups (tag, name, definition)
  select '20.1.1.86-before', p.proname, pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('_explorer_type', 'explorer_status', 'explorer_feed', 'explorer_find', 'explorer_tx', 'explorer_blocks', 'explorer_block', 'explorer_public_set')
    and not exists (select 1 from public.function_backups b where b.tag = '20.1.1.86-before' and b.name = p.proname);

insert into public.app_settings (key, value) values ('explorer_public_amounts', 'false'::jsonb) on conflict (key) do nothing;
create index if not exists transactions_created_idx on public.transactions (created_at desc, id desc);

/* ---------- valeur en dollars ---------- */
create or replace function public._explorer_num(p text) returns numeric language sql immutable set search_path to '' as $$
  select case when p ~ '^-?[0-9]+(\.[0-9]+)?([eE][-+]?[0-9]{1,3})?$' then p::numeric end $$;

create or replace function public._explorer_rate(p_asset text) returns numeric language sql stable security definer set search_path to '' as $$
  select case when upper(p_asset) in ('USD', 'USDT', 'USDC') then 1::numeric
    else (select u.per_omr / f.per_omr from public.fx_rates f cross join public.fx_rates u where f.currency = upper(p_asset) and u.currency = 'USD' and f.per_omr > 0) end $$;

create or replace function public._explorer_usd(t public.transactions) returns numeric language plpgsql stable security definer set search_path to '' as $$
declare r numeric := public._explorer_rate(t.asset); v numeric;
begin
  if r is not null then return round(t.amount * r, 2); end if;
  if t.kind in ('CRYPTO_BUY', 'CRYPTO_SELL') then
    v := public._explorer_num(coalesce(t.meta ->> 'fiatAmount', t.meta ->> 'fiatReceived')); r := public._explorer_rate(t.meta ->> 'fiatCurrency');
  elsif t.kind = 'CRYPTO_SWAP' then
    v := public._explorer_num(coalesce(t.meta ->> 'toAmount', t.meta ->> 'destinationAmount')); r := public._explorer_rate(coalesce(t.meta ->> 'to', t.meta ->> 'toAsset'));
  end if;
  return round(v * r, 2);
end $$;

-- ce que l'écran reçoit : des dollars. Une crypto sans contre-valeur enregistrée part avec sa quantité : le site la chiffre au cours public de la minute.
create or replace function public._explorer_value(t public.transactions) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare c constant text[] := array['BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'LTC']; v numeric := public._explorer_usd(t); fc text := coalesce(nullif(t.meta ->> 'feeCurrency', ''), t.asset); r numeric; o jsonb := '{}'::jsonb;
begin
  if v is not null then o := jsonb_build_object('usd', v);
  elsif t.asset = any (c) then o := jsonb_build_object('asset', t.asset, 'amount', t.amount); end if;
  if coalesce(t.fee, 0) > 0 then
    r := coalesce(public._explorer_rate(fc), case when fc = t.asset and t.amount > 0 then v / t.amount end);
    if r is not null then o := o || jsonb_build_object('fee', round(t.fee * r, 2));
    elsif fc = any (c) then o := o || jsonb_build_object('fee_asset', fc, 'fee_amount', t.fee); end if;
  end if;
  return o;
end $$;

/* ---------- qui, sans nom : le code du compte, ou « le réseau », « hors réseau », « clé USB » ---------- */
create or replace function public._explorer_sides(t public.transactions) returns jsonb language sql immutable set search_path to '' as $$
  select case
    when t.kind in ('ADMIN_DEPOSIT', 'SIGNUP_BONUS', 'CREDIT_GRANT', 'EARN_YIELD', 'INVEST_PAYOUT') then jsonb_build_object('from', p.net, 'to', coalesce(p.r, p.s, p.net))
    when t.kind = 'VAULT_OUT' then jsonb_build_object('from', p.vault, 'to', coalesce(p.r, p.s, p.net))
    when t.kind = 'VAULT_IN' then jsonb_build_object('from', coalesce(p.s, p.r, p.net), 'to', p.vault)
    when t.kind in ('CREDIT_TOPUP', 'FIAT_EXTERNAL', 'CRYPTO_SEND', 'BANK_WITHDRAWAL', 'CRYPTO_TO_BANK') then jsonb_build_object('from', coalesce(p.s, p.r, p.net), 'to', p.ext)
    when t.kind in ('CRYPTO_BUY', 'CRYPTO_SELL', 'CRYPTO_SWAP', 'CREDIT_REPAY') then jsonb_build_object('from', coalesce(p.s, p.r, p.net), 'to', p.net)
    else jsonb_build_object('from', coalesce(p.s, p.net), 'to', coalesce(p.r, p.ext)) end
  from (select case when t.sender_yor_id is not null then jsonb_build_object('code', t.sender_yor_id) end as s,
      case when t.receiver_yor_id is not null then jsonb_build_object('code', t.receiver_yor_id) end as r,
      jsonb_build_object('who', 'network') as net, jsonb_build_object('who', 'outside') as ext,
      jsonb_build_object('who', case when t.meta ->> 'flow' = 'USB_KEY' then 'key' else 'network' end) as vault) p $$;

create or replace function public._explorer_has(p_sides jsonb, p_code text) returns boolean language sql immutable set search_path to '' as $$
  select coalesce(p_code in (p_sides #>> '{from,code}', p_sides #>> '{to,code}'), false) $$;

create or replace function public._explorer_dir(p_sides jsonb, p_code text) returns text language sql immutable set search_path to '' as $$
  select case when p_code is null or p_sides #>> '{from,code}' = p_sides #>> '{to,code}' then null
    when p_sides #>> '{to,code}' = p_code then 'in' when p_sides #>> '{from,code}' = p_code then 'out' end $$;

create or replace function public._explorer_ms(p timestamptz) returns bigint language sql immutable set search_path to '' as $$
  select floor(extract(epoch from p) * 1000)::bigint $$;

create or replace function public._explorer_type(t public.transactions) returns text language sql immutable set search_path to '' as $$
  select case
    when t.kind in ('VAULT_IN', 'VAULT_OUT') or t.meta ->> 'flow' = 'USB_KEY' then 'vault'
    when t.kind = 'ADMIN_DEPOSIT' then 'deposit'
    when t.kind = 'CREDIT_TOPUP' then 'topup'
    when t.kind = 'CRYPTO_SWAP' then 'swap'
    when t.kind = 'CRYPTO_BUY' then 'buy'
    when t.kind = 'CRYPTO_SELL' then 'sell'
    when t.kind = 'CRYPTO_TRANSFER' then 'send'
    when t.kind in ('CRYPTO_SEND', 'BANK_WITHDRAWAL', 'CRYPTO_TO_BANK') then 'withdraw'
    when t.kind = 'SIGNUP_BONUS' then 'bonus'
    when t.meta ->> 'flow' = 'SERVICE' then 'service'
    when t.meta ->> 'flow' = 'ADMIN_BILL' or t.meta ->> 'billReference' is not null then 'bill'
    when t.kind in ('FIAT_EXTERNAL', 'FIAT_TRANSFER') then 'transfer'
    else 'other' end $$;

/* ---------- état du site ---------- */
create or replace function public.explorer_status() returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_u uuid := public._explorer_uid(); v_role text := public._explorer_role(); v_public boolean := public._setting_bool('explorer_public_feed', false); v jsonb;
begin
  v := jsonb_build_object('role', v_role, 'public_feed', v_public, 'public_amounts', public._setting_bool('explorer_public_amounts', false),
    'needs_code', (select auth.uid()) is not null and not public.mfa_ok(), 'now', public._explorer_ms(clock_timestamp()));
  if v_role <> 'visitor' or v_public then
    perform public._amvora_seal();
    v := v || jsonb_build_object('last', (select jsonb_build_object('height', b.height, 'hash', b.hash, 'at', public._explorer_ms(b.sealed_at)) from public.amvora_blocks b order by b.height desc limit 1));
  end if;
  if v_u is not null then
    v := v || jsonb_build_object('code', (select yor_id from public.profiles where id = v_u),
      'pending', (select count(*) from public.transactions t where public._explorer_state(t.status) = 'PENDING' and coalesce(t.meta ->> 'demo', '') <> 'true'
        and (v_role = 'owner' or t.sender_id = v_u or t.receiver_id = v_u)));
  end if;
  if v_role = 'owner' then
    v := v || jsonb_build_object('blocks', (select count(*) from public.amvora_blocks), 'entries', (select count(*) from public.amvora_entries),
      'operations', (select count(*) from public.transactions t where coalesce(t.meta ->> 'demo', '') <> 'true'));
  end if;
  return v;
end $$;

/* ---------- le fil, avec ses filtres ---------- */
drop function if exists public.explorer_feed(timestamptz, uuid, int, text);
create or replace function public.explorer_feed(p_before timestamptz default null, p_before_id uuid default null, p_limit int default 20, p_state text default null,
  p_type text default null, p_from timestamptz default null, p_to timestamptz default null, p_code text default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_u uuid := public._explorer_uid(); v_role text := public._explorer_role(); l int := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_code text := nullif(upper(btrim(coalesce(p_code, ''))), ''); v_me text; v_money boolean; v_items jsonb; v_next jsonb; v_total bigint;
begin
  if v_role = 'visitor' and not public._setting_bool('explorer_public_feed', false) then raise exception 'sign_in' using errcode = '42501'; end if;
  if p_before is null then perform public._amvora_seal(); end if;
  if v_role = 'visitor' then
    -- fil public : les seules opérations inscrites au registre ; jamais de compte ni de référence ; le montant seulement si le propriétaire l'a ouvert
    v_money := public._setting_bool('explorer_public_amounts', false);
    return jsonb_build_object('next', null, 'items', coalesce((
      select jsonb_agg(jsonb_build_object('key', q.digest, 'type', public._explorer_type(t), 'state', public._explorer_state(q.status), 'block', q.block, 'digest', q.digest, 'at', public._explorer_ms(q.sealed_at))
          || case when v_money then public._explorer_value(t) else '{}'::jsonb end order by q.block desc, q.idx desc)
      from (select e.transaction_id, e.status, e.block, e.idx, e.digest, b.sealed_at from public.amvora_entries e join public.amvora_blocks b on b.height = e.block
            where not exists (select 1 from public.amvora_entries n where n.transaction_id = e.transaction_id and (n.block, n.idx) > (e.block, e.idx))
            order by e.block desc, e.idx desc limit l) q
      join public.transactions t on t.id = q.transaction_id), '[]'::jsonb));
  end if;
  v_me := coalesce(v_code, case when v_role = 'member' then (select yor_id from public.profiles where id = v_u) end);
  if p_before is null then
    select count(*) into v_total from public.transactions x
      where coalesce(x.meta ->> 'demo', '') <> 'true' and (v_role = 'owner' or x.sender_id = v_u or x.receiver_id = v_u)
        and (p_state is null or public._explorer_state(x.status) = p_state) and (p_type is null or public._explorer_type(x) = p_type)
        and (p_from is null or x.created_at >= p_from) and (p_to is null or x.created_at < p_to)
        and (v_code is null or public._explorer_has(public._explorer_sides(x), v_code));
  end if;
  with q as (
    select x as tx, x.id, x.created_at
    from public.transactions x
    where coalesce(x.meta ->> 'demo', '') <> 'true' and (v_role = 'owner' or x.sender_id = v_u or x.receiver_id = v_u)
      and (p_state is null or public._explorer_state(x.status) = p_state) and (p_type is null or public._explorer_type(x) = p_type)
      and (p_from is null or x.created_at >= p_from) and (p_to is null or x.created_at < p_to)
      and (v_code is null or public._explorer_has(public._explorer_sides(x), v_code))
      and (p_before is null or (x.created_at, x.id) < (p_before, coalesce(p_before_id, '00000000-0000-0000-0000-000000000000'::uuid)))
    order by x.created_at desc, x.id desc limit l + 1),
  page as (select q.*, e.block, e.digest, public._explorer_sides(q.tx) as sides from (select * from q order by created_at desc, id desc limit l) q
    left join lateral (select en.block, en.digest from public.amvora_entries en where en.transaction_id = q.id and en.status = (q.tx).status order by en.block desc, en.idx desc limit 1) e on true)
  select coalesce((select jsonb_agg(jsonb_build_object('key', coalesce(p.digest, (p.tx).reference), 'type', public._explorer_type(p.tx), 'state', public._explorer_state((p.tx).status),
        'at', public._explorer_ms(p.created_at), 'block', p.block, 'digest', p.digest, 'reference', (p.tx).reference, 'dir', public._explorer_dir(p.sides, v_me)) || p.sides || public._explorer_value(p.tx)
      order by p.created_at desc, p.id desc) from page p), '[]'::jsonb),
    case when (select count(*) from q) > l then (select jsonb_build_object('at', p.created_at, 'id', p.id) from page p order by p.created_at, p.id limit 1) end
  into v_items, v_next;
  return jsonb_build_object('items', v_items, 'next', v_next, 'total', v_total);
end $$;

/* ---------- recherche : aussi un code de compte ---------- */
create or replace function public.explorer_find(p_q text) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v_u uuid := public._explorer_uid(); v_role text := public._explorer_role(); q text := btrim(coalesce(p_q, '')); d text; v_h bigint; v_ref text;
begin
  if length(q) > 200 then return jsonb_build_object('type', 'none'); end if;
  d := lower(regexp_replace(q, '\s', '', 'g'));
  if d ~ '^[0-9a-f]{64}$' then
    if exists (select 1 from public.amvora_entries where digest = d) then return jsonb_build_object('type', 'tx', 'key', d); end if;
    select height into v_h from public.amvora_blocks where hash = d;
    if v_h is not null then return jsonb_build_object('type', 'block_hash', 'key', d); end if;
  elsif d ~ '^[0-9]{1,9}$' then
    if (v_role <> 'visitor' or public._setting_bool('explorer_public_feed', false)) and exists (select 1 from public.amvora_blocks where height = d::bigint)
    then return jsonb_build_object('type', 'block', 'key', d::bigint); end if;
  elsif v_u is not null then
    select t.reference into v_ref from public.transactions t
      where t.reference = upper(d) and (v_role = 'owner' or t.sender_id = v_u or t.receiver_id = v_u) and coalesce(t.meta ->> 'demo', '') <> 'true' limit 1;
    if v_ref is not null then return jsonb_build_object('type', 'tx', 'key', v_ref); end if;
    select p.yor_id into v_ref from public.profiles p where p.yor_id = upper(d) and (v_role = 'owner' or p.id = v_u);
    if v_ref is not null then return jsonb_build_object('type', 'account', 'key', v_ref); end if;
  end if;
  return jsonb_build_object('type', 'none');
end $$;

/* ---------- la preuve d'une opération ---------- */
create or replace function public.explorer_tx(p_key text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_u uuid := public._explorer_uid(); v_role text := public._explorer_role(); k text := btrim(coalesce(p_key, '')); t public.transactions; e public.amvora_entries; b public.amvora_blocks;
  v_party boolean; v jsonb; h jsonb;
begin
  if lower(k) ~ '^[0-9a-f]{64}$' then
    select x.* into t from public.amvora_entries n join public.transactions x on x.id = n.transaction_id where n.digest = lower(k) order by n.block desc limit 1;
  elsif v_u is not null and length(k) <= 40 then
    select x.* into t from public.transactions x where x.reference = upper(k) and (v_role = 'owner' or x.sender_id = v_u or x.receiver_id = v_u)
      and coalesce(x.meta ->> 'demo', '') <> 'true' limit 1;
  end if;
  if t.id is null then return jsonb_build_object('found', false); end if;
  if t.status in ('CONFIRMED', 'COMPLETED', 'REFUNDED') and not exists (select 1 from public.amvora_entries n where n.transaction_id = t.id and n.status = t.status)
  then perform public._amvora_seal(); end if;
  v_party := v_u is not null and (coalesce(t.sender_id = v_u, false) or coalesce(t.receiver_id = v_u, false));
  select coalesce(jsonb_agg(public._explorer_block_head(c) || jsonb_build_object('state', public._explorer_state(n.status), 'digest', n.digest,
      'intact', n.digest = public._amvora_digest(t, n.status)) order by n.block, n.idx), '[]'::jsonb)
    into h from public.amvora_entries n join public.amvora_blocks c on c.height = n.block where n.transaction_id = t.id;
  v := jsonb_build_object('found', true, 'role', v_role, 'mine', v_party, 'type', public._explorer_type(t), 'state', public._explorer_state(t.status),
    'at', public._explorer_ms(t.created_at), 'sealed', exists (select 1 from public.amvora_entries n where n.transaction_id = t.id and n.status = t.status), 'history', h);
  if v_party or v_role = 'owner' then
    v := v || jsonb_build_object('private', jsonb_build_object('reference', t.reference, 'dir', public._explorer_dir(public._explorer_sides(t), (select yor_id from public.profiles where id = v_u))) || public._explorer_sides(t));
  end if;
  if v_party or v_role = 'owner' or public._setting_bool('explorer_public_amounts', false) then v := v || jsonb_build_object('value', public._explorer_value(t)); end if;
  select * into e from public.amvora_entries n where n.transaction_id = t.id order by n.block desc, n.idx desc limit 1;
  if e.block is not null then
    select * into b from public.amvora_blocks where height = e.block;
    -- combien de blocs reposent dessus (le nombre de blocs reste inconnu d'un visiteur quand le fil est fermé)
    if v_role <> 'visitor' or public._setting_bool('explorer_public_feed', false) then v := v || jsonb_build_object('depth', (select max(height) from public.amvora_blocks) - e.block); end if;
    -- de quoi tout recalculer dans le navigateur, sans croire le serveur : propriétaire seulement (la ligne et les empreintes voisines)
    if v_role = 'owner' then
      v := v || jsonb_build_object('check', jsonb_build_object('height', b.height, 'prev', b.prev_hash, 'hash', b.hash, 'root', b.root, 'n', b.n, 'epoch', extract(epoch from b.sealed_at)::text, 'idx', e.idx, 'digest', e.digest,
        'line', concat_ws('|', t.id, coalesce(t.reference, ''), t.kind, coalesce(t.sender_id::text, ''), coalesce(t.receiver_id::text, ''), coalesce(t.asset, ''), coalesce(t.network, ''),
          trim_scale(t.amount), trim_scale(coalesce(t.fee, 0)), trim_scale(coalesce(t.total, 0)), extract(epoch from t.created_at), e.status),
        'digests', (select jsonb_agg(n.digest order by n.idx) from public.amvora_entries n where n.block = b.height)));
    end if;
  end if;
  return v;
end $$;

/* ---------- blocs ---------- */
create or replace function public.explorer_blocks(p_before bigint default null, p_limit int default 12) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_u uuid := public._explorer_uid(); v_role text := public._explorer_role(); l int := least(greatest(coalesce(p_limit, 12), 1), 50); v_items jsonb; v_min bigint;
begin
  if v_role = 'visitor' and not public._setting_bool('explorer_public_feed', false) then raise exception 'sign_in' using errcode = '42501'; end if;
  if p_before is null then perform public._amvora_seal(); end if;
  select coalesce(jsonb_agg(public._explorer_block_head(b) || case v_role
      when 'owner' then jsonb_build_object('n', b.n, 'usd', (select coalesce(sum(public._explorer_usd(t)), 0) from public.amvora_entries e join public.transactions t on t.id = e.transaction_id where e.block = b.height))
      when 'member' then jsonb_build_object('mine', (select count(*) from public.amvora_entries e join public.transactions t on t.id = e.transaction_id where e.block = b.height and (t.sender_id = v_u or t.receiver_id = v_u)))
      else jsonb_build_object('n', b.n) end order by b.height desc), '[]'::jsonb), min(b.height)
    into v_items, v_min from (select * from public.amvora_blocks where p_before is null or height < p_before order by height desc limit l) b;
  return jsonb_build_object('blocks', v_items, 'next', case when v_min > 0 then v_min end);
end $$;

create or replace function public.explorer_block(p_height bigint default null, p_hash text default null) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v_u uuid := public._explorer_uid(); v_role text := public._explorer_role(); v_open boolean := public._setting_bool('explorer_public_feed', false); v_money boolean := public._setting_bool('explorer_public_amounts', false);
  b public.amvora_blocks; v jsonb;
begin
  -- un visiteur, fil fermé, n'ouvre qu'un bloc dont il tient déjà l'empreinte
  if v_role = 'visitor' and not v_open and p_hash is null then raise exception 'sign_in' using errcode = '42501'; end if;
  if p_hash is not null then select * into b from public.amvora_blocks where hash = lower(btrim(p_hash));
  else select * into b from public.amvora_blocks where height = p_height; end if;
  if b.height is null then return jsonb_build_object('found', false); end if;
  v := jsonb_build_object('found', true, 'role', v_role) || public._explorer_block_head(b);
  if v_role = 'visitor' and not v_open then return v || jsonb_build_object('items', null); end if;
  v := v || jsonb_build_object('depth', (select max(height) from public.amvora_blocks) - b.height);
  if v_role = 'owner' then v := v || jsonb_build_object('n', b.n, 'root', b.root, 'epoch', extract(epoch from b.sealed_at)::text); elsif v_role = 'visitor' then v := v || jsonb_build_object('n', b.n); end if;
  return v || jsonb_build_object('items', coalesce((
    select jsonb_agg(jsonb_build_object('key', e.digest, 'type', public._explorer_type(t), 'state', public._explorer_state(e.status), 'digest', e.digest, 'at', public._explorer_ms(t.created_at),
          'block', b.height, 'idx', e.idx, 'intact', e.digest = public._amvora_digest(t, e.status))
        || case when v_role = 'owner' or t.sender_id = v_u or t.receiver_id = v_u then jsonb_build_object('reference', t.reference,
              'dir', case when v_role = 'member' then public._explorer_dir(public._explorer_sides(t), (select yor_id from public.profiles where id = v_u)) end) || public._explorer_sides(t) || public._explorer_value(t)
           when v_money then public._explorer_value(t) else '{}'::jsonb end
      order by e.idx)
    from public.amvora_entries e join public.transactions t on t.id = e.transaction_id
    where e.block = b.height and (v_role <> 'member' or t.sender_id = v_u or t.receiver_id = v_u)), '[]'::jsonb));
end $$;

/* ---------- comptes ---------- */
create or replace function public._explorer_holdings(p_user uuid) returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('asset', y.asset) || case when y.r is not null then jsonb_build_object('usd', round(y.bal * y.r, 2))
      when y.asset in ('BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'LTC') then jsonb_build_object('amount', y.bal) else '{}'::jsonb end order by y.asset), '[]'::jsonb)
  from (select x.asset, sum(x.bal) as bal, case when x.asset <> 'XOF' then public._explorer_rate(x.asset) end as r from (
      select upper(a.currency) as asset, a.balance as bal from public.accounts a where a.user_id = p_user
      union all select upper(w.asset), w.balance from public.crypto_wallets w where w.user_id = p_user) x group by x.asset having sum(x.bal) <> 0) y $$;

create or replace function public.explorer_account(p_code text) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v_u uuid := public._explorer_uid(); v_role text := public._explorer_role(); p public.profiles;
begin
  if v_role = 'visitor' then raise exception 'sign_in' using errcode = '42501'; end if;
  select * into p from public.profiles where yor_id = upper(btrim(coalesce(p_code, '')));
  if p.id is null or not (v_role = 'owner' or p.id = v_u) then return jsonb_build_object('found', false); end if;
  return jsonb_build_object('found', true, 'code', p.yor_id, 'mine', p.id = v_u, 'since', public._explorer_ms(p.created_at), 'holdings', public._explorer_holdings(p.id))
    || (select jsonb_build_object('n', count(*), 'first', public._explorer_ms(min(q.created_at)), 'last', public._explorer_ms(max(q.created_at)),
          'in_n', count(*) filter (where q.dir = 'in'), 'in_usd', coalesce(sum(q.usd) filter (where q.dir = 'in' and q.ok), 0),
          'out_n', count(*) filter (where q.dir = 'out'), 'out_usd', coalesce(sum(q.usd) filter (where q.dir = 'out' and q.ok), 0))
        from (select t.created_at, public._explorer_dir(public._explorer_sides(t), p.yor_id) as dir, public._explorer_usd(t) as usd, public._explorer_state(t.status) = 'CONFIRMED' as ok
              from public.transactions t where coalesce(t.meta ->> 'demo', '') <> 'true' and (t.sender_id = p.id or t.receiver_id = p.id) and public._explorer_has(public._explorer_sides(t), p.yor_id)) q);
end $$;

create or replace function public.explorer_accounts() returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if public._explorer_role() <> 'owner' then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object('accounts', coalesce((
    with s as materialized (select t.created_at, public._explorer_sides(t) as x from public.transactions t where coalesce(t.meta ->> 'demo', '') <> 'true'),
      c as (select z.code, count(*) as n, max(z.created_at) as last from (
          select s.x #>> '{from,code}' as code, s.created_at from s
          union all select s.x #>> '{to,code}', s.created_at from s where s.x #>> '{to,code}' is distinct from s.x #>> '{from,code}') z where z.code is not null group by z.code)
    select jsonb_agg(jsonb_build_object('code', p.yor_id, 'since', public._explorer_ms(p.created_at), 'n', coalesce(c.n, 0), 'last', public._explorer_ms(c.last), 'holdings', public._explorer_holdings(p.id)) order by p.yor_id)
    from public.profiles p left join c on c.code = p.yor_id where p.yor_id is not null), '[]'::jsonb));
end $$;

/* ---------- statistiques : jours, types, heures, montants, flux ----------
   Volume = opérations confirmées, sans les dépôts ni le bonus (un seul dépôt de plusieurs millions écraserait tout le reste) : le site l'écrit. */
create or replace function public.explorer_stats(p_days int default 30, p_tz text default 'UTC', p_code text default null) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v_u uuid := public._explorer_uid(); v_role text := public._explorer_role(); v_money boolean; v_tz text := 'UTC'; v_days int := case when p_days between 1 and 366 then p_days end;
  v_code text := nullif(upper(btrim(coalesce(p_code, ''))), ''); v_today date; v jsonb;
begin
  if v_role = 'visitor' and not public._setting_bool('explorer_public_feed', false) then raise exception 'sign_in' using errcode = '42501'; end if;
  if v_role = 'visitor' then v_code := null; end if;
  v_money := v_role <> 'visitor' or public._setting_bool('explorer_public_amounts', false);
  begin perform clock_timestamp() at time zone p_tz; v_tz := coalesce(p_tz, 'UTC'); exception when others then v_tz := 'UTC'; end;
  v_today := (clock_timestamp() at time zone v_tz)::date;
  with a as materialized (
      select x.id, x.reference, (x.created_at at time zone v_tz) as at, public._explorer_type(x) as ty, public._explorer_state(x.status) as st, public._explorer_usd(x) as usd, public._explorer_sides(x) as sd
      from public.transactions x where coalesce(x.meta ->> 'demo', '') <> 'true' and (v_role <> 'member' or x.sender_id = v_u or x.receiver_id = v_u)),
    s as materialized (select a.*, a.at::date as d, a.st = 'CONFIRMED' and a.ty not in ('deposit', 'bonus') as vol from a where v_code is null or public._explorer_has(a.sd, v_code)),
    z as materialized (select coalesce(v_today - (v_days - 1), (select min(s.d) from s), v_today) as d0),
    w as materialized (select s.* from s cross join z where s.d >= z.d0),
    b as (select s.* from s cross join z where v_days is not null and s.d >= z.d0 - v_days and s.d < z.d0)
  select jsonb_build_object('from', (select z.d0 from z), 'to', v_today, 'money', v_money,
    'days', (select jsonb_agg(jsonb_build_array(coalesce(c.n, 0), case when v_money then coalesce(c.usd, 0) end) order by g.d)
      from (select generate_series(z.d0::timestamp, v_today::timestamp, interval '1 day')::date as d from z) g
      left join (select w.d, count(*) as n, sum(w.usd) filter (where w.vol) as usd from w group by w.d) c on c.d = g.d),
    'types', (select coalesce(jsonb_agg(jsonb_build_object('type', q.ty, 'n', q.n, 'usd', case when v_money then q.usd end) order by q.n desc, q.ty), '[]'::jsonb)
      from (select w.ty, count(*) as n, coalesce(sum(w.usd) filter (where w.st = 'CONFIRMED'), 0) as usd from w group by w.ty) q),
    'states', (select coalesce(jsonb_object_agg(q.st, q.n), '{}'::jsonb) from (select w.st, count(*) as n from w group by w.st) q),
    'hours', (select coalesce(jsonb_agg(jsonb_build_array(q.dow, q.h, q.n)), '[]'::jsonb) from (select extract(isodow from w.at)::int as dow, extract(hour from w.at)::int as h, count(*) as n from w group by 1, 2) q),
    'total', jsonb_build_object('n', (select count(*) from w), 'usd', case when v_money then (select coalesce(sum(w.usd) filter (where w.vol), 0) from w) end),
    'prev', case when v_days is not null then jsonb_build_object('n', (select count(*) from b), 'usd', case when v_money then (select coalesce(sum(b.usd) filter (where b.vol), 0) from b) end) end,
    'unpriced', case when v_money then (select count(*) from w where w.vol and w.usd is null) end,
    'sizes', case when v_money then (select jsonb_agg(coalesce(q.n, 0) order by g.i) from generate_series(0, 6) g(i)
      left join (select width_bucket(w.usd, array[10, 50, 100, 500, 1000, 10000]::numeric[]) as i, count(*) as n from w where w.vol and w.usd is not null group by 1) q on q.i = g.i) end,
    'max', case when v_money then (select jsonb_build_object('usd', q.usd, 'type', q.ty, 'at', q.d, 'key', coalesce((select e.digest from public.amvora_entries e where e.transaction_id = q.id order by e.block desc, e.idx desc limit 1), case when v_role <> 'visitor' then q.reference end))
      from (select w.* from w where w.vol and w.usd is not null order by w.usd desc, w.at desc limit 1) q) end,
    'flows', case when v_role <> 'visitor' then (select coalesce(jsonb_agg(jsonb_build_object('from', q.f, 'to', q.t, 'n', q.n, 'usd', q.usd) order by q.n desc, q.f, q.t), '[]'::jsonb)
      from (select coalesce(w.sd #>> '{from,code}', w.sd #>> '{from,who}') as f, coalesce(w.sd #>> '{to,code}', w.sd #>> '{to,who}') as t, count(*) as n, coalesce(sum(w.usd) filter (where w.vol), 0) as usd
            from w group by 1, 2 order by 3 desc limit 200) q) end)
  into v;
  return v;
end $$;

/* ---------- le propriétaire ouvre ou ferme le fil, et les montants, aux visiteurs ---------- */
drop function if exists public.explorer_public_set(boolean);
create or replace function public.explorer_public_set(p_on boolean default null, p_amounts boolean default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_u uuid := (select auth.uid());
begin
  if v_u is null or not (public._is_owner(v_u) and public.mfa_ok()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_on is not null then
    insert into public.app_settings (key, value, updated_at, updated_by) values ('explorer_public_feed', to_jsonb(p_on), now(), v_u)
      on conflict (key) do update set value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by;
    insert into public.audit_log (actor_id, action, target_id, details) values (v_u, 'EXPLORER_PUBLIC_FEED', null, jsonb_build_object('on', p_on));
  end if;
  if p_amounts is not null then
    insert into public.app_settings (key, value, updated_at, updated_by) values ('explorer_public_amounts', to_jsonb(p_amounts), now(), v_u)
      on conflict (key) do update set value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by;
    insert into public.audit_log (actor_id, action, target_id, details) values (v_u, 'EXPLORER_PUBLIC_AMOUNTS', null, jsonb_build_object('on', p_amounts));
  end if;
  return jsonb_build_object('public_feed', public._setting_bool('explorer_public_feed', false), 'public_amounts', public._setting_bool('explorer_public_amounts', false));
end $$;

revoke all on function public._explorer_num(text), public._explorer_rate(text), public._explorer_usd(public.transactions), public._explorer_value(public.transactions), public._explorer_sides(public.transactions),
  public._explorer_has(jsonb, text), public._explorer_dir(jsonb, text), public._explorer_ms(timestamptz), public._explorer_type(public.transactions), public._explorer_holdings(uuid),
  public.explorer_status(), public.explorer_feed(timestamptz, uuid, int, text, text, timestamptz, timestamptz, text), public.explorer_find(text), public.explorer_tx(text), public.explorer_blocks(bigint, int),
  public.explorer_block(bigint, text), public.explorer_account(text), public.explorer_accounts(), public.explorer_stats(int, text, text), public.explorer_public_set(boolean, boolean) from public, anon, authenticated;
grant execute on function public.explorer_status(), public.explorer_feed(timestamptz, uuid, int, text, text, timestamptz, timestamptz, text), public.explorer_find(text), public.explorer_tx(text),
  public.explorer_blocks(bigint, int), public.explorer_block(bigint, text), public.explorer_stats(int, text, text) to anon, authenticated;
grant execute on function public.explorer_account(text), public.explorer_accounts(), public.explorer_public_set(boolean, boolean) to authenticated;
