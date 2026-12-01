-- DYT 19.5.1 — factures payées dès la saisie par l'administrateur (plus d'étape de confirmation, décision du propriétaire, 01/12/2026).
-- L'administrateur saisit la facture, elle est débitée de son solde OMR et enregistrée PAID tout de suite.
-- Le même chemin qu'un transfert par numéro : e-mail à l'administrateur (trg_tx_confirmed_sender_email) et SMS au numéro du
-- destinataire (trg_transfer_sms → credit-topup, branche transfer). Pour que le SMS parte, la transaction garde flow ADMIN_DIRECT
-- + channel NUMBER + phone ; la référence et l'opérateur sont ajoutés dans meta.
-- Retour arrière : 20261207_admin_bill_auto_pay_rollback.sql (remet la version 20261206 de admin_bill_create / admin_bill_confirm).

create or replace function public.admin_bill_confirm(p_id uuid)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  v_admin uuid := (select auth.uid());
  b public.admin_bills; v_bal numeric; v_yor text; v_tx uuid; v_ref text := public.new_tx_reference(); v_at timestamptz := clock_timestamp();
begin
  if v_admin is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into b from public.admin_bills where id = p_id for update;
  if b.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if b.status = 'PAID' then return to_jsonb(b); end if;
  if b.status <> 'PENDING' then raise exception 'invalid_state' using errcode = '22023'; end if;
  select available_balance into v_bal from public.accounts where user_id = v_admin and currency = 'OMR' for update;
  if v_bal is null or v_bal < b.amount then raise exception 'insufficient_balance' using errcode = '23514'; end if;
  select yor_id into v_yor from public.profiles where id = v_admin;
  insert into public.transactions (reference, kind, sender_id, receiver_id, sender_yor_id, receiver_yor_id, asset, amount, fee, total, note, status, confirmed_at, meta)
    values (v_ref, 'FIAT_EXTERNAL', v_admin, v_admin, v_yor, v_yor, 'OMR', b.amount, 0, b.amount,
      left('Facture ' || b.operator || ' ' || b.phone, 140), 'CONFIRMED', v_at,
      jsonb_build_object('confirm', 'DIRECT', 'confirmedAt', v_at, 'flow', 'ADMIN_DIRECT', 'channel', 'NUMBER',
        'recipientName', 'Facture ' || b.operator, 'phone', b.phone, 'bankName', b.operator, 'operator', b.operator,
        'billReference', b.reference, 'destinationCurrency', 'OMR'))
    returning id into v_tx;
  perform public._debit_account(v_admin, 'OMR', b.amount, v_tx);
  insert into public.tx_events (transaction_id, user_id, status, label) values (v_tx, v_admin, 'CONFIRMED', 'ADMIN_BILL');
  update public.admin_bills set status = 'PAID', paid_at = v_at, paid_by = v_admin, transaction_id = v_tx where id = b.id returning * into b;
  insert into public.audit_log (actor_id, action, target_id, details)
    values (v_admin, 'ADMIN_BILL_PAID', v_admin, jsonb_build_object('bill', b.id, 'reference', b.reference, 'transaction', v_tx, 'operator', b.operator, 'amount', b.amount));
  return to_jsonb(b);
end $function$;

create or replace function public.admin_bill_create(p_operator text, p_phone text, p_amount numeric, p_idempotency_key text)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  v_admin uuid := (select auth.uid());
  v_op text := upper(btrim(coalesce(p_operator, '')));
  v_digits text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_amt numeric(12,3); v_row public.admin_bills;
begin
  if v_admin is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_idempotency_key is null or length(p_idempotency_key) < 8 then raise exception 'idempotency_key_required' using errcode = '22023'; end if;
  if v_op not in ('OMANTEL', 'OOREDOO', 'VODAFONE') then raise exception 'invalid_operator' using errcode = '22023'; end if;
  if v_digits ~ '^00968[79][0-9]{7}$' then v_digits := substr(v_digits, 3); end if;
  if v_digits ~ '^[79][0-9]{7}$' then v_digits := '968' || v_digits; end if;
  if v_digits !~ '^968[79][0-9]{7}$' then raise exception 'invalid_phone' using errcode = '22023'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_amount' using errcode = '22023'; end if;
  v_amt := round(p_amount, 3);
  select * into v_row from public.admin_bills where created_by = v_admin and idempotency_key = p_idempotency_key;
  if found then return to_jsonb(v_row); end if;
  insert into public.admin_bills (operator, phone, amount, idempotency_key, created_by)
    values (v_op, v_digits, v_amt, p_idempotency_key, v_admin) returning * into v_row;
  insert into public.audit_log (actor_id, action, target_id, details)
    values (v_admin, 'ADMIN_BILL_CREATED', v_admin, jsonb_build_object('bill', v_row.id, 'reference', v_row.reference, 'operator', v_op, 'amount', v_amt));
  -- payée tout de suite : débit, transaction confirmée, e-mail et SMS partent avec l'enregistrement
  return public.admin_bill_confirm(v_row.id);
end $function$;

-- le SMS du destinataire est aussi attaché aux factures (même champ meta.sms, flow ADMIN_DIRECT)
revoke all on function public.admin_bill_confirm(uuid) from public, anon;
grant execute on function public.admin_bill_confirm(uuid) to authenticated;
revoke all on function public.admin_bill_create(text, text, numeric, text) from public, anon;
grant execute on function public.admin_bill_create(text, text, numeric, text) to authenticated;
