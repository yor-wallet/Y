-- DYT 19.3.4 — transfert d'argent par l'administrateur (banque ou numéro), CONFIRMÉ tout de suite (décision du propriétaire, 30/11/2026)
-- Circuit : l'administrateur saisit le canal (banque ou numéro), le compte ou le numéro, le nom du bénéficiaire et le montant, puis « Transférer ».
-- L'opération est enregistrée CONFIRMÉE à l'instant (comme le transfert de crédit). L'application NE DÉPLACE PAS l'argent : l'administrateur l'a envoyé lui-même.
-- Ne passe PAS par bank_send / fiat_send_external / intl_send (ces circuits-là mettent les opérations « en cours » et lancent une simulation de démonstration).
-- Ajout seulement : une fonction. Aucune donnée existante touchée, aucun DROP.
-- Retour arrière : 20261202_admin_transfer_send_rollback.sql

create or replace function public.admin_transfer_send(
  p_channel text, p_bank text, p_account text, p_phone text, p_recipient text,
  p_amount numeric, p_tid text default null, p_idempotency_key text default null)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_admin uuid := (select auth.uid());
  v_ch text := upper(btrim(coalesce(p_channel, '')));
  v_bank text := btrim(coalesce(p_bank, ''));
  v_acc text := upper(regexp_replace(coalesce(p_account, ''), '[\s+-]', '', 'g'));
  v_digits text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_name text := left(btrim(coalesce(p_recipient, '')), 80);
  v_tid text := btrim(coalesce(p_tid, ''));
  v_amt numeric(12,3); v_yor text; v_tx uuid; v_ref text; v_at timestamptz := clock_timestamp();
  v_cached jsonb; v_rows int; v_result jsonb; v_to text;
begin
  if v_admin is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_idempotency_key is null or length(p_idempotency_key) < 8 then raise exception 'idempotency_key_required' using errcode = '22023'; end if;
  if v_ch not in ('BANK', 'NUMBER') then raise exception 'invalid_channel' using errcode = '22023'; end if;
  if length(v_name) < 2 then raise exception 'missing_field:recipient' using errcode = '22023'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_amount' using errcode = '22023'; end if;
  v_amt := round(p_amount, 3);
  if v_amt > 3000 then raise exception 'limit_per_transaction' using errcode = '22023'; end if;
  if v_ch = 'BANK' then
    if length(v_bank) < 2 then raise exception 'missing_field:bank' using errcode = '22023'; end if;
    if v_acc !~ '^OM[0-9]{21}$' and v_acc !~ '^[0-9]{6,20}$' then raise exception 'invalid_account' using errcode = '22023'; end if;
    v_to := v_acc;
  else
    if v_digits ~ '^00968[79][0-9]{7}$' then v_digits := substr(v_digits, 3); end if;
    if v_digits ~ '^[79][0-9]{7}$' then v_digits := '968' || v_digits; end if;
    if v_digits !~ '^968[79][0-9]{7}$' then raise exception 'invalid_phone' using errcode = '22023'; end if;
    v_bank := ''; v_to := v_digits;
  end if;
  if v_tid <> '' and v_tid !~ '^[0-9A-Za-z._-]{4,32}$' then raise exception 'invalid_tid' using errcode = '22023'; end if;

  insert into public.idempotency_keys (user_id, key) values (v_admin, p_idempotency_key) on conflict do nothing;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    select result into v_cached from public.idempotency_keys where user_id = v_admin and key = p_idempotency_key;
    return v_cached;
  end if;

  select yor_id into v_yor from public.profiles where id = v_admin;
  v_ref := public.new_tx_reference();
  insert into public.transactions (reference, kind, sender_id, receiver_id, sender_yor_id, receiver_yor_id, asset, amount, fee, total, note, status, confirmed_at, meta)
  values (v_ref, 'FIAT_EXTERNAL', v_admin, v_admin, v_yor, v_yor, 'OMR', v_amt, 0, v_amt,
    left('Transfer ' || v_name || ' · ' || case when v_ch = 'BANK' then v_bank else v_digits end, 140), 'CONFIRMED', v_at,
    jsonb_build_object('confirm', 'DIRECT', 'confirmedAt', v_at, 'flow', 'ADMIN_DIRECT', 'channel', v_ch,
      'recipientName', v_name, 'bankName', nullif(left(v_bank, 80), ''), 'accountMask', case when v_ch = 'BANK' then '••••' || right(v_acc, 4) else null end,
      'phone', case when v_ch = 'NUMBER' then v_digits else null end, 'tid', nullif(v_tid, ''), 'destinationCurrency', 'OMR'))
  returning id into v_tx;
  insert into public.tx_events (transaction_id, user_id, status, label) values (v_tx, v_admin, 'CONFIRMED', 'ADMIN_DIRECT');
  insert into public.notifications (user_id, type, title, message, transaction_id, data)
    values (v_admin, 'TRANSFER_CONFIRMED', 'Transfert confirmé', to_char(v_amt, 'FM999990.000') || ' OMR → ' || v_name || ' · ' || v_ref, v_tx,
      jsonb_build_object('reference', v_ref, 'amount', v_amt, 'currency', 'OMR', 'channel', v_ch, 'confirmedAt', v_at));
  insert into public.audit_log (actor_id, action, target_id, details)
    values (v_admin, 'TRANSFER_SENT', v_admin, jsonb_build_object('transaction', v_tx, 'reference', v_ref, 'amount', v_amt, 'channel', v_ch, 'to', v_to, 'tid', nullif(v_tid, '')));
  v_result := jsonb_build_object('ok', true, 'transaction_id', v_tx, 'reference', v_ref, 'status', 'CONFIRMED', 'channel', v_ch,
    'amount', v_amt, 'recipient', v_name, 'confirmed_at', v_at);
  update public.idempotency_keys set result = v_result where user_id = v_admin and key = p_idempotency_key;
  return v_result;
end $function$;

revoke all on function public.admin_transfer_send(text, text, text, text, text, numeric, text, text) from public, anon;
grant execute on function public.admin_transfer_send(text, text, text, text, text, numeric, text, text) to authenticated;
