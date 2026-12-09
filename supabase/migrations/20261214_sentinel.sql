-- 20.1.1.24 — Sentinelle : protection contre les faux comptes et les attaques d'inscription.
-- Demande du propriétaire (09/12/2026) : « tout compte qui n'est pas Gmail / iCloud … un système qui protège des faux comptes ou des hackeurs … les bloque ».
--
-- 1. Inscription : seules les adresses Gmail (gmail.com, googlemail.com) et iCloud (icloud.com, me.com, mac.com) sont acceptées.
--    Contrôle côté serveur par le crochet d'authentification « before user created » (hook_signup_guard), donc impossible à contourner depuis l'application.
-- 2. Piège : une adresse (IP) qui insiste (5 refus en 1 h) ou qui crée des comptes en rafale (3 en 1 h) est mise en quarantaine 24 h :
--    toutes ses nouvelles inscriptions sont refusées, quel que soit l'e-mail.
-- 3. Sentinelle (pg_cron, toutes les 10 min) : tout compte existant dont l'e-mail n'est ni Gmail ni iCloud est BLOQUÉ (statut SUSPENDED + connexion interdite),
--    avec une ligne dans user_status_log. Rien n'est supprimé ; l'administrateur peut réactiver depuis la fiche du compte.
-- 4. Journal security_events + RPC admin_security_overview / admin_security_unblock_ip pour l'onglet « Sentinelle » de la console.
-- Aucune suppression de données. Retour arrière : 20261214_sentinel_rollback.sql.

create table if not exists public.security_events (
  id bigserial primary key,
  kind text not null,
  email text,
  ip text,
  user_id uuid,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists security_events_ip_time on public.security_events (ip, created_at desc);
create index if not exists security_events_time on public.security_events (created_at desc);
alter table public.security_events enable row level security;
revoke all on public.security_events from anon, authenticated;

create table if not exists public.security_blocklist (
  ip text primary key,
  reason text not null,
  until timestamptz not null,
  hits int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.security_blocklist enable row level security;
revoke all on public.security_blocklist from anon, authenticated;

create or replace function public.email_domain_allowed(p_email text)
returns boolean language sql immutable set search_path = '' as $$
  select lower(split_part(coalesce(p_email, ''), '@', 2)) in ('gmail.com', 'googlemail.com', 'icloud.com', 'me.com', 'mac.com')
$$;

-- Crochet « before user created » : appelé par Supabase Auth AVANT chaque création de compte.
create or replace function public.hook_signup_guard(event jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(coalesce(event #>> '{user,email}', ''));
  v_ip text := nullif(coalesce(event #>> '{metadata,ip_address}', ''), '');
  v_bad int; v_ok int;
begin
  if v_ip is not null and exists (select 1 from public.security_blocklist b where b.ip = v_ip and b.until > now()) then
    update public.security_blocklist set hits = hits + 1 where ip = v_ip;
    insert into public.security_events (kind, email, ip) values ('SIGNUP_QUARANTINE', v_email, v_ip);
    return jsonb_build_object('error', jsonb_build_object('http_code', 429, 'message', 'signup_blocked'));
  end if;

  if not public.email_domain_allowed(v_email) then
    insert into public.security_events (kind, email, ip) values ('SIGNUP_DOMAIN', v_email, v_ip);
    if v_ip is not null then
      select count(*) into v_bad from public.security_events e where e.ip = v_ip and e.kind = 'SIGNUP_DOMAIN' and e.created_at > now() - interval '1 hour';
      if v_bad >= 5 then
        insert into public.security_blocklist (ip, reason, until) values (v_ip, 'domain_attempts', now() + interval '24 hours')
          on conflict (ip) do update set until = excluded.until, reason = excluded.reason;
        insert into public.security_events (kind, ip, detail) values ('IP_QUARANTINED', v_ip, jsonb_build_object('reason', 'domain_attempts', 'attempts', v_bad));
      end if;
    end if;
    return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'email_domain_not_allowed'));
  end if;

  if v_ip is not null then
    select count(*) into v_ok from public.security_events e where e.ip = v_ip and e.kind = 'SIGNUP_OK' and e.created_at > now() - interval '1 hour';
    if v_ok >= 3 then
      insert into public.security_blocklist (ip, reason, until) values (v_ip, 'signup_burst', now() + interval '24 hours')
        on conflict (ip) do update set until = excluded.until, reason = excluded.reason;
      insert into public.security_events (kind, email, ip, detail) values ('IP_QUARANTINED', v_email, v_ip, jsonb_build_object('reason', 'signup_burst', 'accounts', v_ok));
      return jsonb_build_object('error', jsonb_build_object('http_code', 429, 'message', 'signup_rate_limited'));
    end if;
  end if;

  insert into public.security_events (kind, email, ip) values ('SIGNUP_OK', v_email, v_ip);
  return '{}'::jsonb;
end $$;
grant usage on schema public to supabase_auth_admin;
revoke all on function public.hook_signup_guard(jsonb) from public, anon, authenticated;
grant execute on function public.hook_signup_guard(jsonb) to supabase_auth_admin;

-- Sentinelle : bloque les comptes existants hors Gmail / iCloud (jamais un administrateur).
create or replace function public.sentinel_sweep()
returns int language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  for r in
    select u.id, u.email, p.status
    from auth.users u join public.profiles p on p.id = u.id
    where not public.email_domain_allowed(u.email) and p.status <> 'SUSPENDED' and coalesce(p.role, '') <> 'admin'
  loop
    update public.profiles set status = 'SUSPENDED' where id = r.id;
    update auth.users set banned_until = 'infinity' where id = r.id;
    insert into public.user_status_log (user_id, old_status, new_status, reason, admin_id)
      values (r.id, r.status, 'SUSPENDED', 'Sentinelle : adresse e-mail ni Gmail ni iCloud', null);
    insert into public.security_events (kind, email, user_id) values ('SENTINEL_BLOCK', lower(r.email), r.id);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.sentinel_sweep() from public, anon, authenticated;

create or replace function public.admin_security_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'last24h', (select coalesce(jsonb_object_agg(kind, n), '{}'::jsonb) from (select kind, count(*) n from public.security_events where created_at > now() - interval '24 hours' group by kind) s),
    'total', (select coalesce(jsonb_object_agg(kind, n), '{}'::jsonb) from (select kind, count(*) n from public.security_events group by kind) s),
    'blockedAccounts', (select count(*) from public.profiles where status = 'SUSPENDED'),
    'quarantine', (select coalesce(jsonb_agg(jsonb_build_object('ip', ip, 'reason', reason, 'until', until, 'hits', hits) order by until desc), '[]'::jsonb) from public.security_blocklist where until > now()),
    'events', (select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'email', email, 'ip', ip, 'yorId', (select p.yor_id from public.profiles p where p.id = e.user_id), 'at', created_at) order by created_at desc), '[]'::jsonb)
               from (select * from public.security_events where kind <> 'SIGNUP_OK' order by created_at desc limit 40) e),
    'lastSweep', (select max(created_at) from public.security_events where kind in ('SENTINEL_SWEEP', 'SENTINEL_BLOCK'))
  );
end $$;
revoke all on function public.admin_security_overview() from public, anon;
grant execute on function public.admin_security_overview() to authenticated;

create or replace function public.admin_security_unblock_ip(p_ip text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.security_blocklist set until = now() where ip = p_ip and until > now();
  if found then insert into public.security_events (kind, ip, user_id) values ('IP_RELEASED', p_ip, auth.uid()); end if;
  return found;
end $$;
revoke all on function public.admin_security_unblock_ip(text) from public, anon;
grant execute on function public.admin_security_unblock_ip(text) to authenticated;

-- passage de la sentinelle toutes les 10 minutes (et une première fois tout de suite)
select cron.schedule('sentinel-sweep', '*/10 * * * *', $$select public.sentinel_sweep()$$);
select public.sentinel_sweep();
