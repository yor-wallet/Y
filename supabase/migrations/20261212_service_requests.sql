-- 20.1.1.19 — Services : factures Ooredoo / Omantel / Awasr, argent mobile Orange Money / Wave, cartes cadeaux Likecard.
-- Circuit calqué sur le retrait bancaire (withdraw_request / admin_withdrawal_*) : la personne envoie une demande, son montant est
-- RÉSERVÉ sur son solde OMR, l'administrateur paie hors de l'application puis CONFIRME ou REFUSE (un seul bouton, une seule décision).
-- L'application n'envoie rien à l'opérateur : « Confirmé » n'existe que si l'administrateur l'a décidé.
-- Rien n'est supprimé, aucune fonction existante n'est remplacée (aucune sauvegarde function_backups nécessaire).
-- Retour arrière : 20261212_service_requests_rollback.sql (retire l'accès aux fonctions ; la table et ses lignes sont conservées).

create table if not exists public.service_requests (
  id          uuid primary key default gen_random_uuid(),
  reference   text not null unique,
  user_id     uuid not null references public.profiles(id),
  service     text not null check (service in ('OOREDOO','OMANTEL','AWASR','ORANGE_MONEY','WAVE','LIKECARD')),
  kind        text not null check (kind in ('BILL','MOBILE_MONEY','GIFT_CARD')),
  target      text,
  recipient   text,
  country     text,
  detail      text,
  amount      numeric(12,3) not null check (amount > 0),
  currency    text not null default 'OMR',
  status      text not null default 'PENDING' check (status in ('PENDING','CONFIRMED','REFUSED','CANCELLED')),
  admin_note  text,
  ext_ref     text,
  decided_by  uuid,
  decided_at  timestamptz,
  tx_id       uuid,
  idem        text not null,
  created_at  timestamptz not null default now(),
  unique (user_id, idem)
);
create index if not exists service_requests_user_idx   on public.service_requests (user_id, created_at desc);
create index if not exists service_requests_status_idx on public.service_requests (status, created_at desc);
alter table public.service_requests enable row level security;      -- aucune policy : invisible par l'API, seules les fonctions ci-dessous y accèdent
revoke all on public.service_requests from anon, authenticated;

create or replace function public._service_name(p_service text) returns text
language sql immutable set search_path = '' as $$
  select case p_service when 'OOREDOO' then 'Ooredoo' when 'OMANTEL' then 'Omantel' when 'AWASR' then 'Awasr'
                        when 'ORANGE_MONEY' then 'Orange Money' when 'WAVE' then 'Wave' when 'LIKECARD' then 'Likecard' else p_service end
$$;

-- 1) la personne envoie sa demande : le montant passe de « disponible » à « réservé » ----------------------------------------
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
                       when 'ORANGE_MONEY' then 'MOBILE_MONEY' when 'WAVE' then 'MOBILE_MONEY' when 'LIKECARD' then 'GIFT_CARD' end;
  if v_kind is null then raise exception 'invalid_service' using errcode = '22023'; end if;

  if v_kind = 'BILL' then
    if v_d ~ '^00968[79][0-9]{7}$' then v_d := substr(v_d, 3); end if;
    if v_d ~ '^[79][0-9]{7}$' then v_d := '968' || v_d; end if;
    if v_d ~ '^968[79][0-9]{7}$' then v_target := v_d;
    elsif v_svc = 'AWASR' and btrim(coalesce(p_target, '')) ~ '^[0-9A-Za-z-]{6,20}$' then v_target := upper(btrim(p_target));   -- Awasr : référence de compte
    else raise exception 'invalid_phone' using errcode = '22023'; end if;
  elsif v_kind = 'MOBILE_MONEY' then
    select x.dial, x.len into v_dial, v_len from (values ('CI','225',10), ('SN','221',9), ('ML','223',8)) as x(iso, dial, len) where x.iso = v_country;
    if v_dial is null then raise exception 'invalid_country' using errcode = '22023'; end if;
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

-- 2) la personne annule sa demande tant qu'elle est « en cours » : le montant revient sur son solde ------------------------------
create or replace function public.service_request_cancel(p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); r public.service_requests;
begin
  if v_uid is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  select * into r from public.service_requests where id = p_id and user_id = v_uid for update;
  if r.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if r.status <> 'PENDING' then raise exception 'invalid_state' using errcode = '22023'; end if;
  update public.accounts set available_balance = available_balance + r.amount, reserved_balance = greatest(reserved_balance - r.amount, 0), updated_at = now() where user_id = r.user_id and currency = r.currency;
  update public.service_requests set status = 'CANCELLED', decided_by = v_uid, decided_at = now() where id = r.id;
  insert into public.audit_log (actor_id, action, target_id, details) values (v_uid, 'SERVICE_CANCELLED', v_uid, jsonb_build_object('id', r.id, 'reference', r.reference));
  return jsonb_build_object('ok', true);
end $$;

-- 3) ses demandes (le message de l'administrateur n'est montré qu'une fois la décision prise) -------------------------------------
create or replace function public.service_request_list(p_limit integer default 50)
returns table(id uuid, reference text, service text, kind text, target text, recipient text, country text, detail text, amount numeric, currency text, status text, admin_note text, created_at timestamptz, decided_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.id, s.reference, s.service, s.kind, s.target, s.recipient, s.country, s.detail, s.amount, s.currency, s.status,
         case when s.status in ('CONFIRMED','REFUSED') then s.admin_note end, s.created_at, s.decided_at
  from public.service_requests s where s.user_id = (select auth.uid())
  order by s.created_at desc limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;

-- 4) administrateur : la file des demandes ----------------------------------------------------------------------------------
create or replace function public.admin_service_list(p_status text default null, p_limit integer default 100)
returns table(id uuid, user_id uuid, yor_id text, full_name text, phone text, reference text, service text, kind text, target text, recipient text, country text, detail text, amount numeric, currency text, status text, admin_note text, ext_ref text, created_at timestamptz, decided_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query select s.id, s.user_id, p.yor_id, nullif(btrim(p.first_name || ' ' || p.last_name), ''), p.phone, s.reference, s.service, s.kind, s.target, s.recipient, s.country, s.detail,
      s.amount, s.currency, s.status, s.admin_note, s.ext_ref, s.created_at, s.decided_at
    from public.service_requests s join public.profiles p on p.id = s.user_id
    where p_status is null or s.status = upper(p_status)
    order by (s.status = 'PENDING') desc, s.created_at desc limit least(greatest(coalesce(p_limit, 100), 1), 300);
end $$;

-- 5) administrateur : Confirmer (le montant réservé est débité, l'opération apparaît dans l'historique) ou Refuser (le montant revient) --
create or replace function public.admin_service_decide(p_id uuid, p_confirm boolean, p_note text default null, p_ext_ref text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := (select auth.uid()); r public.service_requests; v_tx uuid; v_txref text; v_yor text; v_bal numeric;
  v_note text := nullif(left(btrim(coalesce(p_note, '')), 300), ''); v_ext text := nullif(left(btrim(coalesce(p_ext_ref, '')), 60), '');
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into r from public.service_requests where id = p_id for update;
  if r.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if r.status <> 'PENDING' then raise exception 'invalid_state' using errcode = '22023'; end if;
  if p_confirm then
    select yor_id into v_yor from public.profiles where id = r.user_id;
    v_txref := public.new_tx_reference();
    insert into public.transactions (reference, kind, sender_id, sender_yor_id, asset, amount, fee, total, status, note, meta)
      values (v_txref, 'FIAT_EXTERNAL', r.user_id, v_yor, 'OMR', r.amount, 0, r.amount, 'CONFIRMED', 'Service payment',
        jsonb_strip_nulls(jsonb_build_object('flow', 'SERVICE', 'service', r.service, 'serviceKind', r.kind, 'serviceName', public._service_name(r.service), 'operator', r.service,
          'phone', case when r.target ~ '^[0-9]+$' and (r.kind = 'MOBILE_MONEY' or r.target ~ '^968[79][0-9]{7}$') then r.target end,
          'accountRef', case when r.kind = 'BILL' and r.target !~ '^968[79][0-9]{7}$' then r.target end,
          'recipientName', r.recipient, 'country', r.country, 'detail', r.detail, 'serviceRequest', r.id, 'requestReference', r.reference, 'extRef', v_ext)))
      returning id into v_tx;
    update public.accounts set balance = balance - r.amount, reserved_balance = greatest(reserved_balance - r.amount, 0), updated_at = now() where user_id = r.user_id and currency = r.currency returning balance into v_bal;
    insert into public.ledger_entries (transaction_id, user_id, asset, delta, balance_after) values (v_tx, r.user_id, r.currency, -r.amount, v_bal);
    update public.service_requests set status = 'CONFIRMED', decided_by = v_admin, decided_at = now(), admin_note = v_note, ext_ref = v_ext, tx_id = v_tx where id = r.id;
    insert into public.notifications (user_id, type, title, message, transaction_id, data) values (r.user_id, 'SERVICE_DECISION', 'Service confirmed', public._service_name(r.service) || ' ' || r.amount::text || ' OMR (' || r.reference || ')', v_tx,
      jsonb_build_object('status', 'CONFIRMED', 'request', r.id, 'reference', r.reference, 'service', r.service, 'amount', r.amount, 'currency', 'OMR'));
  else
    if v_note is null or length(v_note) < 3 then raise exception 'reason_required' using errcode = '22023'; end if;
    update public.accounts set available_balance = available_balance + r.amount, reserved_balance = greatest(reserved_balance - r.amount, 0), updated_at = now() where user_id = r.user_id and currency = r.currency;
    update public.service_requests set status = 'REFUSED', decided_by = v_admin, decided_at = now(), admin_note = v_note where id = r.id;
    insert into public.notifications (user_id, type, title, message, data) values (r.user_id, 'SERVICE_DECISION', 'Service refused', left(v_note, 200),
      jsonb_build_object('status', 'REFUSED', 'request', r.id, 'reference', r.reference, 'service', r.service, 'amount', r.amount, 'currency', 'OMR', 'reason', v_note));
  end if;
  insert into public.audit_log (actor_id, action, target_id, details)
    values (v_admin, case when p_confirm then 'SERVICE_CONFIRMED' else 'SERVICE_REFUSED' end, r.user_id, jsonb_build_object('id', r.id, 'reference', r.reference, 'service', r.service, 'amount', r.amount));
  return jsonb_build_object('ok', true, 'reference', coalesce(v_txref, r.reference));
end $$;

revoke all on function public._service_name(text) from public, anon, authenticated;
revoke all on function public.service_request_create(text, text, numeric, text, text, text, text), public.service_request_cancel(uuid), public.service_request_list(integer),
  public.admin_service_list(text, integer), public.admin_service_decide(uuid, boolean, text, text) from public, anon;
grant execute on function public.service_request_create(text, text, numeric, text, text, text, text), public.service_request_cancel(uuid), public.service_request_list(integer),
  public.admin_service_list(text, integer), public.admin_service_decide(uuid, boolean, text, text) to authenticated;
