-- Amvora 20.1.1.42 — l'administrateur convertit ses USDT en OMR (compte principal), confirmé tout de suite.
-- Cours : la parité officielle 1 OMR = 2,6008 USD (Banque centrale d'Oman), USDT compté 1 USD comme partout dans le serveur (voir admin_omr_to_usdt) ; aucun prix inventé, aucun écart.
-- Seul l'USDT est converti (il vaut 1 USD) : les autres cryptos ont un cours qui bouge, elles passent d'abord par « Échanger » (prix fixé par le serveur).
-- Tout le disponible de chaque portefeuille USDT, tous réseaux, arrondi vers le bas au baisa (0,001 OMR) ; le reste (moins de 0,0027 USDT) demeure sur le portefeuille.
-- Un portefeuille = une transaction CRYPTO_SWAP confirmée avec un meta.swap complet (le reçu et les listes la lisent comme un échange) ; débit du portefeuille puis crédit du compte OMR, dans la même transaction SQL.
-- Garde-fous : administrateur actif avec double vérification (is_admin) ; clé d'idempotence obligatoire (un double appui ne convertit qu'une fois) ; code PIN consommé au-dessus de 500 USD (_pin_gate, comme swap_execute) ;
-- aucune écriture si rien n'est convertible (nothing_to_convert) ; toute erreur annule tout, y compris la clé et le jeton PIN.
-- Ajout seulement : une fonction. Aucune donnée existante touchée, aucun DROP. Retour arrière : 20261218_admin_crypto_to_omr_rollback.sql
create or replace function public.admin_crypto_to_omr(p_idempotency_key text default null, p_pin_grant uuid default null)
returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  v_admin uuid := (select auth.uid());
  c_rate constant numeric := 2.6008;
  r record;
  v_omr numeric; v_take numeric; v_usd numeric := 0; v_n int := 0;
  v_sum_omr numeric := 0; v_sum_usdt numeric := 0;
  v_yor text; v_tx uuid; v_ref text; v_at timestamptz := clock_timestamp();
  v_rows int; v_cached jsonb; v_result jsonb; v_lines jsonb := '[]'::jsonb;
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
  -- verrou des portefeuilles USDT avant de lire les soldes : deux appels simultanés ne peuvent pas convertir deux fois
  perform 1 from public.crypto_wallets where user_id = v_admin and asset = 'USDT' order by network for update;
  select count(*), coalesce(sum(round(floor(available_balance / c_rate * 1000) / 1000 * c_rate, 8)), 0) into v_n, v_usd
    from public.crypto_wallets where user_id = v_admin and asset = 'USDT' and floor(available_balance / c_rate * 1000) >= 1;
  if v_n = 0 then raise exception 'nothing_to_convert' using errcode = '22023'; end if;
  perform public._pin_gate(v_usd, p_pin_grant);
  select yor_id into v_yor from public.profiles where id = v_admin;
  for r in select network, available_balance from public.crypto_wallets
           where user_id = v_admin and asset = 'USDT' and floor(available_balance / c_rate * 1000) >= 1
           order by available_balance desc, network loop
    v_omr := floor(r.available_balance / c_rate * 1000) / 1000;                      -- arrondi vers le bas au baisa
    v_take := round(v_omr * c_rate, 8);                                              -- exact : 3 décimales × 4 décimales
    if v_take > r.available_balance then v_omr := v_omr - 0.001; v_take := round(v_omr * c_rate, 8); end if;   -- ceinture : jamais plus que le disponible
    continue when v_omr < 0.001;
    v_ref := public.new_tx_reference();
    insert into public.transactions (reference, kind, sender_id, receiver_id, sender_yor_id, receiver_yor_id, asset, network, amount, fee, total, note, status, confirmed_at, meta)
    values (v_ref, 'CRYPTO_SWAP', v_admin, v_admin, v_yor, v_yor, 'USDT', r.network, v_take, 0, v_take, left('USDT → OMR', 140), 'CONFIRMED', v_at,
      jsonb_build_object('confirm', 'DIRECT', 'confirmedAt', v_at, 'flow', 'ADMIN_DIRECT', 'from', 'USDT', 'fromNetwork', r.network, 'to', 'OMR', 'rate', c_rate, 'toAmount', v_omr,
        'swap', jsonb_build_object('from_asset', 'USDT', 'from_network', r.network, 'from_amount', v_take, 'to_asset', 'OMR', 'to_network', null, 'to_amount', v_omr,
          'price', round(1 / c_rate, 10), 'px_from_usdt', 1, 'px_to_usdt', c_rate, 'usd_value', v_take, 'source', 'official_peg')))
    returning id into v_tx;
    perform public._debit_wallets(v_admin, 'USDT', v_take, v_tx, r.network);
    perform public._credit_account(v_admin, 'OMR', v_omr, v_tx);
    insert into public.tx_events (transaction_id, user_id, status, label) values (v_tx, v_admin, 'CONFIRMED', 'ADMIN_CRYPTO_TO_OMR');
    insert into public.audit_log (actor_id, action, target_id, details)
      values (v_admin, 'CRYPTO_TO_OMR', v_admin, jsonb_build_object('transaction', v_tx, 'reference', v_ref, 'network', r.network, 'usdt', v_take, 'omr', v_omr, 'rate', c_rate));
    v_lines := v_lines || jsonb_build_object('transaction_id', v_tx, 'reference', v_ref, 'network', r.network, 'usdt', v_take, 'omr', v_omr);
    v_sum_omr := v_sum_omr + v_omr; v_sum_usdt := v_sum_usdt + v_take;
  end loop;
  if v_sum_omr <= 0 then raise exception 'nothing_to_convert' using errcode = '22023'; end if;
  v_result := jsonb_build_object('ok', true, 'status', 'CONFIRMED', 'omr', v_sum_omr, 'usdt', v_sum_usdt, 'rate', c_rate, 'lines', v_lines, 'confirmed_at', v_at);
  update public.idempotency_keys set result = v_result where user_id = v_admin and key = p_idempotency_key;
  return v_result;
end $function$;
revoke all on function public.admin_crypto_to_omr(text, uuid) from public, anon;
grant execute on function public.admin_crypto_to_omr(text, uuid) to authenticated;
