-- !!! BROUILLON — NON APPLIQUÉ, NON TESTÉ (19.2.0, en cours). Ne pas appliquer tel quel : le test de transaction annulée doit passer d abord, et admin_kyc_list sera remplacée par une nouvelle fonction admin_kyc_queue (plus de DROP). !!!
-- ============================================================================================================================
-- DYT 19.2.0 — « gel » INTERNE des retraits crypto des nouveaux comptes non vérifiés (décision du propriétaire, 29/11/2026)
--
--   1. Un compte créé à partir de crypto_hold_since (29/11/2026) et NON vérifié qui demande un retrait crypto vers une autre plateforme :
--      le retrait n'est pas créé (aucun solde ne bouge), un « gel » est enregistré une seule fois, un e-mail lui demande de confirmer
--      d'abord son identité. Il reçoit une réponse normale { ok:false, hold:true, opens_at } (jamais une erreur : l'enregistrement du gel et
--      de l'e-mail doit être conservé).
--   2. La vérification (3 pièces dans le dossier privé kyc-docs, kyc_submit) ne s'ouvre que 48 h après (crypto_hold_open_hours).
--   3. Un administrateur décide quand il veut ; le verdict n'est publié (statut, notification, e-mail) que 24 h au plus tôt après l'envoi
--      des pièces (crypto_hold_verdict_hours) : la décision est mise de côté dans kyc_scheduled (table sans aucune policy : invisible pour
--      l'utilisateur, même par l'API) et appliquée par la tâche planifiée « kyc-release » (chaque minute).
--   4. Tout est interne : aucune page publique ; seuls les administrateurs voient la file (admin_kyc_list).
--   Périmètre : uniquement le retrait crypto externe ; les comptes créés avant crypto_hold_since gardent le comportement actuel (kyc_required).
--   Réglages (app_settings, modifiables en SQL) : crypto_hold_enabled, crypto_hold_since, crypto_hold_open_hours, crypto_hold_verdict_hours.
--   Retour arrière : 20261129_crypto_hold_kyc_rollback.sql (fonctions restaurées depuis public.function_backups, tag '19.2.0-before').
-- ============================================================================================================================

-- 0. sauvegarde des fonctions remplacées
insert into public.function_backups (tag, name, definition)
select '19.2.0-before', p.oid::regprocedure::text, pg_get_functiondef(p.oid)
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('crypto_withdraw_request', 'crypto_withdraw_overview', 'kyc_submit', 'kyc_status', 'admin_kyc_decide', 'admin_kyc_list');

-- 1. réglages
insert into public.app_settings (key, value) values
  ('crypto_hold_enabled', 'true'::jsonb),
  ('crypto_hold_since', to_jsonb('2026-11-29T00:00:00+00:00'::text)),
  ('crypto_hold_open_hours', '48'::jsonb),
  ('crypto_hold_verdict_hours', '24'::jsonb)
on conflict (key) do nothing;

-- 2. tables internes (RLS activée, AUCUNE policy : lues et écrites seulement par les fonctions ci-dessous)
create table if not exists public.crypto_withdraw_holds (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  started_at timestamptz not null default now(),
  opens_at timestamptz not null,
  mail_queued_at timestamptz
);
alter table public.crypto_withdraw_holds enable row level security;
revoke all on public.crypto_withdraw_holds from anon, authenticated;

create table if not exists public.kyc_scheduled (
  submission_id uuid primary key references public.kyc_submissions(id) on delete cascade,
  approve boolean not null,
  reason text,
  reviewer uuid,
  release_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.kyc_scheduled enable row level security;
revoke all on public.kyc_scheduled from anon, authenticated;

-- 3. le gel s'applique-t-il à cette personne ? (compte récent, pas administrateur, pas vérifié)
create or replace function public._crypto_hold_applies(p_user uuid) returns boolean
language sql stable security definer set search_path to ''
as $function$
  select public._setting_bool('crypto_hold_enabled', true)
     and exists (select 1 from public.profiles p
                 where p.id = p_user and coalesce(p.role, 'user') <> 'admin'
                   and p.created_at >= coalesce((select (s.value #>> '{}')::timestamptz from public.app_settings s where s.key = 'crypto_hold_since'), 'infinity'::timestamptz))
     and not public._kyc_ok(p_user);
$function$;

-- 4. démarre le gel (une seule fois par personne : une seule ligne, un seul e-mail) et répond sans erreur
create or replace function public._crypto_hold_start(p_user uuid) returns jsonb
language plpgsql security definer set search_path to ''
as $function$
declare h public.crypto_withdraw_holds; v_hours int := greatest(coalesce(public._setting_num('crypto_hold_open_hours', 48), 48), 0)::int;
begin
  insert into public.crypto_withdraw_holds (user_id, opens_at) values (p_user, now() + make_interval(hours => v_hours))
    on conflict (user_id) do nothing returning * into h;
  if h.user_id is not null then
    perform public._enqueue_email(p_user, 'KYC_HOLD', p_user::text, jsonb_build_object('opens_at', h.opens_at, 'started_at', h.started_at));
    update public.crypto_withdraw_holds set mail_queued_at = now() where user_id = p_user;
    insert into public.audit_log (actor_id, action, target_id, details) values (p_user, 'CRYPTO_HOLD_STARTED', p_user, jsonb_build_object('opens_at', h.opens_at));
  else
    select * into h from public.crypto_withdraw_holds where user_id = p_user;
  end if;
  return jsonb_build_object('ok', false, 'hold', true, 'started_at', h.started_at, 'opens_at', h.opens_at);
end $function$;

-- 5. crypto_withdraw_request : seule la ligne « kyc_required » change
create or replace function public.crypto_withdraw_request(p_asset text, p_network text, p_address text, p_memo text, p_amount numeric, p_idempotency_key text, p_pin_grant uuid default null::uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_u uuid := (select auth.uid()); v_asset text := upper(btrim(coalesce(p_asset, ''))); v_net text := lower(btrim(coalesce(p_network, '')));
  v_addr text := btrim(coalesce(p_address, '')); v_memo text := nullif(left(btrim(coalesce(p_memo, '')), 40), ''); v_amt numeric; v_fee numeric; v_total numeric;
  v_yor text; v_name text; ex public.crypto_withdrawals; v_id uuid; v_tx uuid; v_ref text;
begin
  if v_u is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if p_idempotency_key is null or length(p_idempotency_key) < 8 then raise exception 'idempotency_key_required' using errcode = '22023'; end if;
  select * into ex from public.crypto_withdrawals where user_id = v_u and idem = p_idempotency_key;
  if ex.id is not null then
    return jsonb_build_object('ok', true, 'id', ex.id, 'reference', ex.reference, 'status', ex.status, 'replayed', true, 'transaction_id', ex.transaction_id);
  end if;
  perform public._consume_grant(p_pin_grant);
  select yor_id, coalesce(nullif(btrim(first_name || ' ' || last_name), ''), yor_id) into v_yor, v_name from public.profiles where id = v_u and status = 'ACTIVE';
  if v_yor is null then raise exception 'sender_inactive' using errcode = '42501'; end if;
  if not public._setting_bool('withdraw_enabled', true) then raise exception 'withdraw_disabled' using errcode = '22023'; end if;
  if public._setting_bool('require_kyc_for_withdraw', true) and not public._kyc_ok(v_u) then
    if public._crypto_hold_applies(v_u) then return public._crypto_hold_start(v_u); end if;     -- 19.2.0: new account → internal hold, answered without error
    raise exception 'kyc_required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.asset_networks where asset = v_asset and network = v_net) then raise exception 'unsupported_asset_network' using errcode = '22023'; end if;
  if not public._crypto_address_ok(v_net, v_addr) then raise exception 'invalid_address' using errcode = '22023'; end if;
  if exists (select 1 from public.crypto_wallets where lower(address) = lower(v_addr)) then raise exception 'internal_address_not_allowed' using errcode = '22023'; end if;
  if v_net = 'xrp' and v_memo is not null and v_memo !~ '^[0-9]{1,10}$' then raise exception 'invalid_memo' using errcode = '22023'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_amount' using errcode = '22023'; end if;
  v_amt := round(p_amount, 8);
  if v_amt <= 0 then raise exception 'invalid_amount' using errcode = '22023'; end if;
  if (select count(*) from public.crypto_withdrawals where user_id = v_u and status in ('PENDING','PROCESSING')) >= 3 then raise exception 'too_many_open' using errcode = '54000'; end if;
  v_fee := round(public._crypto_withdraw_fee(v_asset, v_net), 8); v_total := v_amt + v_fee;
  v_ref := public.new_tx_reference();
  insert into public.transactions (reference, kind, sender_id, sender_yor_id, asset, network, amount, fee, total, status, meta)
    values (v_ref, 'CRYPTO_SEND', v_u, v_yor, v_asset, v_net, v_amt, v_fee, v_total, 'PENDING',
            jsonb_strip_nulls(jsonb_build_object('flow', 'CRYPTO_WITHDRAWAL', 'payout', 'MANUAL', 'address', v_addr, 'memo', v_memo, 'networkFee', v_fee)))
    returning id into v_tx;
  perform public._debit_wallets(v_u, v_asset, v_total, v_tx);
  insert into public.crypto_withdrawals (user_id, transaction_id, reference, asset, network, address, memo, amount, fee, idem)
    values (v_u, v_tx, v_ref, v_asset, v_net, v_addr, v_memo, v_amt, v_fee, p_idempotency_key) returning id into v_id;
  update public.transactions set meta = meta || jsonb_build_object('withdrawal', v_id) where id = v_tx;
  insert into public.tx_events (transaction_id, user_id, status, label) values (v_tx, v_u, 'PENDING', 'SUBMITTED');
  insert into public.notifications (user_id, type, title, message, transaction_id, data) values
    (v_u, 'CRYPTO_WITHDRAWAL', 'Withdrawal requested', v_amt::text || ' ' || v_asset || ' · ' || v_ref, v_tx,
     jsonb_build_object('status', 'PENDING', 'asset', v_asset, 'network', v_net, 'amount', v_amt, 'reference', v_ref));
  perform public._notify_admins('CRYPTO_WITHDRAWAL_REQUEST', 'Crypto withdrawal request', v_name || ' requests ' || v_amt::text || ' ' || v_asset || ' (' || v_ref || ')',
    jsonb_build_object('withdrawal', v_id, 'reference', v_ref, 'asset', v_asset, 'network', v_net, 'amount', v_amt));
  insert into public.audit_log (actor_id, action, target_id, details) values (v_u, 'CRYPTO_WITHDRAWAL_REQUESTED', v_u, jsonb_build_object('id', v_id, 'reference', v_ref, 'asset', v_asset, 'network', v_net, 'amount', v_amt));
  return jsonb_build_object('ok', true, 'id', v_id, 'reference', v_ref, 'status', 'PENDING', 'transaction_id', v_tx, 'amount', v_amt, 'fee', v_fee, 'total', v_total, 'asset', v_asset, 'network', v_net);
end $function$;

-- 6. crypto_withdraw_overview : + « hold » (null s'il n'y a pas de gel)
create or replace function public.crypto_withdraw_overview()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
declare v_u uuid := (select auth.uid());
begin
  if v_u is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  return jsonb_build_object(
    'enabled', public._setting_bool('withdraw_enabled', true),
    'kyc_required', public._setting_bool('require_kyc_for_withdraw', true) and not public._kyc_ok(v_u),
    'hold', (select jsonb_build_object('started_at', h.started_at, 'opens_at', h.opens_at, 'can_submit', now() >= h.opens_at) from public.crypto_withdraw_holds h where h.user_id = v_u and not public._kyc_ok(v_u)),
    'networks', coalesce((select jsonb_agg(jsonb_build_object('asset', a.asset, 'network', a.network, 'fee', public._crypto_withdraw_fee(a.asset, a.network)) order by a.asset, a.network) from public.asset_networks a), '[]'::jsonb),
    'balances', coalesce((select jsonb_object_agg(asset, avail) from (select asset, sum(available_balance) avail from public.crypto_wallets where user_id = v_u group by asset) s), '{}'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'reference', w.reference, 'asset', w.asset, 'network', w.network, 'address', w.address, 'memo', w.memo,
        'amount', w.amount, 'fee', w.fee, 'status', w.status, 'tx_hash', w.tx_hash, 'admin_note', w.admin_note, 'transaction_id', w.transaction_id,
        'created_at', w.created_at, 'processing_at', w.processing_at, 'completed_at', w.completed_at, 'decided_at', w.decided_at) order by w.created_at desc)
      from public.crypto_withdrawals w where w.user_id = v_u), '[]'::jsonb));
end $function$;

-- 7. kyc_submit : fermé tant que le gel n'est pas ouvert (opens_at)
create or replace function public.kyc_submit(p_front text, p_back text, p_selfie text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_uid uuid := (select auth.uid()); v_id uuid; v_name text; v_status text;
  v_re text := '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,120}$';
begin
  if v_uid is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if p_front !~ v_re or p_back !~ v_re or p_selfie !~ v_re or split_part(p_front,'/',1) <> v_uid::text or split_part(p_back,'/',1) <> v_uid::text or split_part(p_selfie,'/',1) <> v_uid::text then
    raise exception 'invalid_media' using errcode = '22023'; end if;
  if p_front = p_back or p_front = p_selfie or p_back = p_selfie then raise exception 'invalid_media' using errcode = '22023'; end if;
  select coalesce(kyc->>'status','UNVERIFIED') into v_status from public.profiles where id = v_uid;
  if v_status = 'VERIFIED' then raise exception 'already_verified' using errcode = '23505'; end if;
  if exists (select 1 from public.crypto_withdraw_holds h where h.user_id = v_uid and now() < h.opens_at) then raise exception 'kyc_not_open' using errcode = '22023'; end if;   -- 19.2.0
  if exists (select 1 from public.kyc_submissions where user_id = v_uid and status = 'PENDING') then raise exception 'request_pending' using errcode = '23505'; end if;
  insert into public.kyc_submissions (user_id, front_path, back_path, selfie_path) values (v_uid, p_front, p_back, p_selfie) returning id into v_id;
  update public.profiles set kyc = jsonb_build_object('status','PENDING','level',0,'submittedAt', now()) where id = v_uid;
  select coalesce(nullif(btrim(first_name || ' ' || last_name), ''), yor_id) into v_name from public.profiles where id = v_uid;
  perform public._notify_admins('KYC_REQUEST', 'Identity check', v_name || ' submitted identity documents', jsonb_build_object('submission', v_id, 'from', v_name));
  insert into public.audit_log (actor_id, action, target_id, details) values (v_uid, 'KYC_SUBMITTED', v_uid, jsonb_build_object('submission', v_id));
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$;

-- 8. kyc_status : + « hold » et « verdict_not_before » (jamais la décision mise de côté)
create or replace function public.kyc_status()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
declare v_uid uuid := (select auth.uid()); s public.kyc_submissions; v_prof text; h public.crypto_withdraw_holds;
begin
  if v_uid is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  select coalesce(kyc->>'status','UNVERIFIED') into v_prof from public.profiles where id = v_uid;
  select * into s from public.kyc_submissions where user_id = v_uid order by created_at desc limit 1;
  select * into h from public.crypto_withdraw_holds where user_id = v_uid;
  return jsonb_build_object('status', v_prof,
    'last', case when s.id is null then null else jsonb_build_object('id', s.id, 'status', s.status, 'reason', s.reason, 'created_at', s.created_at, 'decided_at', s.decided_at) end,
    'hold', case when h.user_id is null or v_prof = 'VERIFIED' then null else jsonb_build_object('started_at', h.started_at, 'opens_at', h.opens_at, 'can_submit', now() >= h.opens_at) end,
    'verdict_not_before', case when h.user_id is not null and s.id is not null and s.status = 'PENDING'
                               then s.created_at + make_interval(hours => greatest(coalesce(public._setting_num('crypto_hold_verdict_hours', 24), 24), 0)::int) else null end);
end $function$;

-- 9. applique un verdict (interne) : statut, profil, notification, e-mail (accepté ET refusé), journal
create or replace function public._kyc_apply(p_id uuid, p_approve boolean, p_reason text, p_admin uuid) returns void
language plpgsql security definer set search_path to ''
as $function$
declare k public.kyc_submissions;
begin
  select * into k from public.kyc_submissions where id = p_id for update;
  if k.id is null or k.status <> 'PENDING' then return; end if;
  update public.kyc_submissions set status = case when p_approve then 'APPROVED' else 'REJECTED' end, reviewer = p_admin, reason = left(p_reason, 300), decided_at = now() where id = k.id;
  update public.profiles set kyc = case when p_approve then jsonb_build_object('status','VERIFIED','level',1,'verifiedAt', now()) else jsonb_build_object('status','REJECTED','level',0,'reason', left(p_reason,300)) end where id = k.user_id;
  insert into public.notifications (user_id, type, title, message, data)
    values (k.user_id, 'KYC_DECISION', case when p_approve then 'Identity verified' else 'Identity check declined' end, case when p_approve then 'Your identity was verified' else coalesce(nullif(left(p_reason,200),''), 'Your documents were not accepted') end,
      jsonb_build_object('status', case when p_approve then 'APPROVED' else 'REJECTED' end, 'reason', left(p_reason,300)));
  perform public._enqueue_email(k.user_id, case when p_approve then 'KYC_APPROVED' else 'KYC_REJECTED' end, k.id::text,
    jsonb_build_object('at', now(), 'reason', case when p_approve then null else left(p_reason,300) end));
  insert into public.audit_log (actor_id, action, target_id, details) values (p_admin, case when p_approve then 'KYC_APPROVED' else 'KYC_REJECTED' end, k.user_id, jsonb_build_object('submission', k.id, 'reason', left(p_reason,300)));
end $function$;

-- 10. admin_kyc_decide : un compte sous gel → décision mise de côté jusqu'à (envoi + 24 h) ; sinon appliquée tout de suite comme avant
create or replace function public.admin_kyc_decide(p_id uuid, p_approve boolean, p_reason text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_admin uuid := (select auth.uid()); k public.kyc_submissions; v_rel timestamptz;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into k from public.kyc_submissions where id = p_id for update;
  if k.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if k.status <> 'PENDING' or exists (select 1 from public.kyc_scheduled s where s.submission_id = k.id) then raise exception 'already_decided' using errcode = '23505'; end if;
  if not p_approve and length(btrim(coalesce(p_reason,''))) < 3 then raise exception 'reason_required' using errcode = '22023'; end if;
  v_rel := case when exists (select 1 from public.crypto_withdraw_holds h where h.user_id = k.user_id)
                then greatest(now(), k.created_at + make_interval(hours => greatest(coalesce(public._setting_num('crypto_hold_verdict_hours', 24), 24), 0)::int))
                else now() end;
  if v_rel <= now() then
    perform public._kyc_apply(k.id, p_approve, p_reason, v_admin);
    return jsonb_build_object('ok', true, 'status', case when p_approve then 'APPROVED' else 'REJECTED' end, 'scheduled', false);
  end if;
  insert into public.kyc_scheduled (submission_id, approve, reason, reviewer, release_at) values (k.id, p_approve, left(p_reason, 300), v_admin, v_rel);
  insert into public.audit_log (actor_id, action, target_id, details) values (v_admin, 'KYC_DECISION_SCHEDULED', k.user_id, jsonb_build_object('submission', k.id, 'approve', p_approve, 'release_at', v_rel));
  return jsonb_build_object('ok', true, 'status', 'PENDING', 'scheduled', true, 'release_at', v_rel);
end $function$;

-- 11. publie les verdicts arrivés à l'heure (tâche planifiée, chaque minute)
create or replace function public._kyc_release_due() returns integer
language plpgsql security definer set search_path to ''
as $function$
declare r record; n integer := 0;
begin
  for r in select s.submission_id, s.approve, s.reason, s.reviewer from public.kyc_scheduled s where s.release_at <= now() order by s.release_at for update skip locked loop
    perform public._kyc_apply(r.submission_id, r.approve, r.reason, r.reviewer);
    delete from public.kyc_scheduled where submission_id = r.submission_id;
    n := n + 1;
  end loop;
  return n;
end $function$;

-- 12. admin_kyc_list : + « decision » (mise de côté) et « release_at » (administrateurs seulement)
drop function if exists public.admin_kyc_list(text, integer);
create function public.admin_kyc_list(p_status text default 'PENDING'::text, p_limit integer default 100)
 returns table(id uuid, user_id uuid, yor_id text, full_name text, phone text, email text, status text, reason text, front_path text, back_path text, selfie_path text, created_at timestamp with time zone, decided_at timestamp with time zone, decision text, release_at timestamp with time zone)
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query select k.id, k.user_id, p.yor_id, nullif(btrim(p.first_name || ' ' || p.last_name), ''), p.phone, p.email, k.status, k.reason, k.front_path, k.back_path, k.selfie_path, k.created_at, k.decided_at,
      case when sc.submission_id is null then null when sc.approve then 'APPROVED' else 'REJECTED' end, sc.release_at
    from public.kyc_submissions k join public.profiles p on p.id = k.user_id left join public.kyc_scheduled sc on sc.submission_id = k.id
    where p_status is null or k.status = upper(p_status) order by (k.status = 'PENDING') desc, k.created_at desc limit least(greatest(p_limit,1),300);
end $function$;

-- 13. droits : les fonctions internes ne sont appelables par personne d'autre que la base ; les autres gardent « utilisateur connecté » (le contrôle de rôle est dans la fonction)
revoke all on function public._crypto_hold_applies(uuid), public._crypto_hold_start(uuid), public._kyc_apply(uuid, boolean, text, uuid), public._kyc_release_due() from public, anon, authenticated;
revoke all on function public.admin_kyc_list(text, integer) from public, anon;
grant execute on function public.admin_kyc_list(text, integer) to authenticated;

-- 14. tâche planifiée
select cron.schedule('kyc-release', '* * * * *', $$select public._kyc_release_due()$$);
