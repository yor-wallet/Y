-- 20.1.1.68 : le transfert crypto entre utilisateurs Amvora se fait tout de suite, sans aucune action de l'administrateur
-- (demande du propriétaire du 22/12/2026 : « transaction crypto interne validé sans aucun manipulation de la part de admin »).
-- Le retrait vers Binance ou une autre adresse et le retrait bancaire gardent leur validation.
-- Mêmes contrôles qu'avant (session, montant, réseau, comptes actifs, solde disponible, clé d'idempotence ; code PIN dans transfer_crypto).
-- Le mouvement est celui qu'exécutait la confirmation : verrou des deux portefeuilles dans l'ordre des comptes, grand livre,
-- notifications, e-mails « Fonds reçus » et « Transfert confirmé », journal. Une erreur d'e-mail ne bloque jamais le transfert.
-- La version précédente est gardée dans function_backups (étiquette 20.1.1.68-before). Retour arrière : …_rollback.sql
insert into public.function_backups (tag, name, definition)
  select '20.1.1.68-before', '_transfer_crypto_impl', pg_get_functiondef('public._transfer_crypto_impl(text,text,text,numeric,text,text)'::regprocedure)
  where not exists (select 1 from public.function_backups where tag = '20.1.1.68-before' and name = '_transfer_crypto_impl');

create or replace function public._transfer_crypto_impl(p_to_yor_id text, p_asset text, p_network text, p_amount numeric, p_note text default null, p_idempotency_key text default null)
returns jsonb
language plpgsql security definer set search_path to ''
as $function$
declare
  v_sender uuid := (select auth.uid());
  v_asset text := upper(btrim(coalesce(p_asset, ''))); v_net text := lower(btrim(coalesce(p_network, ''))); v_to text := upper(btrim(coalesce(p_to_yor_id, '')));
  v_amt numeric(38,10); v_recv uuid; v_recv_name text; v_recv_yor text; v_send_name text; v_send_yor text;
  v_sbal numeric; v_rbal numeric; v_rows int; v_tx uuid; v_ref text; v_at timestamptz; v_txt text; v_cached jsonb; v_result jsonb;
begin
  if v_sender is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_amount' using errcode = '22023'; end if;
  v_amt := round(p_amount, 8);
  if v_amt <= 0 then raise exception 'invalid_amount' using errcode = '22023'; end if;
  if not exists (select 1 from public.asset_networks where asset = v_asset and network = v_net) then raise exception 'unsupported_asset_network' using errcode = '22023'; end if;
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

  -- portefeuille du destinataire, puis verrou des deux dans le même ordre pour tout le monde (pas d'interblocage)
  insert into public.crypto_wallets (user_id, asset, network) values (v_recv, v_asset, v_net) on conflict (user_id, asset, network) do nothing;
  perform 1 from public.crypto_wallets where asset = v_asset and network = v_net and user_id in (v_sender, v_recv) order by user_id for update;
  select available_balance into v_sbal from public.crypto_wallets where user_id = v_sender and asset = v_asset and network = v_net;
  if not found then raise exception 'sender_wallet_missing' using errcode = 'P0002'; end if;
  if v_sbal < v_amt then raise exception 'insufficient_balance' using errcode = '23514'; end if;
  update public.crypto_wallets set balance = balance - v_amt, available_balance = available_balance - v_amt
    where user_id = v_sender and asset = v_asset and network = v_net returning balance into v_sbal;
  update public.crypto_wallets set balance = balance + v_amt, available_balance = available_balance + v_amt
    where user_id = v_recv and asset = v_asset and network = v_net returning balance into v_rbal;

  v_at := clock_timestamp();
  v_ref := public.new_tx_reference();
  insert into public.transactions (reference, kind, sender_id, receiver_id, sender_yor_id, receiver_yor_id, asset, network, amount, fee, total, note, status, confirmed_at, meta)
    values (v_ref, 'CRYPTO_TRANSFER', v_sender, v_recv, v_send_yor, v_recv_yor, v_asset, v_net, v_amt, 0, v_amt, left(p_note, 140), 'CONFIRMED', v_at,
            jsonb_build_object('confirm', 'AUTO', 'confirmedAt', v_at))
    returning id into v_tx;
  insert into public.ledger_entries (transaction_id, user_id, asset, delta, balance_after) values
    (v_tx, v_sender, v_asset, -v_amt, v_sbal), (v_tx, v_recv, v_asset, v_amt, v_rbal);
  insert into public.tx_events (transaction_id, user_id, status, label) values (v_tx, v_sender, 'CONFIRMED', 'AUTO_CONFIRMED'), (v_tx, v_recv, 'CONFIRMED', 'AUTO_CONFIRMED');

  v_txt := trim(trailing '.' from trim(trailing '0' from v_amt::text));
  insert into public.notifications (user_id, type, title, message, transaction_id, data) values
    (v_recv, 'CRYPTO_RECEIVED', 'Money received', 'You received ' || v_txt || ' ' || v_asset || ' from ' || v_send_name, v_tx,
       jsonb_build_object('amount', v_amt, 'currency', v_asset, 'asset', v_asset, 'from', v_send_name, 'reference', v_ref, 'confirmedAt', v_at)),
    (v_sender, 'CRYPTO_SENT', 'Transfer sent', v_txt || ' ' || v_asset || ' sent to ' || v_recv_name, v_tx,
       jsonb_build_object('amount', v_amt, 'currency', v_asset, 'asset', v_asset, 'to', v_recv_name, 'reference', v_ref, 'confirmedAt', v_at));

  begin
    perform public._queue_user_email(v_recv, v_tx, 'FUNDS_RECEIVED', v_tx::text,
      jsonb_build_object('reference', v_ref, 'amount', v_amt, 'asset', v_asset, 'network', v_net, 'confirmed_at', v_at));
    perform public._queue_user_email(v_sender, v_tx, 'TRANSFER_CONFIRMED', v_tx::text,
      jsonb_build_object('reference', v_ref, 'amount', v_amt, 'asset', v_asset, 'network', v_net, 'confirmed_at', v_at));
    perform public.dispatch_email_worker(null);
  exception when others then
    raise warning '_transfer_crypto_impl e-mail: %', sqlerrm;
  end;

  insert into public.audit_log (actor_id, action, target_id, details) values (v_sender, 'TX_CONFIRMED', v_recv,
    jsonb_build_object('transaction', v_tx, 'reference', v_ref, 'kind', 'CRYPTO_TRANSFER', 'amount', v_amt, 'asset', v_asset, 'confirmed_at', v_at, 'auto', true));

  v_result := jsonb_build_object('ok', true, 'transaction_id', v_tx, 'reference', v_ref, 'status', 'CONFIRMED', 'amount', v_amt, 'asset', v_asset, 'network', v_net,
    'confirmed_at', v_at, 'receiver', jsonb_build_object('yor_id', v_recv_yor, 'name', v_recv_name));
  update public.idempotency_keys set result = v_result where user_id = v_sender and key = p_idempotency_key;
  return v_result;
end $function$;
