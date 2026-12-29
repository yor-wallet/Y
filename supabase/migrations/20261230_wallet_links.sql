-- ============================================================
-- Tartaros — lien vérifiable d'un portefeuille (demande du propriétaire du 29/12/2026)
--
--  La personne connectée crée un lien vers SON portefeuille et choisit ce qu'il montre : solde, transactions, retraits.
--  Elle peut masquer n'importe quelle transaction. N'importe qui avec le lien voit ce qui est ouvert, rien d'autre :
--  jamais un nom, un destinataire, une adresse, une référence ni un numéro. Crypto seulement.
--
-- Objets NOUVEAUX seulement (rien n'est remplacé ni supprimé). Retour arrière : 20261230_wallet_links_rollback.sql.
-- ============================================================

create table if not exists public.wallet_links (
  id               uuid primary key default gen_random_uuid(),
  code             text not null unique check (code ~ '^[0-9a-f]{32}$'),       -- au hasard : impossible à deviner
  user_id          uuid not null,
  show_balance     boolean not null default false,
  show_ops         boolean not null default false,
  show_withdrawals boolean not null default false,
  created_at       timestamptz not null default now(),
  expires_at       timestamptz not null,
  revoked_at       timestamptz,
  opened_count     integer not null default 0,
  opened_at        timestamptz
);
create index if not exists wallet_links_user_idx on public.wallet_links (user_id, created_at desc);
alter table public.wallet_links enable row level security;
revoke all on public.wallet_links from anon, authenticated;

-- les transactions que la personne a choisi de ne montrer sur aucun de ses liens
create table if not exists public.wallet_hidden (
  user_id uuid not null,
  tx_id   uuid not null,
  hidden  boolean not null default true,
  primary key (user_id, tx_id)
);
alter table public.wallet_hidden enable row level security;
revoke all on public.wallet_hidden from anon, authenticated;

create or replace function public._wallet_me() returns public.profiles
language plpgsql stable security definer set search_path to '' as $$
declare p public.profiles;
begin
  if (select auth.uid()) is null or not public.mfa_ok() then raise exception 'sign_in' using errcode = '42501'; end if;
  select * into p from public.profiles where id = (select auth.uid());
  if p.id is null then raise exception 'forbidden' using errcode = '42501'; end if;
  return p;
end $$;
revoke all on function public._wallet_me() from public, anon, authenticated;

-- les opérations crypto d'une personne (celles qu'elle montre, ou toutes avec leur état « masquée » pour elle-même)
create or replace function public._wallet_ops(p_user uuid, p_code text, p_withdrawals boolean, p_others boolean, p_owner_view boolean) returns jsonb
language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(q.o order by q.at desc), '[]'::jsonb) from (
    select t.created_at as at, jsonb_build_object('at', public._explorer_ms(t.created_at), 'type', public._explorer_type(t), 'state', public._explorer_state(t.status),
        'dir', public._explorer_dir(public._explorer_sides(t), p_code), 'value', public._explorer_value(t),
        'digest', (select n.digest from public.amvora_entries n where n.transaction_id = t.id and n.status = t.status order by n.block desc, n.idx desc limit 1))
      || case when p_owner_view then jsonb_build_object('id', t.id, 'hidden', coalesce(h.hidden, false)) else '{}'::jsonb end as o
    from public.transactions t
    left join public.wallet_hidden h on h.user_id = p_user and h.tx_id = t.id
    where (t.sender_id = p_user or t.receiver_id = p_user) and coalesce(t.meta ->> 'demo', '') <> 'true' and public._explorer_coin(t)
      and public._explorer_has(public._explorer_sides(t), p_code)
      and (p_owner_view or not coalesce(h.hidden, false))
      and case when public._explorer_type(t) = 'withdraw' then p_withdrawals else p_others end
    order by t.created_at desc limit 50) q $$;
revoke all on function public._wallet_ops(uuid, text, boolean, boolean, boolean) from public, anon, authenticated;

create or replace function public.wallet_link_create(p_balance boolean, p_ops boolean, p_withdrawals boolean, p_days integer) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare p public.profiles := public._wallet_me(); l public.wallet_links;
begin
  if not (coalesce(p_balance, false) or coalesce(p_ops, false) or coalesce(p_withdrawals, false)) then raise exception 'nothing_shown' using errcode = '22023'; end if;
  if p_days is null or p_days < 1 or p_days > 365 then raise exception 'invalid_days' using errcode = '22023'; end if;
  if (select count(*) from public.wallet_links where user_id = p.id and revoked_at is null and expires_at > now()) >= 20 then raise exception 'too_many' using errcode = '22023'; end if;
  insert into public.wallet_links (code, user_id, show_balance, show_ops, show_withdrawals, expires_at)
    values (replace(gen_random_uuid()::text, '-', ''), p.id, coalesce(p_balance, false), coalesce(p_ops, false), coalesce(p_withdrawals, false), now() + make_interval(days => p_days))
    returning * into l;
  return jsonb_build_object('code', l.code);
end $$;

create or replace function public.wallet_link_mine() returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare p public.profiles := public._wallet_me();
begin
  return jsonb_build_object(
    'links', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'code', x.code, 'balance', x.show_balance, 'ops', x.show_ops, 'withdrawals', x.show_withdrawals,
        'expires', public._explorer_ms(x.expires_at), 'opened', x.opened_count) order by x.created_at desc)
      from (select * from public.wallet_links where user_id = p.id and revoked_at is null and expires_at > now() order by created_at desc limit 20) x), '[]'::jsonb),
    'ops', public._wallet_ops(p.id, p.yor_id, true, true, true));
end $$;

create or replace function public.wallet_link_revoke(p_id uuid) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare p public.profiles := public._wallet_me();
begin
  update public.wallet_links set revoked_at = coalesce(revoked_at, now()) where id = p_id and user_id = p.id;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.wallet_hide(p_tx uuid, p_hidden boolean) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare p public.profiles := public._wallet_me();
begin
  if not exists (select 1 from public.transactions t where t.id = p_tx and (t.sender_id = p.id or t.receiver_id = p.id)) then raise exception 'not_found' using errcode = 'P0002'; end if;
  insert into public.wallet_hidden (user_id, tx_id, hidden) values (p.id, p_tx, coalesce(p_hidden, true))
    on conflict (user_id, tx_id) do update set hidden = excluded.hidden;
  return jsonb_build_object('ok', true);
end $$;

-- lecture publique : seulement ce que la personne a ouvert
create or replace function public.wallet_link_view(p_code text) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare l public.wallet_links; p public.profiles;
begin
  if p_code is null or p_code !~ '^[0-9a-f]{32}$' then return jsonb_build_object('found', false); end if;
  select * into l from public.wallet_links where code = p_code and revoked_at is null and expires_at > now();
  if l.id is null then return jsonb_build_object('found', false); end if;
  select * into p from public.profiles where id = l.user_id;
  if p.id is null or p.yor_id is null then return jsonb_build_object('found', false); end if;
  update public.wallet_links set opened_count = opened_count + 1, opened_at = now() where id = l.id;
  return jsonb_build_object('found', true, 'code', p.yor_id, 'expires', public._explorer_ms(l.expires_at), 'now', public._explorer_ms(now()))
    || case when l.show_balance then jsonb_build_object('holdings', public._explorer_holdings(p.id)) else '{}'::jsonb end
    || case when l.show_ops then jsonb_build_object('ops', public._wallet_ops(p.id, p.yor_id, false, true, false)) else '{}'::jsonb end
    || case when l.show_withdrawals then jsonb_build_object('withdrawals', public._wallet_ops(p.id, p.yor_id, true, false, false)) else '{}'::jsonb end;
end $$;

revoke all on function public.wallet_link_create(boolean, boolean, boolean, integer), public.wallet_link_mine(), public.wallet_link_revoke(uuid), public.wallet_hide(uuid, boolean), public.wallet_link_view(text) from public, anon;
grant execute on function public.wallet_link_create(boolean, boolean, boolean, integer), public.wallet_link_mine(), public.wallet_link_revoke(uuid), public.wallet_hide(uuid, boolean) to authenticated;
grant execute on function public.wallet_link_view(text) to anon, authenticated;
