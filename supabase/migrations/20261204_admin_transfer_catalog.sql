-- DYT 19.4.0 — transfert d'argent par l'administrateur : pays et services (banques, portefeuilles mobiles) du catalogue
-- La fonction admin_transfer_send (créée le 02/12, réservée à is_admin(), confirmée tout de suite, l'application ne déplace pas l'argent) reçoit deux paramètres en plus :
--   p_country : pays du bénéficiaire (code ISO du catalogue, « OM » par défaut) ; p_service : identifiant du service choisi dans le catalogue (facultatif).
--   Les contrôles de format deviennent ceux du pays : numéro omanais strict pour OM, 6 à 14 chiffres ailleurs ; compte = IBAN (2 lettres + 13 à 32 signes) ou 6 à 20 chiffres.
-- L'ancienne signature (8 paramètres) est retirée au profit de la nouvelle : c'est une fonction sans donnée, créée la veille, remplacée telle quelle dans le même fichier. Retour arrière : _rollback.sql

create or replace function public.admin_transfer_send(
  p_channel text, p_bank text, p_account text, p_phone text, p_recipient text,
  p_amount numeric, p_tid text default null, p_idempotency_key text default null,
  p_country text default 'OM', p_service text default null)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_admin uuid := (select auth.uid());
  v_ch text := upper(btrim(coalesce(p_channel, '')));
  v_cc text := upper(btrim(coalesce(p_country, 'OM')));
  v_svc text := nullif(lower(btrim(coalesce(p_service, ''))), '');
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
  if v_cc not in ('OM','AE','SA','QA','KW','BH','ML','CI','SN','MA','EG','IN','PK','BD') then raise exception 'invalid_country' using errcode = '22023'; end if;
  if v_svc is not null and v_svc !~ '^[a-z]{2}-[a-z0-9-]{2,30}$' then raise exception 'invalid_service' using errcode = '22023'; end if;
  if length(v_name) < 2 then raise exception 'missing_field:recipient' using errcode = '22023'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_amount' using errcode = '22023'; end if;
  v_amt := round(p_amount, 3);
  if v_amt > 3000 then raise exception 'limit_per_transaction' using errcode = '22023'; end if;
  if v_ch = 'BANK' then
    if length(v_bank) < 2 then raise exception 'missing_field:bank' using errcode = '22023'; end if;
    if v_acc !~ '^[A-Z]{2}[0-9A-Z]{13,32}$' and v_acc !~ '^[0-9]{6,20}$' then raise exception 'invalid_account' using errcode = '22023'; end if;
    v_to := v_acc;
  else
    if v_cc = 'OM' then
      if v_digits ~ '^00968[79][0-9]{7}$' then v_digits := substr(v_digits, 3); end if;
      if v_digits ~ '^[79][0-9]{7}$' then v_digits := '968' || v_digits; end if;
      if v_digits !~ '^968[79][0-9]{7}$' then raise exception 'invalid_phone' using errcode = '22023'; end if;
    else
      if v_digits !~ '^[0-9]{6,14}$' then raise exception 'invalid_phone' using errcode = '22023'; end if;
    end if;
    v_to := v_digits;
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
    jsonb_build_object('confirm', 'DIRECT', 'confirmedAt', v_at, 'flow', 'ADMIN_DIRECT', 'channel', v_ch, 'country', v_cc, 'service', v_svc,
      'recipientName', v_name, 'bankName', nullif(left(v_bank, 80), ''), 'accountMask', case when v_ch = 'BANK' then '••••' || right(v_acc, 4) else null end,
      'phone', case when v_ch = 'NUMBER' then v_digits else null end, 'tid', nullif(v_tid, ''), 'destinationCurrency', 'OMR'))
  returning id into v_tx;
  insert into public.tx_events (transaction_id, user_id, status, label) values (v_tx, v_admin, 'CONFIRMED', 'ADMIN_DIRECT');
  insert into public.notifications (user_id, type, title, message, transaction_id, data)
    values (v_admin, 'TRANSFER_CONFIRMED', 'Transfert confirmé', to_char(v_amt, 'FM999990.000') || ' OMR → ' || v_name || ' · ' || v_ref, v_tx,
      jsonb_build_object('reference', v_ref, 'amount', v_amt, 'currency', 'OMR', 'channel', v_ch, 'country', v_cc, 'confirmedAt', v_at));
  insert into public.audit_log (actor_id, action, target_id, details)
    values (v_admin, 'TRANSFER_SENT', v_admin, jsonb_build_object('transaction', v_tx, 'reference', v_ref, 'amount', v_amt, 'channel', v_ch, 'country', v_cc, 'service', v_svc, 'to', v_to, 'tid', nullif(v_tid, '')));
  v_result := jsonb_build_object('ok', true, 'transaction_id', v_tx, 'reference', v_ref, 'status', 'CONFIRMED', 'channel', v_ch, 'country', v_cc,
    'amount', v_amt, 'recipient', v_name, 'confirmed_at', v_at);
  update public.idempotency_keys set result = v_result where user_id = v_admin and key = p_idempotency_key;
  return v_result;
end $function$;

revoke all on function public.admin_transfer_send(text, text, text, text, text, numeric, text, text, text, text) from public, anon;
grant execute on function public.admin_transfer_send(text, text, text, text, text, numeric, text, text, text, text) to authenticated;
drop function if exists public.admin_transfer_send(text, text, text, text, text, numeric, text, text);
