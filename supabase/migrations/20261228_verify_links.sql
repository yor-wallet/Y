-- ============================================================
-- Amvora 20.1.1.84 — liens vérifiables du réseau (demande du propriétaire du 28/12/2026)
--
--  1. Le propriétaire crée un lien ; n'importe quel navigateur peut le vérifier (« authentique » ou non), puis se connecter.
--  2. Chaque transaction a son propre lien (demandé par une des deux parties) : état, date, bloc et empreinte du registre — ni nom ni montant.
--  3. Assistant de validation : chaque retrait et chaque nouveau compte envoie au SEUL propriétaire un SMS avec un lien.
--     Le lien ne permet rien tout seul : pour voir et confirmer, il faut se connecter avec le compte du propriétaire.
--
-- Objets NOUVEAUX seulement (rien n'est remplacé ni supprimé). Retour arrière : 20261228_verify_links_rollback.sql.
-- ============================================================

create table if not exists public.verify_links (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique check (code ~ '^[A-Za-z0-9_-]{22}$'),        -- 128 bits au hasard : impossible à deviner
  kind         text not null check (kind in ('NETWORK', 'TX', 'VALIDATION')),
  tx_id        uuid references public.transactions(id),
  target_kind  text check (target_kind in ('WITHDRAW_BANK', 'WITHDRAW_CRYPTO', 'NEW_USER', 'TEST')),
  target_id    uuid,
  label        text check (label is null or char_length(label) <= 40),
  created_by   uuid,
  created_at   timestamptz not null default now(),
  expires_at   timestamptz,
  revoked_at   timestamptz,
  opened_count integer not null default 0,
  opened_at    timestamptz,
  sms_status   text,
  sms_at       timestamptz
);
alter table public.verify_links enable row level security;
revoke all on public.verify_links from anon, authenticated;
create unique index if not exists verify_links_tx_uq on public.verify_links (tx_id) where kind = 'TX' and revoked_at is null;
create unique index if not exists verify_links_target_uq on public.verify_links (target_kind, target_id) where kind = 'VALIDATION';
create index if not exists verify_links_sms_idx on public.verify_links (sms_at);

create or replace function public._new_link_code() returns text language sql volatile set search_path to '' as $$
  select translate(rtrim(encode(extensions.gen_random_bytes(16), 'base64'), '='), '+/', '-_')
$$;
revoke all on function public._new_link_code() from public, anon, authenticated;

-- vérification publique : authentique ou non, rien de privé
create or replace function public.link_check(p_code text) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare l public.verify_links; t public.transactions; e record; v_uid uuid := (select auth.uid()); v_owner boolean := false; v jsonb;
begin
  if p_code is null or p_code !~ '^[A-Za-z0-9_-]{22}$' then return jsonb_build_object('valid', false, 'reason', 'unknown'); end if;
  select * into l from public.verify_links where code = p_code;
  if l.id is null then return jsonb_build_object('valid', false, 'reason', 'unknown'); end if;
  if l.revoked_at is not null then return jsonb_build_object('valid', false, 'reason', 'revoked'); end if;
  if l.expires_at is not null and l.expires_at <= now() then return jsonb_build_object('valid', false, 'reason', 'expired'); end if;
  update public.verify_links set opened_count = opened_count + 1, opened_at = now() where id = l.id;
  if v_uid is not null then v_owner := public._is_owner(v_uid) and public.mfa_ok(); end if;
  v := jsonb_build_object('valid', true, 'kind', l.kind, 'created_at', l.created_at, 'expires_at', l.expires_at, 'signed_in', v_uid is not null, 'owner', v_owner);
  if l.kind = 'TX' then
    select * into t from public.transactions where id = l.tx_id;
    select b.height, en.digest into e from public.amvora_entries en join public.amvora_blocks b on b.height = en.block
      where en.transaction_id = t.id order by b.height desc, en.idx desc limit 1;
    v := v || jsonb_build_object('tx', jsonb_build_object('at', t.created_at,
      'status', case when t.status in ('CONFIRMED', 'SUCCESS', 'COMPLETED') then 'CONFIRMED' when t.status in ('PENDING', 'PROCESSING') then 'PENDING' else 'REJECTED' end,
      'block', e.height, 'digest', e.digest));
    if v_uid is not null and (v_uid = t.sender_id or v_uid = t.receiver_id) then v := v || jsonb_build_object('reference', t.reference); end if;
  end if;
  if v_owner and l.kind = 'VALIDATION' then v := v || jsonb_build_object('target_kind', l.target_kind, 'target_id', l.target_id); end if;
  return v;
end $$;
revoke all on function public.link_check(text) from public;
grant execute on function public.link_check(text) to anon, authenticated;

-- le lien d'UNE transaction : l'expéditeur, le destinataire ou l'administrateur ; toujours le même pour une transaction
create or replace function public.tx_link(p_tx uuid) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := (select auth.uid()); t public.transactions; v_code text;
begin
  if v_uid is null then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into t from public.transactions where id = p_tx;
  if t.id is null or not (coalesce(t.sender_id = v_uid, false) or coalesce(t.receiver_id = v_uid, false) or (public.is_admin() and public.mfa_ok()))
  then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.verify_links (code, kind, tx_id, created_by) values (public._new_link_code(), 'TX', t.id, v_uid)
    on conflict (tx_id) where kind = 'TX' and revoked_at is null do nothing;
  select code into v_code from public.verify_links where kind = 'TX' and tx_id = t.id and revoked_at is null;
  return jsonb_build_object('code', v_code);
end $$;
revoke all on function public.tx_link(uuid) from public, anon;
grant execute on function public.tx_link(uuid) to authenticated;

-- les liens que le propriétaire crée, voit et annule
create or replace function public.link_create(p_label text, p_days integer) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := (select auth.uid()); l public.verify_links;
begin
  if v_uid is null or not (public._is_owner(v_uid) and public.mfa_ok()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_days is null or p_days < 1 or p_days > 365 then raise exception 'invalid_days' using errcode = '22023'; end if;
  if (select count(*) from public.verify_links where kind = 'NETWORK' and revoked_at is null and expires_at > now()) >= 100 then raise exception 'too_many' using errcode = '22023'; end if;
  insert into public.verify_links (code, kind, label, created_by, expires_at)
    values (public._new_link_code(), 'NETWORK', nullif(btrim(left(coalesce(p_label, ''), 40)), ''), v_uid, now() + make_interval(days => p_days)) returning * into l;
  insert into public.audit_log (actor_id, action, target_id, details) values (v_uid, 'LINK_CREATED', null, jsonb_build_object('link', l.id, 'days', p_days));
  return jsonb_build_object('id', l.id, 'code', l.code, 'expires_at', l.expires_at);
end $$;
revoke all on function public.link_create(text, integer) from public, anon;
grant execute on function public.link_create(text, integer) to authenticated;

create or replace function public.link_list() returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not (public._is_owner(v_uid) and public.mfa_ok()) then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'code', x.code, 'label', x.label, 'created_at', x.created_at, 'expires_at', x.expires_at,
      'revoked_at', x.revoked_at, 'opened', x.opened_count, 'opened_at', x.opened_at) order by x.created_at desc)
    from (select * from public.verify_links where kind = 'NETWORK' order by created_at desc limit 60) x), '[]'::jsonb);
end $$;
revoke all on function public.link_list() from public, anon;
grant execute on function public.link_list() to authenticated;

create or replace function public.link_revoke(p_id uuid) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not (public._is_owner(v_uid) and public.mfa_ok()) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.verify_links set revoked_at = coalesce(revoked_at, now()) where id = p_id and kind = 'NETWORK';
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  insert into public.audit_log (actor_id, action, target_id, details) values (v_uid, 'LINK_REVOKED', null, jsonb_build_object('link', p_id));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.link_revoke(uuid) from public, anon;
grant execute on function public.link_revoke(uuid) to authenticated;

-- assistant de validation (fonction Edge validation-notify, service_role seulement)
create or replace function public._validation_link(p_kind text, p_target uuid) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare v_phone text; l public.verify_links; v_send boolean;
begin
  if p_kind is null or p_kind not in ('WITHDRAW_BANK', 'WITHDRAW_CRYPTO', 'NEW_USER', 'TEST') or p_target is null then raise exception 'invalid_input' using errcode = '22023'; end if;
  select p.phone into v_phone from public.platform_owner o join public.profiles p on p.id = o.user_id limit 1;   -- « à moi seul » : le propriétaire
  insert into public.verify_links (code, kind, target_kind, target_id, expires_at)
    values (public._new_link_code(), 'VALIDATION', p_kind, p_target, now() + case when p_kind = 'TEST' then interval '24 hours' else interval '72 hours' end)
    on conflict (target_kind, target_id) where kind = 'VALIDATION' do nothing;
  select * into l from public.verify_links where kind = 'VALIDATION' and target_kind = p_kind and target_id = p_target for update;
  -- un seul message par demande, et jamais plus de 10 par heure (les inscriptions en masse ne coûtent pas de SMS)
  v_send := l.sms_at is null and coalesce(v_phone, '') <> '' and public._setting_bool('validation_sms_enabled', true)
    and (select count(*) from public.verify_links where sms_at > now() - interval '1 hour') < 10;
  if v_send then update public.verify_links set sms_at = now(), sms_status = 'sending' where id = l.id; end if;
  return jsonb_build_object('id', l.id, 'code', l.code, 'send', v_send, 'phone', case when v_send then v_phone end);
end $$;
revoke all on function public._validation_link(text, uuid) from public, anon, authenticated;
grant execute on function public._validation_link(text, uuid) to service_role;

create or replace function public._validation_sms_done(p_id uuid, p_status text) returns void
language sql security definer set search_path to '' as $$
  update public.verify_links set sms_status = left(coalesce(p_status, ''), 30) where id = p_id and kind = 'VALIDATION';
$$;
revoke all on function public._validation_sms_done(uuid, text) from public, anon, authenticated;
grant execute on function public._validation_sms_done(uuid, text) to service_role;

create or replace function public.trg_validation_notify() returns trigger
language plpgsql security definer set search_path to '' as $$
declare v_secret text;
begin
  select value into v_secret from public.app_private where key = 'email_webhook_secret';
  perform net.http_post(url := 'https://gebjmguoauvutiqvoswl.supabase.co/functions/v1/validation-notify',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret),
    body := jsonb_build_object('kind', tg_argv[0], 'target_id', new.id), timeout_milliseconds := 15000);
  return new;
exception when others then
  raise warning 'trg_validation_notify: %', sqlerrm;
  return new;                                           -- un message ne bloque jamais une demande ni une inscription
end $$;
revoke all on function public.trg_validation_notify() from public, anon, authenticated;

drop trigger if exists validation_notify on public.withdrawal_requests;
create trigger validation_notify after insert on public.withdrawal_requests for each row
  when (new.status = 'PENDING') execute function public.trg_validation_notify('WITHDRAW_BANK');
drop trigger if exists validation_notify on public.crypto_withdrawals;
create trigger validation_notify after insert on public.crypto_withdrawals for each row
  when (new.status = 'PENDING') execute function public.trg_validation_notify('WITHDRAW_CRYPTO');
drop trigger if exists validation_notify on public.profiles;
create trigger validation_notify after insert on public.profiles for each row
  when (new.role is distinct from 'admin') execute function public.trg_validation_notify('NEW_USER');
