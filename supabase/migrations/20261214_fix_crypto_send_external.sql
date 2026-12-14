-- 20261214 — corrige _crypto_send_external_impl : l'envoi crypto vers une adresse EXTERNE
-- (pas un portefeuille Amvora) débitait le solde et marquait la transaction "CONFIRMED" /
-- meta.ledger_only=true / settlement='instant' SANS JAMAIS toucher une blockchain réelle.
-- Un transfert externe pouvait donc être "confirmé" alors qu'il n'avait jamais eu lieu.
--
-- Corrigé en réutilisant exactement le circuit honnête qui existe déjà pour les retraits
-- (public.crypto_withdraw_request / crypto_withdrawals / admin_crypto_withdrawal_process
-- /_complete /_reject) : la branche externe crée maintenant une vraie ligne
-- public.crypto_withdrawals en PENDING, débite le solde, prévient l'administrateur, et la
-- transaction reste PENDING tant que l'administrateur n'a pas confirmé un envoi réel
-- (admin_crypto_withdrawal_complete exige déjà un hash de transaction valide et réellement
-- diffusé). La branche interne (adresse qui appartient à un autre compte Amvora) est
-- inchangée : c'est un vrai mouvement comptable instantané, ce n'était pas le problème.
--
-- Avant ce correctif, la fonction précédente a été sauvegardée dans public.function_backups
-- (tag '20261214-before-fix-fake-confirm', id 55). Testé dans une transaction annulée
-- (begin ... rollback) avant application : solde débité, ligne crypto_withdrawals créée en
-- PENDING, transaction en PENDING — voir supabase/migrations/20261214_fix_crypto_send_external_rollback.sql
-- pour revenir en arrière si besoin.
--
-- Référence : https://code.claude.com/ — audit demandé par le propriétaire le 14/12/2026
-- (intégration Tatum Smart Wallets). Cette migration ne touche PAS encore la diffusion
-- blockchain réelle (signature/broadcast Tatum) : l'administrateur continue d'envoyer et de
-- saisir le hash réel à la main, comme pour un retrait classique, jusqu'à ce que
-- l'automatisation Tatum soit construite et testée séparément (Testnet d'abord).

create or replace function public._crypto_send_external_impl(p_asset text, p_network text, p_address text, p_memo text, p_amount numeric, p_idempotency_key text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_u uuid := (select auth.uid()); v_asset text := upper(btrim(coalesce(p_asset,''))); v_net text := lower(btrim(coalesce(p_network,'')));
  v_addr text := btrim(coalesce(p_address,'')); v_memo text := nullif(left(btrim(coalesce(p_memo,'')), 40), ''); v_amt numeric; v_gas numeric; v_total numeric;
  v_yor text; v_sname text; v_cached jsonb; v_tx uuid; v_ref text; v_res jsonb;
  v_rw public.crypto_wallets%rowtype; v_ryor text; v_rname text; v_sid uuid; v_wid uuid;
begin
  if v_u is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  select yor_id, coalesce(nullif(btrim(first_name || ' ' || last_name), ''), yor_id) into v_yor, v_sname
    from public.profiles where id = v_u and status = 'ACTIVE';
  if v_yor is null then raise exception 'sender_inactive' using errcode = '42501'; end if;
  if not exists (select 1 from public.asset_networks where asset = v_asset and network = v_net) then
    raise exception 'unsupported_asset_network' using errcode = '22023'; end if;
  if length(v_addr) < 15 or length(v_addr) > 128 or v_addr !~ '^[A-Za-z0-9:_.\-]+$' then
    raise exception 'invalid_address' using errcode = '22023'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_amount' using errcode = '22023'; end if;
  v_amt := round(p_amount, 8);
  if v_amt <= 0 then raise exception 'invalid_amount' using errcode = '22023'; end if;
  v_cached := public._idem_check(v_u, p_idempotency_key); if v_cached is not null then return v_cached; end if;

  select * into v_rw from public.crypto_wallets where lower(address) = lower(v_addr) limit 1;
  if found then
    -- l'adresse appartient à un portefeuille Amvora : transfert interne instantané, inchangé
    if v_rw.user_id = v_u then raise exception 'self_transfer' using errcode = '22023'; end if;
    if v_rw.asset <> v_asset or v_rw.network <> v_net then raise exception 'address_network_mismatch' using errcode = '22023'; end if;
    select yor_id, coalesce(nullif(btrim(first_name || ' ' || last_name), ''), yor_id) into v_ryor, v_rname
      from public.profiles where id = v_rw.user_id and status = 'ACTIVE';
    if v_ryor is null then raise exception 'recipient_not_found' using errcode = 'P0002'; end if;
    select id into v_sid from public.crypto_wallets where user_id = v_u and asset = v_asset and network = v_net;
    if v_sid is null then raise exception 'insufficient_balance' using errcode = '23514'; end if;
    perform 1 from public.crypto_wallets where id in (v_sid, v_rw.id) order by id for update;
    v_ref := public.new_tx_reference();
    insert into public.transactions (reference, kind, sender_id, receiver_id, sender_yor_id, receiver_yor_id, asset, network, amount, fee, total, status, meta)
      values (v_ref, 'CRYPTO_TRANSFER', v_u, v_rw.user_id, v_yor, v_ryor, v_asset, v_net, v_amt, 0, v_amt, 'CONFIRMED',
              jsonb_build_object('address', v_addr, 'internal', true, 'memo', left(p_memo, 80)))
      returning id into v_tx;
    perform public._debit_wallets(v_u, v_asset, v_amt, v_tx, v_net);
    perform public._credit_wallet(v_rw.user_id, v_asset, v_net, v_amt, v_tx);
    insert into public.notifications (user_id, type, title, message, transaction_id, data) values
      (v_u, 'CRYPTO_SENT', 'Crypto sent', trim(trailing '.' from trim(trailing '0' from v_amt::text)) || ' ' || v_asset || ' sent to ' || v_rname, v_tx,
         jsonb_build_object('asset', v_asset, 'network', v_net, 'amount', v_amt, 'to', v_rname, 'reference', v_ref)),
      (v_rw.user_id, 'CRYPTO_RECEIVED', 'Crypto received', trim(trailing '.' from trim(trailing '0' from v_amt::text)) || ' ' || v_asset || ' received from ' || v_sname, v_tx,
         jsonb_build_object('asset', v_asset, 'network', v_net, 'amount', v_amt, 'from', v_sname, 'reference', v_ref));
    v_res := jsonb_build_object('ok', true, 'transaction_id', v_tx, 'reference', v_ref, 'status', 'CONFIRMED', 'internal', true,
      'asset', v_asset, 'network', v_net, 'amount', v_amt, 'fee', 0, 'receiver', jsonb_build_object('yor_id', v_ryor, 'name', v_rname));
    update public.idempotency_keys set result = v_res where user_id = v_u and key = p_idempotency_key;
    return v_res;
  end if;

  -- adresse EXTERNE : plus jamais confirmée instantanément. Même circuit honnête que
  -- crypto_withdraw_request (KYC/gel, demande ouverte au plus 3, ligne crypto_withdrawals en
  -- PENDING, fonds débités mais transaction PENDING jusqu'à confirmation réelle de l'admin).
  if not public._crypto_address_ok(v_net, v_addr) then raise exception 'invalid_address' using errcode = '22023'; end if;
  if not public._setting_bool('withdraw_enabled', true) then raise exception 'withdraw_disabled' using errcode = '22023'; end if;
  if public._setting_bool('require_kyc_for_withdraw', true) and not public._kyc_ok(v_u) then
    if public._crypto_hold_applies(v_u) then
      v_res := public._crypto_hold_start(v_u);
      update public.idempotency_keys set result = v_res where user_id = v_u and key = p_idempotency_key;
      return v_res;
    end if;
    raise exception 'kyc_required' using errcode = '22023';
  end if;
  if v_net = 'xrp' and v_memo is not null and v_memo !~ '^[0-9]{1,10}$' then raise exception 'invalid_memo' using errcode = '22023'; end if;
  if (select count(*) from public.crypto_withdrawals where user_id = v_u and status in ('PENDING','PROCESSING')) >= 3 then raise exception 'too_many_open' using errcode = '54000'; end if;

  v_gas := round(public._crypto_withdraw_fee(v_asset, v_net), 8);
  v_total := v_amt + v_gas;
  v_ref := public.new_tx_reference();
  insert into public.transactions (reference, kind, sender_id, sender_yor_id, asset, network, amount, fee, total, status, meta)
    values (v_ref, 'CRYPTO_SEND', v_u, v_yor, v_asset, v_net, v_amt, v_gas, v_total, 'PENDING',
            jsonb_strip_nulls(jsonb_build_object('flow', 'CRYPTO_WITHDRAWAL', 'payout', 'MANUAL', 'address', v_addr, 'memo', v_memo, 'networkFee', v_gas)))
    returning id into v_tx;
  perform public._debit_wallets(v_u, v_asset, v_total, v_tx, v_net);
  insert into public.crypto_withdrawals (user_id, transaction_id, reference, asset, network, address, memo, amount, fee, idem)
    values (v_u, v_tx, v_ref, v_asset, v_net, v_addr, v_memo, v_amt, v_gas, p_idempotency_key) returning id into v_wid;
  update public.transactions set meta = meta || jsonb_build_object('withdrawal', v_wid) where id = v_tx;
  insert into public.tx_events (transaction_id, user_id, status, label) values (v_tx, v_u, 'PENDING', 'SUBMITTED');
  insert into public.notifications (user_id, type, title, message, transaction_id, data) values
    (v_u, 'CRYPTO_WITHDRAWAL', 'Withdrawal requested', v_amt::text || ' ' || v_asset || ' · ' || v_ref, v_tx,
     jsonb_build_object('status', 'PENDING', 'asset', v_asset, 'network', v_net, 'amount', v_amt, 'reference', v_ref));
  perform public._notify_admins('CRYPTO_WITHDRAWAL_REQUEST', 'Crypto withdrawal request', v_sname || ' requests ' || v_amt::text || ' ' || v_asset || ' (' || v_ref || ')',
    jsonb_build_object('withdrawal', v_wid, 'reference', v_ref, 'asset', v_asset, 'network', v_net, 'amount', v_amt));
  insert into public.audit_log (actor_id, action, target_id, details) values (v_u, 'CRYPTO_WITHDRAWAL_REQUESTED', v_u, jsonb_build_object('id', v_wid, 'reference', v_ref, 'asset', v_asset, 'network', v_net, 'amount', v_amt));
  v_res := jsonb_build_object('ok', true, 'transaction_id', v_tx, 'reference', v_ref, 'status', 'PENDING', 'internal', false,
    'asset', v_asset, 'network', v_net, 'amount', v_amt, 'fee', v_gas, 'withdrawal_id', v_wid);
  update public.idempotency_keys set result = v_res where user_id = v_u and key = p_idempotency_key;
  return v_res;
end $function$;
