-- Amvora 20.9.12 — l'administrateur convertit son crédit OMR (compte principal) en USDT, confirmé tout de suite.
-- Cours : la parité officielle 1 OMR = 2,6008 USD (Banque centrale d'Oman), USDT compté 1 USD comme le serveur le fait partout ; aucun prix inventé.
-- p_amount null = tout le disponible. Débit du compte OMR (_debit_account) et crédit du portefeuille USDT de l'administrateur, dans la même transaction.
-- Ajout seulement : une fonction. Aucune donnée existante touchée, aucun DROP. Retour arrière : 20261211_admin_omr_to_usdt_rollback.sql
create or replace function public.admin_omr_to_usdt(p_amount numeric default null, p_idempotency_key text default null)
returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  v_admin uuid := (select auth.uid());
  c_rate constant numeric := 2.6008;
  v_avail numeric; v_amt numeric(12,3); v_usdt numeric(30,8); v_net text; v_yor text; v_tx uuid; v_ref text;
  v_at timestamptz := clock_timestamp(); v_rows int; v_cached jsonb; v_result jsonb; v_after numeric;
begin
  if v_admin is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_idempotency_key is null or length(p_idempotency_key) < 8 then raise exception 'idempotency_key_required' using errcode = '22023'; end if;
  insert into public.idempotency_keys (user_id, key) values (v_admin, p_idempotency_key) on conflict do nothing;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    select result into v_cached from public.idempotency_keys where user_id = v_admin and key = p_idempotency_key;
    return v_cached;
  end if;
  select available_balance into v_avail from public.accounts where user_id = v_admin and currency = 'OMR';
  if v_avail is null then raise exception 'sender_account_missing' using errcode = 'P0002'; end if;
  v_amt := round(coalesce(p_amount, v_avail), 3);
  if p_amount is null and v_amt > v_avail then v_amt := floor(v_avail * 1000) / 1000; end if;       -- « tout » : arrondi vers le bas
  if v_amt <= 0 then raise exception 'invalid_amount' using errcode = '22023'; end if;
  if v_amt > v_avail then raise exception 'insufficient_balance' using errcode = '23514'; end if;
  v_usdt := round(v_amt * c_rate, 8);
  select network into v_net from public.crypto_wallets where user_id = v_admin and asset = 'USDT' order by balance desc, created_at limit 1;
  v_net := coalesce(v_net, 'tron');
  insert into public.crypto_wallets (user_id, asset, network) values (v_admin, 'USDT', v_net) on conflict (user_id, asset, network) do nothing;
  select yor_id into v_yor from public.profiles where id = v_admin;
  v_ref := public.new_tx_reference();
  insert into public.transactions (reference, kind, sender_id, receiver_id, sender_yor_id, receiver_yor_id, asset, network, amount, fee, total, note, status, confirmed_at, meta)
  values (v_ref, 'CRYPTO_SWAP', v_admin, v_admin, v_yor, v_yor, 'OMR', null, v_amt, 0, v_amt, left('OMR → USDT', 140), 'CONFIRMED', v_at,
    jsonb_build_object('confirm', 'DIRECT', 'confirmedAt', v_at, 'flow', 'ADMIN_DIRECT', 'from', 'OMR', 'to', 'USDT', 'toNetwork', v_net, 'rate', c_rate, 'toAmount', v_usdt))
  returning id into v_tx;
  perform public._debit_account(v_admin, 'OMR', v_amt, v_tx);
  update public.crypto_wallets set balance = balance + v_usdt, available_balance = available_balance + v_usdt
    where user_id = v_admin and asset = 'USDT' and network = v_net returning balance into v_after;
  insert into public.ledger_entries (transaction_id, user_id, asset, delta, balance_after) values (v_tx, v_admin, 'USDT', v_usdt, v_after);
  insert into public.tx_events (transaction_id, user_id, status, label) values (v_tx, v_admin, 'CONFIRMED', 'ADMIN_OMR_TO_USDT');
  insert into public.audit_log (actor_id, action, target_id, details)
    values (v_admin, 'OMR_TO_USDT', v_admin, jsonb_build_object('transaction', v_tx, 'reference', v_ref, 'omr', v_amt, 'usdt', v_usdt, 'rate', c_rate));
  v_result := jsonb_build_object('ok', true, 'transaction_id', v_tx, 'reference', v_ref, 'status', 'CONFIRMED', 'omr', v_amt, 'usdt', v_usdt, 'rate', c_rate, 'network', v_net, 'confirmed_at', v_at);
  update public.idempotency_keys set result = v_result where user_id = v_admin and key = p_idempotency_key;
  return v_result;
end $function$;
revoke all on function public.admin_omr_to_usdt(numeric, text) from public, anon;
grant execute on function public.admin_omr_to_usdt(numeric, text) to authenticated;
