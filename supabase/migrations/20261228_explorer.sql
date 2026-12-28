-- ============================================================
-- Amvora 20.1.1.84 — explorateur du réseau (/explorer)
-- Demande du propriétaire du 28/12/2026 : « une seconde page web complète… uniquement pour afficher les transactions qui se passent et pouvoir
-- les vérifier ». Lecture du registre privé (amvora_blocks / amvora_entries).
-- Confidentialité : aucun nom nulle part ; un visiteur ne voit ni montant ni référence ; le fil des opérations est pour le propriétaire (un membre
-- voit les siennes) ; le propriétaire peut ouvrir aux visiteurs un fil sans noms ni montants (fermé par défaut).
-- Objets NOUVEAUX seulement : rien n'est remplacé ni supprimé. Retour arrière : 20261228_explorer_rollback.sql.
-- Appliquée en deux fois sur la base (« explorer », puis « explorer_mfa » pour la double vérification) : ce fichier est l'état final.
-- ============================================================
insert into public.app_settings (key, value) values ('explorer_public_feed', 'false'::jsonb) on conflict (key) do nothing;
create index if not exists amvora_entries_digest_idx on public.amvora_entries (digest);

-- la personne, seulement si sa double vérification (quand elle l'a activée) a été faite : sinon elle ne voit rien de plus qu'un visiteur
create or replace function public._explorer_uid() returns uuid language sql stable security definer set search_path to '' as $$
  select case when public.mfa_ok() then (select auth.uid()) end $$;

create or replace function public._explorer_role() returns text language sql stable security definer set search_path to '' as $$
  select case when public._explorer_uid() is null then 'visitor' when public._is_owner(public._explorer_uid()) then 'owner' else 'member' end $$;

create or replace function public._explorer_state(p text) returns text language sql immutable set search_path to '' as $$
  select case when p in ('CONFIRMED', 'COMPLETED', 'SUCCESS') then 'CONFIRMED' when p = 'REFUNDED' then 'REFUNDED'
    when p in ('REJECTED', 'FAILED', 'CANCELLED', 'CANCELED', 'DECLINED') then 'REJECTED' else 'PENDING' end $$;

create or replace function public._explorer_type(t public.transactions) returns text language sql immutable set search_path to '' as $$
  select case
    when t.kind in ('VAULT_IN', 'VAULT_OUT') or t.meta ->> 'flow' = 'USB_KEY' then 'vault'
    when t.kind = 'ADMIN_DEPOSIT' then 'deposit'
    when t.kind = 'CREDIT_TOPUP' then 'topup'
    when t.kind = 'CRYPTO_SWAP' then 'swap'
    when t.kind = 'CRYPTO_BUY' then 'buy'
    when t.kind = 'CRYPTO_SELL' then 'sell'
    when t.kind = 'CRYPTO_TRANSFER' then 'send'
    when t.kind = 'CRYPTO_SEND' then 'withdraw'
    when t.kind = 'SIGNUP_BONUS' then 'bonus'
    when t.meta ->> 'flow' = 'SERVICE' then 'service'
    when t.meta ->> 'flow' = 'ADMIN_BILL' or t.meta ->> 'billReference' is not null then 'bill'
    when t.kind in ('FIAT_EXTERNAL', 'FIAT_TRANSFER') then 'transfer'
    else 'other' end $$;

-- contrôle d'un bloc : empreinte recalculée, chaînage avec le précédent et le suivant
create or replace function public._explorer_block_head(b public.amvora_blocks) returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('height', b.height, 'hash', b.hash, 'prev', b.prev_hash, 'at', floor(extract(epoch from b.sealed_at) * 1000),
    'block_ok', b.hash = public._amvora_hash(b.height, b.prev_hash, b.root, b.n, b.sealed_at)
      and b.root = (select encode(sha256(convert_to(coalesce(string_agg(e.digest, '' order by e.idx), ''), 'UTF8')), 'hex') from public.amvora_entries e where e.block = b.height),
    'prev_ok', case when b.height = 0 then b.prev_hash = repeat('0', 64) else coalesce(b.prev_hash = (select p.hash from public.amvora_blocks p where p.height = b.height - 1), false) end,
    'next_ok', (select n.prev_hash = b.hash from public.amvora_blocks n where n.height = b.height + 1)) $$;

create or replace function public.explorer_status() returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_role text := public._explorer_role(); v_public boolean := public._setting_bool('explorer_public_feed', false); v jsonb;
begin
  v := jsonb_build_object('role', v_role, 'public_feed', v_public, 'needs_code', (select auth.uid()) is not null and not public.mfa_ok(),
    'now', floor(extract(epoch from clock_timestamp()) * 1000));
  if v_role <> 'visitor' or v_public then
    perform public._amvora_seal();
    v := v || jsonb_build_object('last', (select jsonb_build_object('height', b.height, 'hash', b.hash, 'at', floor(extract(epoch from b.sealed_at) * 1000))
      from public.amvora_blocks b order by b.height desc limit 1));
  end if;
  if v_role = 'owner' then
    v := v || jsonb_build_object('blocks', (select count(*) from public.amvora_blocks), 'entries', (select count(*) from public.amvora_entries),
      'pending', (select count(*) from public.transactions t where public._explorer_state(t.status) = 'PENDING' and coalesce(t.meta ->> 'demo', '') <> 'true'));
  end if;
  return v;
end $$;

-- le fil des opérations, la plus récente d'abord
create or replace function public.explorer_feed(p_before timestamptz default null, p_before_id uuid default null, p_limit int default 20, p_state text default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_u uuid := public._explorer_uid(); v_role text := public._explorer_role(); l int := least(greatest(coalesce(p_limit, 20), 1), 50); v_items jsonb; v_next jsonb;
begin
  if v_role = 'visitor' and not public._setting_bool('explorer_public_feed', false) then raise exception 'sign_in' using errcode = '42501'; end if;
  if p_before is null then perform public._amvora_seal(); end if;
  if v_role = 'visitor' then
    -- fil public : les seules opérations inscrites au registre, sans nom, montant ni référence
    return jsonb_build_object('next', null, 'items', coalesce((
      select jsonb_agg(jsonb_build_object('type', public._explorer_type(t), 'state', public._explorer_state(q.status), 'block', q.block, 'digest', q.digest,
          'at', floor(extract(epoch from q.sealed_at) * 1000)) order by q.block desc, q.idx desc)
      from (select e.transaction_id, e.status, e.block, e.idx, e.digest, b.sealed_at from public.amvora_entries e join public.amvora_blocks b on b.height = e.block
            where not exists (select 1 from public.amvora_entries n where n.transaction_id = e.transaction_id and (n.block, n.idx) > (e.block, e.idx))
            order by e.block desc, e.idx desc limit l) q
      join public.transactions t on t.id = q.transaction_id), '[]'::jsonb));
  end if;
  with q as (
    select t as tx, t.id, t.created_at, e.block, e.digest
    from public.transactions t
    left join lateral (select en.block, en.digest from public.amvora_entries en where en.transaction_id = t.id and en.status = t.status order by en.block desc, en.idx desc limit 1) e on true
    where coalesce(t.meta ->> 'demo', '') <> 'true' and (v_role = 'owner' or t.sender_id = v_u or t.receiver_id = v_u)
      and (p_state is null or public._explorer_state(t.status) = p_state)
      and (p_before is null or (t.created_at, t.id) < (p_before, coalesce(p_before_id, '00000000-0000-0000-0000-000000000000'::uuid)))
    order by t.created_at desc, t.id desc limit l + 1),
  page as (select * from q order by created_at desc, id desc limit l)
  select coalesce((select jsonb_agg(jsonb_build_object('key', coalesce(p.digest, (p.tx).reference), 'type', public._explorer_type(p.tx), 'state', public._explorer_state((p.tx).status),
        'at', floor(extract(epoch from p.created_at) * 1000), 'block', p.block, 'digest', p.digest, 'reference', (p.tx).reference, 'asset', (p.tx).asset, 'amount', (p.tx).amount,
        'dir', case when (p.tx).sender_id = v_u and (p.tx).receiver_id = v_u then null when (p.tx).sender_id = v_u then 'out' when (p.tx).receiver_id = v_u then 'in' end)
      order by p.created_at desc, p.id desc) from page p), '[]'::jsonb),
    case when (select count(*) from q) > l then (select jsonb_build_object('at', p.created_at, 'id', p.id) from page p order by p.created_at, p.id limit 1) end
  into v_items, v_next;
  return jsonb_build_object('items', v_items, 'next', v_next);
end $$;

-- que désigne ce qu'on a collé : empreinte d'une opération, empreinte d'un bloc, numéro de bloc, ou référence (personne connectée et concernée)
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
  end if;
  return jsonb_build_object('type', 'none');
end $$;

-- la preuve d'une opération : empreinte recalculée, bloc recalculé, chaînage
create or replace function public.explorer_tx(p_key text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_u uuid := public._explorer_uid(); v_role text := public._explorer_role(); k text := btrim(coalesce(p_key, '')); t public.transactions; v_party boolean; v jsonb; h jsonb;
begin
  if lower(k) ~ '^[0-9a-f]{64}$' then
    select x.* into t from public.amvora_entries e join public.transactions x on x.id = e.transaction_id where e.digest = lower(k) order by e.block desc limit 1;
  elsif v_u is not null and length(k) <= 40 then
    select x.* into t from public.transactions x where x.reference = upper(k) and (v_role = 'owner' or x.sender_id = v_u or x.receiver_id = v_u)
      and coalesce(x.meta ->> 'demo', '') <> 'true' limit 1;
  end if;
  if t.id is null then return jsonb_build_object('found', false); end if;
  if t.status in ('CONFIRMED', 'COMPLETED', 'REFUNDED') and not exists (select 1 from public.amvora_entries e where e.transaction_id = t.id and e.status = t.status)
  then perform public._amvora_seal(); end if;
  v_party := v_u is not null and (coalesce(t.sender_id = v_u, false) or coalesce(t.receiver_id = v_u, false));
  select coalesce(jsonb_agg(public._explorer_block_head(b) || jsonb_build_object('state', public._explorer_state(e.status), 'digest', e.digest,
      'intact', e.digest = public._amvora_digest(t, e.status)) order by e.block, e.idx), '[]'::jsonb)
    into h from public.amvora_entries e join public.amvora_blocks b on b.height = e.block where e.transaction_id = t.id;
  v := jsonb_build_object('found', true, 'role', v_role, 'mine', v_party, 'type', public._explorer_type(t), 'state', public._explorer_state(t.status),
    'at', floor(extract(epoch from t.created_at) * 1000), 'sealed', exists (select 1 from public.amvora_entries e where e.transaction_id = t.id and e.status = t.status),
    'history', h);
  if v_party or v_role = 'owner' then
    v := v || jsonb_build_object('private', jsonb_build_object('reference', t.reference, 'asset', t.asset, 'amount', t.amount, 'fee', t.fee,
      'dir', case when t.sender_id = v_u and t.receiver_id = v_u then null when t.sender_id = v_u then 'out' when t.receiver_id = v_u then 'in' end));
  end if;
  return v;
end $$;

create or replace function public.explorer_blocks(p_before bigint default null, p_limit int default 12) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_role text := public._explorer_role(); l int := least(greatest(coalesce(p_limit, 12), 1), 50); v_items jsonb; v_min bigint;
begin
  if v_role = 'visitor' and not public._setting_bool('explorer_public_feed', false) then raise exception 'sign_in' using errcode = '42501'; end if;
  if p_before is null then perform public._amvora_seal(); end if;
  select coalesce(jsonb_agg(public._explorer_block_head(b) || case when v_role = 'owner' then jsonb_build_object('n', b.n) else '{}'::jsonb end order by b.height desc), '[]'::jsonb), min(b.height)
    into v_items, v_min from (select * from public.amvora_blocks where p_before is null or height < p_before order by height desc limit l) b;
  return jsonb_build_object('blocks', v_items, 'next', case when v_min > 0 then v_min end);
end $$;

create or replace function public.explorer_block(p_height bigint default null, p_hash text default null) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v_u uuid := public._explorer_uid(); v_role text := public._explorer_role(); v_open boolean := public._setting_bool('explorer_public_feed', false); b public.amvora_blocks; v jsonb;
begin
  -- un visiteur, fil fermé, n'ouvre qu'un bloc dont il tient déjà l'empreinte
  if v_role = 'visitor' and not v_open and p_hash is null then raise exception 'sign_in' using errcode = '42501'; end if;
  if p_hash is not null then select * into b from public.amvora_blocks where hash = lower(btrim(p_hash));
  else select * into b from public.amvora_blocks where height = p_height; end if;
  if b.height is null then return jsonb_build_object('found', false); end if;
  v := jsonb_build_object('found', true, 'role', v_role) || public._explorer_block_head(b) || case when v_role = 'owner' then jsonb_build_object('n', b.n) else '{}'::jsonb end;
  if v_role = 'visitor' and not v_open then return v || jsonb_build_object('items', null); end if;
  return v || jsonb_build_object('items', coalesce((
    select jsonb_agg(jsonb_build_object('type', public._explorer_type(t), 'state', public._explorer_state(e.status), 'digest', e.digest, 'intact', e.digest = public._amvora_digest(t, e.status))
        || case when v_role = 'owner' or t.sender_id = v_u or t.receiver_id = v_u then jsonb_build_object('reference', t.reference, 'asset', t.asset, 'amount', t.amount,
              'dir', case when t.sender_id = v_u and t.receiver_id = v_u then null when t.sender_id = v_u then 'out' when t.receiver_id = v_u then 'in' end) else '{}'::jsonb end
      order by e.idx)
    from public.amvora_entries e join public.transactions t on t.id = e.transaction_id
    where e.block = b.height and (v_role <> 'member' or t.sender_id = v_u or t.receiver_id = v_u)), '[]'::jsonb));
end $$;

-- le propriétaire ouvre ou ferme le fil aux visiteurs
create or replace function public.explorer_public_set(p_on boolean) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_u uuid := (select auth.uid());
begin
  if v_u is null or not (public._is_owner(v_u) and public.mfa_ok()) then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.app_settings (key, value, updated_at, updated_by) values ('explorer_public_feed', to_jsonb(coalesce(p_on, false)), now(), v_u)
    on conflict (key) do update set value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by;
  insert into public.audit_log (actor_id, action, target_id, details) values (v_u, 'EXPLORER_PUBLIC_FEED', null, jsonb_build_object('on', coalesce(p_on, false)));
  return jsonb_build_object('public_feed', coalesce(p_on, false));
end $$;

revoke all on function public._explorer_uid(), public._explorer_role(), public._explorer_state(text), public._explorer_type(public.transactions), public._explorer_block_head(public.amvora_blocks),
  public.explorer_status(), public.explorer_feed(timestamptz, uuid, int, text), public.explorer_find(text), public.explorer_tx(text),
  public.explorer_blocks(bigint, int), public.explorer_block(bigint, text), public.explorer_public_set(boolean) from public, anon, authenticated;
grant execute on function public.explorer_status(), public.explorer_feed(timestamptz, uuid, int, text), public.explorer_find(text), public.explorer_tx(text),
  public.explorer_blocks(bigint, int), public.explorer_block(bigint, text) to anon, authenticated;
grant execute on function public.explorer_public_set(boolean) to authenticated;
