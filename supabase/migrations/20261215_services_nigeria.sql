-- Amvora 20.1.1.30 — services du Nigeria (OPay, PalmPay, Paga, Moniepoint, Kuda, MTN MoMo, Airtel Money) + Zelle + MoneyGram, pays NG et US.
-- Même circuit que 20.1.1.19 (montant mis de côté, confirmé par l'administrateur seulement). Aucune donnée touchée : la contrainte est ÉLARGIE, deux fonctions
-- sont remplacées (anciennes versions sauvegardées dans function_backups, tag '20.1.1.30-before'). Retour arrière : 20261215_services_nigeria_rollback.sql.
insert into public.function_backups (tag, name, definition)
  select '20.1.1.30-before', p.proname, pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('service_request_create', '_service_name');

alter table public.service_requests drop constraint service_requests_service_check;
alter table public.service_requests add constraint service_requests_service_check check (service in
  ('OOREDOO','OMANTEL','AWASR','ORANGE_MONEY','WAVE','LIKECARD','OPAY','PALMPAY','PAGA','MONIEPOINT','KUDA','MTN_MOMO','AIRTEL_MONEY','ZELLE','MONEYGRAM'));

create or replace function public._service_name(p_service text) returns text
language sql immutable set search_path = '' as $$
  select case p_service when 'OOREDOO' then 'Ooredoo' when 'OMANTEL' then 'Omantel' when 'AWASR' then 'Awasr'
                        when 'ORANGE_MONEY' then 'Orange Money' when 'WAVE' then 'Wave' when 'LIKECARD' then 'Likecard'
                        when 'OPAY' then 'OPay' when 'PALMPAY' then 'PalmPay' when 'PAGA' then 'Paga' when 'MONIEPOINT' then 'Moniepoint' when 'KUDA' then 'Kuda'
                        when 'MTN_MOMO' then 'MTN MoMo' when 'AIRTEL_MONEY' then 'Airtel Money' when 'ZELLE' then 'Zelle' when 'MONEYGRAM' then 'MoneyGram' else p_service end
$$;

create or replace function public.service_request_create(p_service text, p_target text, p_amount numeric, p_country text, p_recipient text, p_detail text, p_key text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_svc text := upper(btrim(coalesce(p_service, '')));
  v_kind text; v_target text; v_country text := nullif(upper(btrim(coalesce(p_country, ''))), '');
  v_rec text := nullif(left(btrim(coalesce(p_recipient, '')), 80), '');
  v_det text := nullif(left(btrim(coalesce(p_detail, '')), 60), '');
  v_d text := regexp_replace(coalesce(p_target, ''), '[^0-9]', '', 'g');
  v_dial text; v_len int; v_amt numeric(12,3); v_avail numeric; v_id uuid; v_ref text; v_who text; ex public.service_requests;
begin
  if v_uid is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if p_key is null or length(p_key) < 8 then raise exception 'idempotency_key_required' using errcode = '22023'; end if;
  select * into ex from public.service_requests where user_id = v_uid and idem = p_key;
  if ex.id is not null then return jsonb_build_object('ok', true, 'id', ex.id, 'reference', ex.reference, 'replayed', true); end if;
  if not public._setting_bool('services_enabled', true) then raise exception 'services_disabled' using errcode = '22023'; end if;
  if public._setting_bool('require_kyc_for_services', false) and not public._kyc_ok(v_uid) then raise exception 'kyc_required' using errcode = '22023'; end if;
  v_kind := case v_svc when 'OOREDOO' then 'BILL' when 'OMANTEL' then 'BILL' when 'AWASR' then 'BILL'
                       when 'ORANGE_MONEY' then 'MOBILE_MONEY' when 'WAVE' then 'MOBILE_MONEY'
                       when 'OPAY' then 'MOBILE_MONEY' when 'PALMPAY' then 'MOBILE_MONEY' when 'PAGA' then 'MOBILE_MONEY' when 'MONIEPOINT' then 'MOBILE_MONEY'
                       when 'KUDA' then 'MOBILE_MONEY' when 'MTN_MOMO' then 'MOBILE_MONEY' when 'AIRTEL_MONEY' then 'MOBILE_MONEY'
                       when 'ZELLE' then 'MOBILE_MONEY' when 'MONEYGRAM' then 'MOBILE_MONEY' when 'LIKECARD' then 'GIFT_CARD' end;
  if v_kind is null then raise exception 'invalid_service' using errcode = '22023'; end if;

  if v_kind = 'BILL' then
    if v_d ~ '^00968[79][0-9]{7}$' then v_d := substr(v_d, 3); end if;
    if v_d ~ '^[79][0-9]{7}$' then v_d := '968' || v_d; end if;
    if v_d ~ '^968[79][0-9]{7}$' then v_target := v_d;
    elsif v_svc = 'AWASR' and btrim(coalesce(p_target, '')) ~ '^[0-9A-Za-z-]{6,20}$' then v_target := upper(btrim(p_target));   -- Awasr : référence de compte
    else raise exception 'invalid_phone' using errcode = '22023'; end if;
  elsif v_kind = 'MOBILE_MONEY' then
    select x.dial, x.len into v_dial, v_len from (values ('CI','225',10), ('SN','221',9), ('ML','223',8), ('NG','234',10), ('US','1',10)) as x(iso, dial, len) where x.iso = v_country;
    if v_dial is null then raise exception 'invalid_country' using errcode = '22023'; end if;
    if v_country = 'NG' and v_d ~ '^0[0-9]{10}$' then v_d := substr(v_d, 2); end if;                -- Nigeria : 0803… = 803…
    if left(v_d, length(v_dial)) = v_dial and length(v_d) = length(v_dial) + v_len then v_d := substr(v_d, length(v_dial) + 1); end if;
    if length(v_d) <> v_len then raise exception 'invalid_phone' using errcode = '22023'; end if;
    v_target := v_dial || v_d;
  else                                                                           -- carte cadeau : le nom de la carte est obligatoire
    if v_det is null or length(v_det) < 3 then raise exception 'invalid_card' using errcode = '22023'; end if;
    v_target := null; v_country := null; v_rec := null;
  end if;
  if v_kind <> 'MOBILE_MONEY' then v_country := null; end if;
  if v_kind <> 'GIFT_CARD' then v_det := null; end if;

  v_amt := round(coalesce(p_amount, 0), 3);
  if v_amt < public._setting_num('service_min', 1) or v_amt > public._setting_num('service_max', 500) then raise exception 'amount_out_of_range' using errcode = '22023'; end if;
  if (select count(*) from public.service_requests where user_id = v_uid and status = 'PENDING') >= 5 then raise exception 'too_many_open' using errcode = '54000'; end if;

  select available_balance into v_avail from public.accounts where user_id = v_uid and currency = 'OMR' for update;
  if coalesce(v_avail, 0) < v_amt then raise exception 'insufficient_balance' using errcode = '23514'; end if;
  update public.accounts set available_balance = available_balance - v_amt, reserved_balance = reserved_balance + v_amt, updated_at = now() where user_id = v_uid and currency = 'OMR';

  v_ref := 'SV-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.service_requests (reference, user_id, service, kind, target, recipient, country, detail, amount, idem)
    values (v_ref, v_uid, v_svc, v_kind, v_target, v_rec, v_country, v_det, v_amt, p_key) returning id into v_id;
  select coalesce(nullif(btrim(first_name || ' ' || last_name), ''), yor_id) into v_who from public.profiles where id = v_uid;
  perform public._notify_admins('SERVICE_REQUEST', 'Service request', v_who || ' requests ' || public._service_name(v_svc) || ' ' || v_amt::text || ' OMR (' || v_ref || ')',
    jsonb_build_object('request', v_id, 'reference', v_ref, 'service', v_svc, 'amount', v_amt, 'currency', 'OMR', 'from', v_who));
  insert into public.audit_log (actor_id, action, target_id, details)
    values (v_uid, 'SERVICE_REQUESTED', v_uid, jsonb_build_object('id', v_id, 'reference', v_ref, 'service', v_svc, 'amount', v_amt));
  return jsonb_build_object('ok', true, 'id', v_id, 'reference', v_ref);
end $$;
