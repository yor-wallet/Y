-- ============================================================
-- Amvora 20.1.1.106 — vérifier un reçu en ligne (demande du propriétaire du 30/12/2026)
--
--  Une transaction confirmée a un lien. L'expéditeur ou le destinataire l'obtient avec son reçu ; quiconque a le lien relit la transaction, sans compte :
--  type, montant, dates, banque ou service, référence, empreinte. Noms, codes, numéros et comptes sont masqués par le serveur ; ni solde, ni note, ni e-mail.
--  Mêmes règles que le reçu PDF : une opération confirmée ; un transfert vers une banque ou un numéro seulement avec sa référence ; un retrait crypto avec son
--  empreinte ; JAMAIS un solde saisi à la main.
--
-- Objets NOUVEAUX seulement (rien n'est remplacé ni supprimé). Retour arrière : 20261230_receipt_links_rollback.sql.
-- ============================================================

create table if not exists public.receipt_links (
  code       text primary key check (code ~ '^[0-9a-f]{16}$'),                 -- au hasard : impossible à deviner
  tx_id      uuid not null references public.transactions (id),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create unique index if not exists receipt_links_tx_uq on public.receipt_links (tx_id) where revoked_at is null;     -- toujours le même lien pour une transaction
alter table public.receipt_links enable row level security;
revoke all on public.receipt_links from anon, authenticated;

-- ce qu'un visiteur lit d'un nom (comme maskName dans l'application), d'un numéro, d'un code, d'un compte
create or replace function public._rl_name(p text) returns text language sql immutable set search_path to '' as $$
  select case when v = '' then null when strpos(v, '#') > 0 then v when n <= 3 then left(v, 1) || '###'
    when n <= 7 then rtrim(left(v, 2)) || '###' || ltrim(right(v, 2)) else rtrim(left(v, 3)) || '###' || ltrim(right(v, 4)) end
  from (select btrim(regexp_replace(coalesce(p, ''), '\s+', ' ', 'g')) as v) a cross join lateral (select char_length(a.v) as n) b $$;
create or replace function public._rl_phone(p text) returns text language sql immutable set search_path to '' as $$
  select case when d = '' then null when d ~ '^(968)?[279][0-9]{7}$' then '+968 ' || substr(right(d, 8), 1, 2) || '•• ••' || right(d, 2)
    when char_length(d) < 8 then '•••' || right(d, 2) else '+' || left(d, 4) || ' •••• ' || right(d, 2) end
  from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) x $$;
create or replace function public._rl_code(p text) returns text language sql immutable set search_path to '' as $$
  select case when v ~ '^[A-Z]{2,4}-.{5,}$' then split_part(v, '-', 1) || '-' || substr(split_part(v, '-', 2), 1, 1) || '•••' || right(v, 2) end from (select btrim(coalesce(p, '')) as v) x $$;
create or replace function public._rl_tail(p text) returns text language sql immutable set search_path to '' as $$
  select case when v = '' then null when char_length(v) <= 6 then '••' || right(v, 2) else '•••• ' || right(v, 4) end from (select regexp_replace(coalesce(p, ''), '\s', '', 'g') as v) x $$;

-- la première valeur qui n'est pas vide
create or replace function public._rl_first(variadic p text[]) returns text language sql immutable set search_path to '' as $$
  select btrim(q.x) from unnest(p) with ordinality as q(x, i) where btrim(coalesce(q.x, '')) <> '' order by q.i limit 1 $$;

-- la référence d'une banque : 6 à 32 signes, au moins quatre chiffres, au moins trois signes différents (comme bankRef dans l'application)
create or replace function public._rl_bank_ref(p text) returns text language sql immutable set search_path to '' as $$
  select case when v ~ '^[0-9A-Za-z._-]{6,32}$' and char_length(regexp_replace(v, '\D', '', 'g')) >= 4
    and (select count(distinct c) from regexp_split_to_table(v, '') c) >= 3 then v end from (select regexp_replace(coalesce(p, ''), '\s', '', 'g') as v) x $$;

-- le type de reçu d'une transaction, ou rien quand elle n'a pas droit à un reçu
create or replace function public._receipt_type(t public.transactions) returns text language sql immutable set search_path to '' as $$
  select case
    when t.status not in ('CONFIRMED', 'SUCCESS', 'COMPLETED') or not coalesce(t.amount > 0, false) or coalesce(t.reference, '') = '' or m ->> 'demo' = 'true' then null
    when t.kind = 'CRYPTO_SWAP' then case when coalesce(m ->> 'to_asset', '') <> '' and m ->> 'to_amount' ~ '^[0-9.]+(e-?[0-9]+)?$' and m ->> 'to_amount' ~ '[1-9]' then 'swap' end
    when t.kind = 'CRYPTO_TRANSFER' or (t.kind in ('VAULT_IN', 'VAULT_OUT') and m ->> 'flow' = 'USB_KEY') then 'send'
    when t.kind = 'CRYPTO_WITHDRAWAL' or (t.kind = 'CRYPTO_SEND' and coalesce(m ->> 'address', '') <> '') then case when public._rl_first(m ->> 'tx_hash', m ->> 'txHash') is not null then 'withdraw_crypto' end
    when t.kind = 'BANK_WITHDRAWAL' then case when public._rl_first(m ->> 'paid_ref', m ->> 'bank_ref') is not null then 'withdraw_bank' end
    when t.kind = 'CREDIT_TOPUP' then 'topup'
    when t.kind <> 'FIAT_EXTERNAL' then null
    when m ->> 'flow' = 'SERVICE' and m ->> 'serviceKind' = 'GIFT_CARD' then 'gift'
    when m ->> 'flow' = 'SERVICE' and m ->> 'serviceKind' is distinct from 'MOBILE_MONEY' then 'bill'
    when m ->> 'flow' = 'ADMIN_BILL' or coalesce(m ->> 'billReference', '') <> '' then 'bill'
    when m ->> 'flow' = 'ADMIN_DIRECT' then case when public._rl_bank_ref(m ->> 'tid') is not null then 'transfer' end
    when public._rl_first(m ->> 'extRef', m ->> 'paidRef') is not null then 'transfer' end
  from (select coalesce(t.meta, '{}'::jsonb) as m) x $$;

-- le lien d'une transaction, pour une de ses deux parties ; rien quand elle n'a pas de reçu
create or replace function public.my_receipt_link(p_id uuid default null, p_reference text default null) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := (select auth.uid()); t public.transactions; v_code text;
begin
  if v_uid is null or not public.mfa_ok() then raise exception 'sign_in' using errcode = '42501'; end if;
  select x.* into t from public.transactions x where (x.sender_id = v_uid or x.receiver_id = v_uid)
    and case when p_id is not null then x.id = p_id else upper(x.reference) = upper(regexp_replace(btrim(coalesce(p_reference, '')), '^FRD-', 'YOR-', 'i')) end;
  if t.id is null or public._receipt_type(t) is null then return jsonb_build_object('code', null); end if;
  select l.code into v_code from public.receipt_links l where l.tx_id = t.id and l.revoked_at is null;
  if v_code is null then
    insert into public.receipt_links (code, tx_id, created_by) values (substr(replace(gen_random_uuid()::text, '-', ''), 1, 12) || right(replace(gen_random_uuid()::text, '-', ''), 4), t.id, v_uid)
      on conflict (tx_id) where revoked_at is null do nothing;
    select l.code into v_code from public.receipt_links l where l.tx_id = t.id and l.revoked_at is null;
  end if;
  return jsonb_build_object('code', v_code);
end $$;

-- lecture publique : l'état du moment, avec l'heure du serveur
create or replace function public.receipt_check(p_code text) returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare t public.transactions; k text; m jsonb; s public.profiles; r public.profiles; w record; v jsonb; v_block bigint;
begin
  if p_code is null or p_code !~ '^[0-9a-f]{16}$' then return jsonb_build_object('found', false); end if;
  select x.* into t from public.receipt_links l join public.transactions x on x.id = l.tx_id where l.code = p_code and l.revoked_at is null;
  if t.id is null then return jsonb_build_object('found', false); end if;
  k := public._receipt_type(t); m := coalesce(t.meta, '{}'::jsonb);
  v := jsonb_build_object('found', true, 'ref', t.reference, 'now', floor(extract(epoch from clock_timestamp()) * 1000));
  if k is null then return v || jsonb_build_object('confirmed', false); end if;                 -- annulée ou rendue depuis : la page le dit, sans montant
  select * into s from public.profiles where id = t.sender_id; select * into r from public.profiles where id = t.receiver_id;
  v := v || jsonb_build_object('confirmed', true, 'type', k, 'amount', t.amount, 'asset', upper(t.asset), 'fee', coalesce(t.fee, 0),
    'at', floor(extract(epoch from t.created_at) * 1000), 'done', floor(extract(epoch from t.confirmed_at) * 1000));
  if k = 'swap' then
    v := v || jsonb_build_object('amount', (m ->> 'to_amount')::numeric, 'asset', upper(m ->> 'to_asset'), 'paid', jsonb_build_object('amount', t.amount, 'asset', upper(t.asset)), 'from', jsonb_build_array(public._rl_code(s.yor_id)));
  elsif k = 'send' then
    v := v || case when t.kind = 'VAULT_IN' then jsonb_build_object('from', jsonb_build_array(public._rl_code(coalesce(s.yor_id, r.yor_id))), 'usb', 'to')
      when t.kind = 'VAULT_OUT' then jsonb_build_object('to', jsonb_build_array(public._rl_code(coalesce(r.yor_id, s.yor_id))), 'usb', 'from')
      else jsonb_build_object('from', jsonb_build_array(public._rl_name(concat_ws(' ', s.first_name, s.last_name)), public._rl_code(t.sender_yor_id)),
        'to', jsonb_build_array(public._rl_name(concat_ws(' ', r.first_name, r.last_name)), public._rl_code(t.receiver_yor_id))) end;
  elsif k = 'withdraw_crypto' then
    v := v || jsonb_build_object('from', jsonb_build_array(public._rl_code(s.yor_id)), 'address', m ->> 'address', 'network', t.network, 'hash', public._rl_first(m ->> 'tx_hash', m ->> 'txHash'),
      'fee', case when m ->> 'networkFee' ~ '^[0-9.]+$' then (m ->> 'networkFee')::numeric else coalesce(t.fee, 0) end);
  elsif k = 'withdraw_bank' then
    select q.holder, q.iban, q.account_number, q.bank_name into w from public.withdrawal_requests q where q.id::text = m ->> 'withdrawal';
    v := v || jsonb_build_object('from', jsonb_build_array(public._rl_code(s.yor_id)), 'to', jsonb_build_array(public._rl_name(w.holder), public._rl_tail(coalesce(nullif(w.iban, ''), w.account_number))),
      'service', public._rl_first(w.bank_name, m ->> 'bank_name', m ->> 'bank'), 'proof', public._rl_first(m ->> 'paid_ref', m ->> 'bank_ref'), 'proof_kind', 'bank');
  elsif k = 'topup' then
    v := v || jsonb_build_object('to', jsonb_build_array(public._rl_phone(m #>> '{topup,phone}')), 'service', m #>> '{topup,operatorName}', 'proof', public._rl_first(m #>> '{topup,tid}'), 'proof_kind', 'tid');
  elsif k in ('bill', 'gift') then
    v := v || jsonb_build_object('to', jsonb_build_array(coalesce(public._rl_phone(m ->> 'phone'), public._rl_tail(m ->> 'accountRef'))), 'service', public._rl_first(m ->> 'serviceName', m ->> 'operator'),
      'proof', public._rl_first(m ->> 'billReference', m ->> 'extRef'), 'proof_kind', case when coalesce(m ->> 'billReference', '') <> '' then 'bill' else 'provider' end);
  else
    v := v || jsonb_build_object('from', jsonb_build_array(public._rl_phone(s.phone)), 'to', jsonb_build_array(public._rl_name(public._rl_first(m ->> 'recipientName', m ->> 'receiverName')), coalesce(public._rl_phone(m ->> 'phone'), public._rl_tail(m ->> 'accountMask'))),
      'service', public._rl_first(m ->> 'bankName', m ->> 'serviceName')) || case when m ->> 'flow' = 'ADMIN_DIRECT' then jsonb_build_object('proof', public._rl_bank_ref(m ->> 'tid'), 'proof_kind', 'bank')
        else jsonb_build_object('proof', public._rl_first(m ->> 'extRef', m ->> 'paidRef'), 'proof_kind', 'provider') end;
  end if;
  if k in ('swap', 'send', 'withdraw_crypto') then                                               -- le bloc du registre d'Amvora où elle est inscrite
    select max(n.block) into v_block from public.amvora_entries n where n.transaction_id = t.id and n.status = t.status;
    v := v || jsonb_build_object('block', v_block);
  end if;
  return jsonb_strip_nulls(v);
end $$;

revoke all on function public._rl_name(text), public._rl_phone(text), public._rl_code(text), public._rl_tail(text), public._rl_bank_ref(text), public._rl_first(text[]), public._receipt_type(public.transactions) from public, anon, authenticated;
revoke all on function public.my_receipt_link(uuid, text), public.receipt_check(text) from public, anon;
grant execute on function public.my_receipt_link(uuid, text) to authenticated;
grant execute on function public.receipt_check(text) to anon, authenticated;
