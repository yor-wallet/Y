-- 20.1.1.79 — RÉSEAU AMVORA pour les opérations internes (propriétaire, 28/12/2026 : « créer mon propre réseau pour des transactions internes
-- uniquement, pas affaire de vrais réseaux »).
-- Un envoi entre membres part du solde de la crypto, quel que soit le réseau où elle avait été déposée ; il est écrit « Amvora » (le nom tel quel :
-- e-mails, reçus et application Android l'affichent sans mise à jour). p_network = 'Amvora' (site) ou le réseau d'un seul portefeuille (anciennes versions, Android).
-- Les opérations passées ne sont pas modifiées. Retour arrière : 20261228_amvora_internal_network_rollback.sql.
insert into public.function_backups (tag, name, definition)
select '20261228_amvora_internal', p.proname, pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = '_transfer_crypto_impl';

create or replace function public._transfer_crypto_impl(p_to_yor_id text, p_asset text, p_network text, p_amount numeric, p_note text default null, p_idempotency_key text default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  c_net constant text := 'Amvora';
  v_sender uuid := (select auth.uid());
  v_asset text := upper(btrim(coalesce(p_asset, ''))); v_net text := nullif(lower(btrim(coalesce(p_network, ''))), ''); v_to text := upper(btrim(coalesce(p_to_yor_id, '')));
  v_amt numeric(38,10); v_left numeric; v_part numeric; w record; v_parts jsonb := '[]';
  v_recv uuid; v_recv_name text; v_recv_yor text; v_send_name text; v_send_yor text;
  v_sbal numeric; v_rbal numeric; v_rows int; v_tx uuid; v_ref text; v_at timestamptz; v_txt text; v_cached jsonb; v_result jsonb;
begin
  if v_sender is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_amount' using errcode = '22023'; end if;
  v_amt := round(p_amount, 8);
  if v_amt <= 0 then raise exception 'invalid_amount' using errcode = '22023'; end if;
  if v_net = lower(c_net) then v_net := null; end if;     -- null : tous les portefeuilles de cette crypto
  if not exists (select 1 from public.asset_networks where asset = v_asset and (v_net is null or network = v_net)) then raise exception 'unsupported_asset_network' using errcode = '22023'; end if;
  if p_idempotency_key is null or length(p_idempotency_key) < 8 then raise exception 'idempotency_key_required' using errcode = '22023'; end if;
  insert into public.idempotency_keys (user_id, key) values (v_sender, p_idempotency_key) on conflict do nothing;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then select result into v_cached from public.idempotency_keys where user_id = v_sender and key = p_idempotency_key; return v_cached; end if;

  select p.yor_id, coalesce(nullif(btrim(p.first_name || ' ' || p.last_name), ''), p.yor_id) into v_send_yor, v_send_name
    from public.profiles p where p.id = v_sender and p.status = 'ACTIVE';
  if v_send_yor is null then raise exception 'sender_inactive' using errcode = '42501'; end if;
  select p.id, p.yor_id, coalesce(nullif(btrim(p.first_name || ' ' || p.last_name), ''), p.yor_id) into v_recv, v_recv_yor, v_recv_name
    from public.profiles p where p.yor_id = v_to and p.status = 'ACTIVE';
  if v_recv is null then raise exception 'recipient_not_found' using errcode = 'P0002'; end if;
  if v_recv = v_sender then raise exception 'self_transfer' using errcode = '22023'; end if;

  -- portefeuilles du destinataire, puis verrou de tous dans le même ordre pour tout le monde (pas d'interblocage)
  insert into public.crypto_wallets (user_id, asset, network)
    select v_recv, v_asset, s.network from public.crypto_wallets s where s.user_id = v_sender and s.asset = v_asset and s.available_balance > 0 and (v_net is null or s.network = v_net)
    on conflict (user_id, asset, network) do nothing;
  perform 1 from public.crypto_wallets where asset = v_asset and user_id in (v_sender, v_recv) and (v_net is null or network = v_net) order by user_id, network for update;
  select coalesce(sum(available_balance), 0) into v_sbal from public.crypto_wallets where user_id = v_sender and asset = v_asset and (v_net is null or network = v_net);
  if v_sbal < v_amt then raise exception 'insufficient_balance' using errcode = '23514'; end if;

  v_at := clock_timestamp();
  v_ref := public.new_tx_reference();
  insert into public.transactions (reference, kind, sender_id, receiver_id, sender_yor_id, receiver_yor_id, asset, network, amount, fee, total, note, status, confirmed_at, meta)
    values (v_ref, 'CRYPTO_TRANSFER', v_sender, v_recv, v_send_yor, v_recv_yor, v_asset, c_net, v_amt, 0, v_amt, left(p_note, 140), 'CONFIRMED', v_at,
            jsonb_build_object('confirm', 'AUTO', 'confirmedAt', v_at))
    returning id into v_tx;

  -- le portefeuille le plus rempli d'abord ; chaque part arrive dans le même portefeuille chez le destinataire : les totaux par réseau de dépôt ne bougent pas
  v_left := v_amt;
  for w in select network, available_balance from public.crypto_wallets where user_id = v_sender and asset = v_asset and available_balance > 0 and (v_net is null or network = v_net)
      order by available_balance desc, network loop
    exit when v_left <= 0;
    v_part := least(w.available_balance, v_left); v_left := v_left - v_part;
    update public.crypto_wallets set balance = balance - v_part, available_balance = available_balance - v_part
      where user_id = v_sender and asset = v_asset and network = w.network returning balance into v_sbal;
    insert into public.crypto_wallets (user_id, asset, network) values (v_recv, v_asset, w.network) on conflict (user_id, asset, network) do nothing;
    update public.crypto_wallets set balance = balance + v_part, available_balance = available_balance + v_part
      where user_id = v_recv and asset = v_asset and network = w.network returning balance into v_rbal;
    insert into public.ledger_entries (transaction_id, user_id, asset, delta, balance_after) values (v_tx, v_sender, v_asset, -v_part, v_sbal), (v_tx, v_recv, v_asset, v_part, v_rbal);
    v_parts := v_parts || jsonb_build_array(jsonb_build_object('network', w.network, 'amount', v_part));
  end loop;
  if v_left <> 0 then raise exception 'insufficient_balance' using errcode = '23514'; end if;
  insert into public.tx_events (transaction_id, user_id, status, label) values (v_tx, v_sender, 'CONFIRMED', 'AUTO_CONFIRMED'), (v_tx, v_recv, 'CONFIRMED', 'AUTO_CONFIRMED');

  v_txt := trim(trailing '.' from trim(trailing '0' from v_amt::text));
  insert into public.notifications (user_id, type, title, message, transaction_id, data) values
    (v_recv, 'CRYPTO_RECEIVED', 'Money received', 'You received ' || v_txt || ' ' || v_asset || ' from ' || v_send_name, v_tx,
       jsonb_build_object('amount', v_amt, 'currency', v_asset, 'asset', v_asset, 'from', v_send_name, 'reference', v_ref, 'confirmedAt', v_at)),
    (v_sender, 'CRYPTO_SENT', 'Transfer sent', v_txt || ' ' || v_asset || ' sent to ' || v_recv_name, v_tx,
       jsonb_build_object('amount', v_amt, 'currency', v_asset, 'asset', v_asset, 'to', v_recv_name, 'reference', v_ref, 'confirmedAt', v_at));

  begin
    perform public._queue_user_email(v_recv, v_tx, 'FUNDS_RECEIVED', v_tx::text,
      jsonb_build_object('reference', v_ref, 'amount', v_amt, 'asset', v_asset, 'network', c_net, 'confirmed_at', v_at));
    perform public._queue_user_email(v_sender, v_tx, 'TRANSFER_CONFIRMED', v_tx::text,
      jsonb_build_object('reference', v_ref, 'amount', v_amt, 'asset', v_asset, 'network', c_net, 'confirmed_at', v_at));
    perform public.dispatch_email_worker(null);
  exception when others then
    raise warning '_transfer_crypto_impl e-mail: %', sqlerrm;
  end;

  insert into public.audit_log (actor_id, action, target_id, details) values (v_sender, 'TX_CONFIRMED', v_recv,
    jsonb_build_object('transaction', v_tx, 'reference', v_ref, 'kind', 'CRYPTO_TRANSFER', 'amount', v_amt, 'asset', v_asset, 'confirmed_at', v_at, 'auto', true, 'wallets', v_parts));

  v_result := jsonb_build_object('ok', true, 'transaction_id', v_tx, 'reference', v_ref, 'status', 'CONFIRMED', 'amount', v_amt, 'asset', v_asset, 'network', c_net,
    'confirmed_at', v_at, 'receiver', jsonb_build_object('yor_id', v_recv_yor, 'name', v_recv_name));
  update public.idempotency_keys set result = v_result where user_id = v_sender and key = p_idempotency_key;
  return v_result;
end $$;

-- Explorateur : les blocs, et le bloc de chacune de ses propres opérations. Le nombre d'opérations et celles des autres : propriétaire seulement.
create or replace function public.amvora_list(p_before bigint default null, p_limit int default 12) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_u uuid := (select auth.uid()); o boolean; l int := least(greatest(coalesce(p_limit, 12), 1), 50);
begin
  if v_u is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  o := public._is_owner(v_u) and public.mfa_ok();
  if p_before is null then perform public._amvora_seal(); end if;
  return jsonb_build_object('owner', o, 'now', floor(extract(epoch from clock_timestamp()) * 1000),
    'blocks', coalesce((select jsonb_agg(jsonb_build_object('height', b.height, 'hash', b.hash, 'at', floor(extract(epoch from b.sealed_at) * 1000))
        || case when o then jsonb_build_object('n', b.n) else '{}'::jsonb end order by b.height desc)
      from (select * from public.amvora_blocks where p_before is null or height < p_before order by height desc limit l) b), '[]'::jsonb),
    'mine', case when p_before is null then coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'block', q.block) order by q.at desc)
      from (select t.id, max(e.block) as block, max(t.created_at) as at from public.transactions t join public.amvora_entries e on e.transaction_id = t.id
            where t.sender_id = v_u or t.receiver_id = v_u group by t.id order by max(t.created_at) desc limit 6) q), '[]'::jsonb) end)
    || case when o then jsonb_build_object('entries', (select count(*) from public.amvora_entries)) else '{}'::jsonb end;
end $$;

create or replace function public.amvora_block(p_height bigint) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v_u uuid := (select auth.uid()); o boolean; b public.amvora_blocks;
begin
  if v_u is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  select * into b from public.amvora_blocks where height = p_height;
  if b.height is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  o := public._is_owner(v_u) and public.mfa_ok();
  return jsonb_build_object('height', b.height, 'hash', b.hash, 'prev', b.prev_hash, 'at', floor(extract(epoch from b.sealed_at) * 1000), 'owner', o,
      'items', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'reference', t.reference, 'kind', t.kind, 'flow', t.meta ->> 'flow', 'serviceKind', t.meta ->> 'serviceKind',
          'billReference', t.meta ->> 'billReference', 'asset', t.asset, 'amount', t.amount, 'intact', e.digest = public._amvora_digest(t, e.status)) order by e.idx)
        from public.amvora_entries e join public.transactions t on t.id = e.transaction_id where e.block = b.height and (o or t.sender_id = v_u or t.receiver_id = v_u)), '[]'::jsonb))
    || case when o then jsonb_build_object('n', b.n) else '{}'::jsonb end;
end $$;

revoke all on function public._transfer_crypto_impl(text, text, text, numeric, text, text), public.amvora_list(bigint, int), public.amvora_block(bigint) from public, anon, authenticated;
grant execute on function public.amvora_list(bigint, int), public.amvora_block(bigint) to authenticated;
