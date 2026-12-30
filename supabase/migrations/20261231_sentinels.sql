-- 20.1.1.95 — les sentinelles (demande du propriétaire du 29/12/2026 : « amélioration et correction totale, augmentation … des sentinelles »).
-- Avant : une seule sentinelle (inscriptions), toutes les 5 minutes, dont la console n'affichait jamais le dernier passage.
-- Maintenant : neuf sentinelles, chaque minute, chacune isolée (la panne de l'une n'arrête pas les autres) et chacune notant son passage.
-- Elles lisent de vraies lignes et préviennent ; une alerte n'est écrite qu'une fois (clé « dedupe »). La seule qui agit d'elle-même reste celle des
-- inscriptions (compte hors règle suspendu, jamais supprimé, jamais un administrateur) : règle déjà en place depuis 20.1.1.24.
-- Aucune table n'est lisible par l'API (RLS sans règle) : la console passe par admin_sentinel() et admin_charts(), réservées aux administrateurs.
-- Retour arrière : 20261231_sentinels_rollback.sql.

insert into public.function_backups (tag, name, definition)
select '20.1.1.95-before', p.proname, pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('sentinel_sweep', 'admin_security_overview', '_push_on_notification', '_bn_clean_name', '_bn_json', 'bm_agent_log_append_only');

/* ---------- tables ---------- */
-- sev : 0 = simple trace, 1 = information, 2 = à regarder, 3 = grave (le propriétaire est prévenu sur son téléphone)
alter table public.security_events
  add column if not exists sev smallint not null default 1,
  add column if not exists dedupe text,
  add column if not exists seen_at timestamptz,
  add column if not exists notified_at timestamptz;
create unique index if not exists security_events_dedupe on public.security_events (dedupe) where dedupe is not null;
update public.security_events set sev = case kind when 'SIGNUP_OK' then 0 when 'IP_RELEASED' then 0 when 'IP_QUARANTINED' then 2 when 'SENTINEL_BLOCK' then 2 else 1 end,
  seen_at = created_at, notified_at = created_at where dedupe is null and seen_at is null;

-- appareils déjà vus : une personne, un type d'appareil, un réseau
create table if not exists public.security_devices (
  user_id uuid not null, device text not null, net text not null default '', first_at timestamptz not null default now(), last_at timestamptz not null default now(),
  sessions integer not null default 1, primary key (user_id, device, net));
alter table public.security_devices enable row level security;
revoke all on public.security_devices from anon, authenticated;

create table if not exists public.sentinels (
  id text primary key, ord smallint not null, last_run timestamptz, last_ms integer, last_checked bigint, runs bigint not null default 0,
  last_error text, error_at timestamptz, mark jsonb not null default '{}'::jsonb, created_at timestamptz not null default now());
alter table public.sentinels enable row level security;
revoke all on public.sentinels from anon, authenticated;
insert into public.sentinels (id, ord, mark) values
  ('signup', 1, jsonb_build_object('at', now())), ('login', 2, jsonb_build_object('at', now())), ('code', 3, jsonb_build_object('at', now())),
  ('withdraw', 4, jsonb_build_object('at', now())), ('money', 5, jsonb_build_object('at', now())), ('ledger', 6, jsonb_build_object('at', now())),
  ('admin', 7, jsonb_build_object('at', now(), 'admins', (select coalesce(jsonb_agg(id), '[]'::jsonb) from public.profiles where role = 'admin'))),
  ('visit', 8, jsonb_build_object('at', now())), ('system', 9, jsonb_build_object('at', now(), 'run', (select coalesce(max(runid), 0) from cron.job_run_details)))
on conflict (id) do nothing;

/* ---------- petites fonctions ---------- */
-- le type d'appareil et le navigateur, lus dans l'en-tête du navigateur (même lecture que Tartaros)
create or replace function public._ua_device(p text) returns text language sql immutable set search_path = '' as $$
  select case when coalesce(p, '') = '' then '?' when p ~* 'bot|crawl|spider|preview|curl|python|headless' then 'Robot' when p ~ 'iPhone' then 'iPhone' when p ~ 'iPad' then 'iPad' when p ~ 'okhttp' then 'Android (app)'
      when p ~ 'Android' then 'Android' when p ~ 'Macintosh' then 'Mac' when p ~ 'Windows' then 'Windows' when p ~ 'Linux' then 'Linux' else '?' end
    || case when p ~ 'SamsungBrowser' then ' · Samsung' when p ~ 'Edg' then ' · Edge' when p ~ 'Firefox|FxiOS' then ' · Firefox' when p ~ 'CriOS|Chrome' then ' · Chrome' when p ~ 'Ddg' then ' · DuckDuckGo' when p ~ 'Safari' then ' · Safari' else '' end $$;
-- le réseau d'une adresse : ses deux premiers nombres (IPv4) ou ses trois premiers groupes (IPv6). Un téléphone change d'adresse, rarement de réseau.
create or replace function public._ip_net(p text) returns text language sql immutable set search_path = '' as $$
  select case when p ~ '^[0-9]{1,3}(\.[0-9]{1,3}){3}$' then split_part(p, '.', 1) || '.' || split_part(p, '.', 2) when p ~ ':' then split_part(p, ':', 1) || ':' || split_part(p, ':', 2) || ':' || split_part(p, ':', 3) else '' end $$;
-- depuis quand lire : le dernier passage moins dix minutes (rien n'échappe à un passage manqué), jamais avant la mise en service
create or replace function public._sentinel_from(p_id text) returns timestamptz language sql stable security definer set search_path = '' as $$
  select greatest(coalesce((mark ->> 'at')::timestamptz, now()) - interval '10 minutes', created_at) from public.sentinels where id = p_id $$;
-- à quelle sentinelle appartient un événement
create or replace function public._sentinel_of(p_kind text) returns text language sql immutable set search_path = '' as $$
  select case when p_kind like 'SIGNUP%' or p_kind like 'IP\_%' or p_kind = 'SENTINEL_BLOCK' then 'signup' when p_kind like 'LOGIN%' or p_kind = 'MULTI_ACCOUNT' then 'login' when p_kind like 'PIN%' then 'code' when p_kind like 'WD%' then 'withdraw'
    when p_kind like 'TX%' or p_kind = 'CREDIT_MANUAL' then 'money' when p_kind in ('CHAIN_BROKEN', 'BALANCE_ODD', 'LEDGER_GAP') then 'ledger' when p_kind like 'ADMIN%' or p_kind = 'SETTING_CHANGED' then 'admin' when p_kind like 'VISIT%' then 'visit' else 'system' end $$;
-- valeur en dollars : parité fixe (monnaies, USDT, USDC), sinon le dernier vrai prix d'échange connu (30 jours) ; rien si aucun prix réel
create or replace function public._sentinel_usd(p_asset text, p_amount numeric) returns numeric language sql stable security definer set search_path = '' as $$
  select round(p_amount * coalesce(public._explorer_rate(p_asset), (select q.p from (select px_from_usdt p, created_at from public.swap_quotes where from_asset = upper(p_asset) union all select px_to_usdt, created_at from public.swap_quotes where to_asset = upper(p_asset)) q
    where q.p > 0 and q.created_at > now() - interval '30 days' order by q.created_at desc limit 1)), 2) $$;
create or replace function public._sentinel_alert(p_kind text, p_sev integer, p_key text, p_user uuid default null, p_ip text default null, p_email text default null, p_detail jsonb default '{}'::jsonb, p_at timestamptz default null)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  insert into public.security_events (kind, sev, dedupe, user_id, ip, email, detail, created_at)
    values (p_kind, p_sev, p_key, p_user, p_ip, coalesce(p_email, (select lower(u.email) from auth.users u where u.id = p_user)), jsonb_strip_nulls(coalesce(p_detail, '{}'::jsonb)), coalesce(p_at, now()))
    on conflict (dedupe) where dedupe is not null do nothing;
  return found;
end $$;

/* ---------- 1. inscriptions : règle Gmail / iCloud (inchangée) ---------- */
create or replace function public._sentinel_signup() returns bigint language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select u.id, u.email, p.status from auth.users u join public.profiles p on p.id = u.id
    where not public.email_domain_allowed(u.email) and p.status <> 'SUSPENDED' and coalesce(p.role, '') <> 'admin' loop
    update public.profiles set status = 'SUSPENDED' where id = r.id;
    update auth.users set banned_until = 'infinity' where id = r.id;
    insert into public.user_status_log (user_id, old_status, new_status, reason, admin_id) values (r.id, r.status, 'SUSPENDED', 'Sentinelle : adresse e-mail ni Gmail ni iCloud', null);
    insert into public.security_events (kind, sev, email, user_id) values ('SENTINEL_BLOCK', 2, lower(r.email), r.id);
  end loop;
  /* le crochet d'inscription écrit ses lignes sans gravité : elle est posée ici, sans toucher au crochet */
  update public.security_events set sev = case when kind = 'IP_QUARANTINED' then 2 else 0 end where created_at > public._sentinel_from('signup') and sev = 1 and kind in ('SIGNUP_OK', 'IP_RELEASED', 'IP_QUARANTINED');
  return (select count(*) from public.profiles);
end $$;

/* ---------- 2. connexions ---------- */
create or replace function public._sentinel_login() returns bigint language plpgsql security definer set search_path = '' as $$
declare v_from timestamptz := public._sentinel_from('login'); s record; e record; n bigint := 0; v_dev text; v_net text; v_known boolean; v_any boolean; v_admin boolean; v_owner uuid := (select user_id from public.platform_owner limit 1);
begin
  for s in select x.id, x.user_id, x.user_agent, host(x.ip) ip, x.created_at, lower(u.email) email from auth.sessions x join auth.users u on u.id = x.user_id where x.created_at > v_from order by x.created_at loop
    n := n + 1; v_dev := public._ua_device(s.user_agent); v_net := public._ip_net(s.ip);
    insert into public.security_events (kind, sev, dedupe, user_id, ip, email, detail, created_at) values ('LOGIN_OK', 0, 'login:' || s.id, s.user_id, s.ip, s.email, jsonb_build_object('device', v_dev), s.created_at) on conflict (dedupe) where dedupe is not null do nothing;
    continue when not found;
    select coalesce(bool_or(d.device = v_dev), false), count(*) > 0 into v_known, v_any from public.security_devices d where d.user_id = s.user_id;
    insert into public.security_devices as d (user_id, device, net, first_at, last_at) values (s.user_id, v_dev, v_net, s.created_at, s.created_at)
      on conflict (user_id, device, net) do update set last_at = greatest(d.last_at, excluded.last_at), sessions = d.sessions + 1;
    if v_any and not v_known then
      v_admin := exists (select 1 from public.profiles p where p.id = s.user_id and p.role = 'admin');
      perform public._sentinel_alert('LOGIN_NEW_DEVICE', case when v_admin then 3 else 2 end, 'dev:' || s.user_id || ':' || v_dev, s.user_id, s.ip, s.email, jsonb_build_object('device', v_dev, 'admin', nullif(v_admin, false)), s.created_at);
    end if;
    if exists (select 1 from public.security_blocklist b where b.ip = s.ip and b.until > s.created_at) then
      perform public._sentinel_alert('LOGIN_QUARANTINED', 2, 'lq:' || s.id, s.user_id, s.ip, s.email, jsonb_build_object('device', v_dev), s.created_at);
    end if;
  end loop;
  /* mots de passe faux, signalés par nos pages de connexion : 5 sur un compte, ou 10 depuis une adresse, en 30 minutes */
  for e in select x.user_id, max(x.email) email, max(x.ip) ip, count(*) c from public.security_events x where x.kind = 'LOGIN_FAILED' and x.detail ->> 'why' = 'password' and x.user_id is not null and x.created_at > now() - interval '30 minutes' group by x.user_id having count(*) >= 5 loop
    /* grave si c'est un compte administrateur ou si cela continue ; sinon, souvent un mot de passe oublié : à regarder */
    v_admin := exists (select 1 from public.profiles p where p.id = e.user_id and p.role = 'admin');
    perform public._sentinel_alert('LOGIN_ATTACK', case when v_admin or e.c >= 15 then 3 else 2 end, 'la:' || e.user_id || ':' || case when e.c >= 15 then '+' else '' end || to_char(now(), 'YYYYMMDDHH24'), e.user_id, e.ip, e.email, jsonb_build_object('n', e.c, 'admin', nullif(v_admin, false)));
  end loop;
  for e in select x.ip, count(*) c, count(distinct coalesce(x.email, '')) m from public.security_events x where x.kind = 'LOGIN_FAILED' and x.detail ->> 'why' = 'password' and x.created_at > now() - interval '30 minutes' group by x.ip having count(*) >= 10 loop
    perform public._sentinel_alert('LOGIN_ATTACK', case when e.m >= 3 or e.c >= 20 then 3 else 2 end, 'li:' || e.ip || ':' || to_char(now(), 'YYYYMMDDHH24'), null, e.ip, null, jsonb_build_object('n', e.c, 'accounts', e.m));
  end loop;
  /* une personne qui n'arrive pas à entrer parce que son e-mail n'est pas confirmé */
  for e in select x.user_id, max(x.email) email, max(x.ip) ip, count(*) c from public.security_events x join auth.users u on u.id = x.user_id where x.kind = 'LOGIN_FAILED' and x.detail ->> 'why' = 'unconfirmed' and u.email_confirmed_at is null and x.created_at > now() - interval '24 hours' group by x.user_id having count(*) >= 2 loop
    perform public._sentinel_alert('LOGIN_STUCK', 2, 'ls:' || e.user_id, e.user_id, e.ip, e.email, jsonb_build_object('n', e.c));
  end loop;
  /* trois comptes ou plus depuis la même adresse en 24 heures ; les adresses du propriétaire (30 jours) ne comptent pas */
  for e in select x.ip, count(distinct x.user_id) c, jsonb_agg(distinct p.yor_id) ids from public.security_events x join public.profiles p on p.id = x.user_id
    where x.kind = 'LOGIN_OK' and x.ip is not null and x.created_at > now() - interval '24 hours'
      and not exists (select 1 from public.security_events o where o.kind = 'LOGIN_OK' and o.ip = x.ip and o.user_id = v_owner and o.created_at > now() - interval '30 days')
    group by x.ip having count(distinct x.user_id) >= 3 loop
    perform public._sentinel_alert('MULTI_ACCOUNT', 2, 'mu:' || e.ip || ':' || to_char(now(), 'YYYYMMDD'), null, e.ip, null, jsonb_build_object('n', e.c, 'ids', e.ids));
  end loop;
  return n;
end $$;

/* ---------- 3. codes personnels ---------- */
create or replace function public._sentinel_code() returns bigint language plpgsql security definer set search_path = '' as $$
declare c record;
begin
  for c in select k.user_id, k.failed_attempts, k.locked_until, coalesce(p.role = 'admin', false) adm from public.pin_credentials k left join public.profiles p on p.id = k.user_id where k.failed_attempts >= 3 or k.locked_until > now() loop
    if c.locked_until > now() then
      perform public._sentinel_alert('PIN_LOCKED', case when c.adm then 3 else 2 end, 'pl:' || c.user_id || ':' || extract(epoch from c.locked_until)::bigint, c.user_id, null, null, jsonb_build_object('until', c.locked_until, 'admin', nullif(c.adm, false)));
    else
      perform public._sentinel_alert('PIN_FAILS', 2, 'pf:' || c.user_id || ':' || to_char(now(), 'YYYYMMDDHH24'), c.user_id, null, null, jsonb_build_object('n', c.failed_attempts));
    end if;
  end loop;
  return (select count(*) from public.pin_credentials);
end $$;

/* ---------- 4. retraits ---------- */
create or replace function public._sentinel_withdraw() returns bigint language plpgsql security definer set search_path = '' as $$
declare v_from timestamptz := public._sentinel_from('withdraw'); v_big numeric := public._setting_num('sentinel_big_usd', 10000); w record; n bigint := 0; v_usd numeric; v_dev text; v_ids jsonb; v_cut text;
begin
  for w in select 'crypto' src, c.id, c.user_id, c.asset, c.network net, c.address dest, c.amount, c.status, c.reference ref, c.created_at at from public.crypto_withdrawals c
      union all select 'bank', b.id, b.user_id, b.currency, b.bank_code, b.account_number, b.amount, b.status, b.reference, b.created_at from public.withdrawal_requests b loop
    n := n + 1;
    if w.at > v_from then
      v_usd := public._sentinel_usd(w.asset, w.amount); v_cut := case when length(w.dest) > 12 then left(w.dest, 6) || '…' || right(w.dest, 4) else w.dest end;
      if v_usd >= v_big then perform public._sentinel_alert('WD_BIG', 2, 'wb:' || w.id, w.user_id, null, null, jsonb_build_object('ref', w.ref, 'amount', w.amount, 'asset', w.asset, 'usd', v_usd), w.at); end if;
      if (select count(*) from (select created_at from public.crypto_withdrawals where user_id = w.user_id union all select created_at from public.withdrawal_requests where user_id = w.user_id) q where q.created_at between w.at - interval '1 hour' and w.at) >= 3 then
        perform public._sentinel_alert('WD_BURST', 2, 'wr:' || w.user_id || ':' || to_char(w.at, 'YYYYMMDDHH24'), w.user_id, null, null, jsonb_build_object('ref', w.ref), w.at);
      end if;
      /* retrait demandé moins de 24 heures après la première connexion d'un nouvel appareil, sur un compte qui en avait déjà un */
      select d.device into v_dev from public.security_devices d where d.user_id = w.user_id and d.first_at between w.at - interval '24 hours' and w.at
        and exists (select 1 from public.security_devices o where o.user_id = d.user_id and o.device <> d.device and o.first_at < d.first_at) and not exists (select 1 from public.security_devices o where o.user_id = d.user_id and o.device = d.device and o.first_at < d.first_at) order by d.first_at desc limit 1;
      if found then perform public._sentinel_alert('WD_NEW_DEVICE', 3, 'wn:' || w.id, w.user_id, null, null, jsonb_build_object('ref', w.ref, 'amount', w.amount, 'asset', w.asset, 'usd', v_usd, 'device', v_dev), w.at); end if;
      /* la même destination déjà utilisée par un autre compte */
      select jsonb_agg(distinct p.yor_id) into v_ids from (select user_id from public.crypto_withdrawals where w.src = 'crypto' and lower(address) = lower(w.dest) union select user_id from public.external_wallets where w.src = 'crypto' and lower(address) = lower(w.dest)
        union select user_id from public.withdrawal_requests where w.src = 'bank' and account_number = w.dest and bank_code = w.net) q join public.profiles p on p.id = q.user_id where q.user_id <> w.user_id;
      if v_ids is not null then perform public._sentinel_alert('WD_SHARED', 2, 'ws:' || w.id, w.user_id, null, null, jsonb_build_object('ref', w.ref, 'to', v_cut, 'ids', v_ids), w.at); end if;
    end if;
    if w.status in ('PENDING', 'APPROVED', 'PROCESSING') and w.at < now() - interval '24 hours' then
      perform public._sentinel_alert('WD_WAITING', 2, 'ww:' || w.id, w.user_id, null, null, jsonb_build_object('ref', w.ref, 'amount', w.amount, 'asset', w.asset, 'since', w.at));
    end if;
  end loop;
  return n;
end $$;

/* ---------- 5. mouvements d'argent ---------- */
create or replace function public._sentinel_money() returns bigint language plpgsql security definer set search_path = '' as $$
declare v_from timestamptz := public._sentinel_from('money'); v_big numeric := public._setting_num('sentinel_big_usd', 10000); t record; n bigint := 0; v_usd numeric; d jsonb;
begin
  for t in select x.id, x.reference, x.kind, x.sender_id, x.receiver_id, x.asset, x.amount, x.created_at from public.transactions x where x.created_at > v_from and coalesce(x.meta ->> 'demo', '') <> 'true' order by x.created_at loop
    n := n + 1; v_usd := public._sentinel_usd(t.asset, t.amount); d := jsonb_build_object('ref', t.reference, 'amount', t.amount, 'asset', t.asset, 'usd', v_usd);
    if t.kind = 'ADMIN_DEPOSIT' then
      /* solde ajouté à la main dans la console : aucun argent n'est entré du seul fait de cette écriture */
      perform public._sentinel_alert('CREDIT_MANUAL', case when v_usd >= v_big then 2 else 1 end, 'cm:' || t.id, coalesce(t.receiver_id, t.sender_id), null, null, d, t.created_at);
    elsif v_usd >= v_big and t.kind not in ('CRYPTO_SEND', 'BANK_WITHDRAWAL') then
      perform public._sentinel_alert('TX_BIG', 2, 'tb:' || t.id, t.sender_id, null, null, d, t.created_at);
    end if;
    if t.sender_id is not null and (select count(*) from public.transactions q where q.sender_id = t.sender_id and q.created_at between t.created_at - interval '10 minutes' and t.created_at) >= 12 then
      perform public._sentinel_alert('TX_BURST', 2, 'tr:' || t.sender_id || ':' || to_char(t.created_at, 'YYYYMMDDHH24'), t.sender_id, null, null, jsonb_build_object('ref', t.reference), t.created_at);
    end if;
  end loop;
  return n;
end $$;

/* ---------- 6. registre et soldes ---------- */
create or replace function public._sentinel_ledger() returns bigint language plpgsql security definer set search_path = '' as $$
declare b public.amvora_blocks; v_prev text := repeat('0', 64); h bigint := 0; v_root text; v_n int; v_bad bigint; v_alt bigint; n bigint; r record;
begin
  /* toute la chaîne est recalculée : numéro, empreinte précédente, racine, nombre d'opérations, empreinte du bloc, puis chaque opération */
  for b in select * from public.amvora_blocks order by height loop
    select encode(sha256(convert_to(coalesce(string_agg(digest, '' order by idx), ''), 'UTF8')), 'hex'), count(*) into v_root, v_n from public.amvora_entries where block = b.height;
    if b.height <> h or b.prev_hash <> v_prev or b.root <> v_root or b.n <> v_n or b.hash <> public._amvora_hash(b.height, b.prev_hash, b.root, b.n, b.sealed_at) then v_bad := h; exit; end if;
    v_prev := b.hash; h := h + 1;
  end loop;
  select count(*) filter (where e.digest <> public._amvora_digest(t, e.status)), count(*) into v_alt, n from public.amvora_entries e join public.transactions t on t.id = e.transaction_id;
  if v_bad is not null or v_alt > 0 then
    perform public._sentinel_alert('CHAIN_BROKEN', 3, 'cb:' || to_char(now(), 'YYYYMMDD') || ':' || coalesce(v_bad, -1) || ':' || v_alt, null, null, null, jsonb_build_object('block', v_bad, 'altered', v_alt));
  end if;
  /* solde = disponible + réservé, et jamais négatif */
  for r in select user_id, currency asset, sum(balance) bal from public.accounts where balance is distinct from available_balance + reserved_balance or balance < 0 or available_balance < 0 or reserved_balance < 0 group by 1, 2
      union all select user_id, asset, sum(balance) from public.crypto_wallets where balance is distinct from available_balance + locked_balance or balance < 0 or available_balance < 0 or locked_balance < 0 group by 1, 2 loop
    perform public._sentinel_alert('BALANCE_ODD', 3, 'bo:' || r.user_id || ':' || r.asset || ':' || to_char(now(), 'YYYYMMDD'), r.user_id, null, null, jsonb_build_object('asset', r.asset, 'amount', r.bal));
  end loop;
  /* le solde affiché = le dernier solde écrit au grand livre : un solde changé sans écriture se voit ici */
  for r in with l as (select distinct on (user_id, asset) user_id, asset, balance_after from public.ledger_entries order by user_id, asset, id desc),
        a as (select user_id, currency asset, sum(balance) bal from public.accounts group by 1, 2 union all select user_id, asset, sum(balance) from public.crypto_wallets group by 1, 2)
      select a.user_id, a.asset, a.bal, l.balance_after from a left join l using (user_id, asset) where a.bal <> coalesce(l.balance_after, 0) loop
    perform public._sentinel_alert('LEDGER_GAP', 3, 'lg:' || r.user_id || ':' || r.asset || ':' || to_char(now(), 'YYYYMMDD'), r.user_id, null, null, jsonb_build_object('asset', r.asset, 'amount', r.bal, 'book', coalesce(r.balance_after, 0)));
  end loop;
  return n + (select count(*) from public.accounts) + (select count(*) from public.crypto_wallets);
end $$;

/* ---------- 7. droits d'administrateur et réglages ---------- */
create or replace function public._sentinel_admin() returns bigint language plpgsql security definer set search_path = '' as $$
declare v_from timestamptz := public._sentinel_from('admin'); v_old jsonb := (select mark -> 'admins' from public.sentinels where id = 'admin'); r record; n bigint := 0;
begin
  for r in select id from public.profiles where role = 'admin' loop
    n := n + 1; if v_old is not null and not v_old ? r.id::text then perform public._sentinel_alert('ADMIN_ADDED', 3, 'aa:' || r.id || ':' || to_char(now(), 'YYYYMMDDHH24MI'), r.id); end if;
  end loop;
  for r in select x.v::uuid id from jsonb_array_elements_text(coalesce(v_old, '[]'::jsonb)) x(v) where not exists (select 1 from public.profiles p where p.id = x.v::uuid and p.role = 'admin') loop
    perform public._sentinel_alert('ADMIN_REMOVED', 3, 'ar:' || r.id || ':' || to_char(now(), 'YYYYMMDDHH24MI'), r.id);
  end loop;
  update public.sentinels set mark = mark || jsonb_build_object('admins', (select coalesce(jsonb_agg(id), '[]'::jsonb) from public.profiles where role = 'admin')) where id = 'admin';
  /* mot de passe, e-mail ou code d'un administrateur changé */
  for r in select g.id, g.user_id, g.email_type, g.created_at from public.email_logs g join public.profiles p on p.id = g.user_id and p.role = 'admin' where g.created_at > v_from and g.email_type in ('SEC_PASSWORD_CHANGED', 'SEC_EMAIL_CHANGED', 'SEC_PIN_CHANGED') loop
    perform public._sentinel_alert('ADMIN_SECRET', 3, 'as:' || r.id, r.user_id, null, null, jsonb_build_object('what', r.email_type), r.created_at);
  end loop;
  for r in select key, updated_at, updated_by from public.app_settings where updated_at > v_from loop
    n := n + 1; perform public._sentinel_alert('SETTING_CHANGED', 1, 'st:' || r.key || ':' || extract(epoch from r.updated_at)::bigint, r.updated_by, null, null, jsonb_build_object('key', r.key), r.updated_at);
  end loop;
  return n;
end $$;

/* ---------- 8. visites ---------- */
create or replace function public._sentinel_visit() returns bigint language plpgsql security definer set search_path = '' as $$
declare v_from timestamptz := public._sentinel_from('visit'); r record;
begin
  for r in select ip, sum(hits) h, count(*) c from public.site_visits where last_at > now() - interval '30 minutes' group by ip having sum(hits) >= 300 or count(*) >= 40 loop
    perform public._sentinel_alert('VISIT_FLOOD', 2, 'vf:' || r.ip || ':' || to_char(now(), 'YYYYMMDDHH24'), null, r.ip, null, jsonb_build_object('n', greatest(r.h, r.c)));
  end loop;
  return (select count(*) from public.site_visits where last_at > v_from);
end $$;

/* ---------- 9. tâches, e-mails, registre, demandes qui attendent ---------- */
create or replace function public._sentinel_system() returns bigint language plpgsql security definer set search_path = '' as $$
declare v_run bigint := coalesce((select (mark ->> 'run')::bigint from public.sentinels where id = 'system'), 0); v_max bigint; r record; n bigint := 0;
begin
  select coalesce(max(runid), v_run) into v_max from cron.job_run_details;
  /* les lignes en cours seront relues au passage suivant */
  for r in select d.jobid, coalesce(j.jobname, d.jobid::text) job, count(*) c, count(*) filter (where d.status = 'failed') bad, max(left(d.return_message, 140)) filter (where d.status = 'failed') msg, max(coalesce(d.end_time, d.start_time)) filter (where d.status = 'failed') at from cron.job_run_details d left join cron.job j on j.jobid = d.jobid where d.runid > v_run - 40 and coalesce(d.end_time, d.start_time) > (select created_at from public.sentinels where id = 'system') group by 1, 2 loop
    n := n + r.c; if r.bad > 0 then perform public._sentinel_alert('CRON_FAILED', 2, 'cf:' || r.jobid || ':' || to_char(coalesce(r.at, now()), 'YYYYMMDDHH24'), null, null, null, jsonb_build_object('job', r.job, 'why', r.msg), r.at); end if;
  end loop;
  update public.sentinels set mark = mark || jsonb_build_object('run', v_max) where id = 'system';
  select count(*) c, min(created_at) a into r from public.email_logs where status not in ('SENT', 'SKIPPED') and created_at between now() - interval '3 days' and now() - interval '20 minutes';
  if r.c > 0 then perform public._sentinel_alert('EMAIL_STUCK', 2, 'es:' || to_char(now(), 'YYYYMMDD'), null, null, null, jsonb_build_object('n', r.c, 'since', r.a)); end if;
  select count(*) c, min(coalesce(t.confirmed_at, t.created_at)) a into r from public.transactions t where t.status in ('CONFIRMED', 'COMPLETED', 'REFUNDED') and coalesce(t.meta ->> 'demo', '') <> 'true' and coalesce(t.confirmed_at, t.created_at) < now() - interval '10 minutes'
    and not exists (select 1 from public.amvora_entries e where e.transaction_id = t.id and e.status = t.status);
  if r.c > 0 then perform public._sentinel_alert('SEAL_LATE', 2, 'sl:' || to_char(now(), 'YYYYMMDDHH24'), null, null, null, jsonb_build_object('n', r.c, 'since', r.a)); end if;
  for r in select id, user_id, created_at from public.kyc_submissions where status = 'PENDING' and created_at < now() - interval '48 hours' loop
    perform public._sentinel_alert('KYC_WAITING', 2, 'kw:' || r.id, r.user_id, null, null, jsonb_build_object('since', r.created_at));
  end loop;
  for r in select id, user_id, reference, amount, currency, created_at from public.service_requests where status = 'PENDING' and created_at < now() - interval '24 hours' loop
    perform public._sentinel_alert('SERVICE_WAITING', 2, 'sw:' || r.id, r.user_id, null, null, jsonb_build_object('ref', r.reference, 'amount', r.amount, 'asset', r.currency, 'since', r.created_at));
  end loop;
  return n;
end $$;

/* ---------- le passage, chaque minute ---------- */
create or replace function public.sentinel_sweep() returns integer language plpgsql security definer set search_path = '' as $$
declare g text; c bigint; t0 timestamptz; made integer := 0; o uuid; e record;
begin
  if not pg_try_advisory_xact_lock(hashtextextended('amvora_sentinels', 7)) then return 0; end if;
  for g in select id from public.sentinels order by ord loop
    t0 := clock_timestamp();
    begin
      execute format('select public.%I()', '_sentinel_' || g) into c;
      update public.sentinels set last_run = now(), last_ms = (extract(epoch from clock_timestamp() - t0) * 1000)::int, last_checked = c, runs = runs + 1, mark = mark || jsonb_build_object('at', now()) where id = g;
    exception when others then
      update public.sentinels set last_error = left(sqlerrm, 200), error_at = now() where id = g;
      raise warning 'sentinelle % : %', g, sqlerrm;
    end;
  end loop;
  /* une alerte grave arrive sur le téléphone du propriétaire, au plus cinq par passage */
  select user_id into o from public.platform_owner limit 1;
  if o is not null then
    for e in select x.id, x.kind, x.email, x.ip, x.detail, p.yor_id from public.security_events x left join public.profiles p on p.id = x.user_id where x.sev >= 3 and x.notified_at is null and x.created_at > now() - interval '1 day' order by x.id limit 5 loop
      insert into public.notifications (user_id, type, title, message, data) values (o, 'SECURITY_ALERT', 'Sentinel', concat_ws(' · ', e.kind, e.email, e.ip), jsonb_strip_nulls(jsonb_build_object('kind', e.kind, 'event', e.id, 'email', e.email, 'ip', e.ip, 'yor_id', e.yor_id) || coalesce(e.detail, '{}'::jsonb)));
      update public.security_events set notified_at = now() where id = e.id; made := made + 1;
    end loop;
  end if;
  return made;
end $$;

/* ---------- connexion refusée, signalée par nos trois pages de connexion ----------
   Supabase Auth ne garde pas les échecs dans la base : seules nos pages peuvent les signaler. Quelqu'un qui attaque sans passer par nos pages n'y apparaît donc pas
   (Supabase limite lui-même ces essais). La réponse est toujours vide : elle ne dit jamais si un compte existe. */
create or replace function public.login_failed(p_site text, p_email text default '', p_why text default 'password') returns void language plpgsql security definer set search_path = '' as $$
declare h json := nullif(current_setting('request.headers', true), '')::json; v_ip text; v_mail text := lower(left(btrim(coalesce(p_email, '')), 120)); v_uid uuid;
begin
  v_ip := left(coalesce(h ->> 'cf-connecting-ip', btrim(split_part(h ->> 'x-forwarded-for', ',', 1)), ''), 60);
  if v_ip = '' then return; end if;
  /* bornes : personne ne peut remplir la table */
  if (select count(*) from public.security_events where ip = v_ip and kind = 'LOGIN_FAILED' and created_at > now() - interval '1 hour') >= 40 then return; end if;
  if (select count(*) from public.security_events where kind = 'LOGIN_FAILED' and created_at > now() - interval '1 hour') >= 1500 then return; end if;
  select id into v_uid from auth.users where lower(email) = v_mail limit 1;
  /* une adresse qui n'est pas celle d'un compte est masquée ; ce qui n'est pas une adresse (un mot de passe tapé au mauvais endroit) n'est jamais gardé */
  insert into public.security_events (kind, sev, ip, email, user_id, detail) values ('LOGIN_FAILED', 1, v_ip,
    case when v_uid is not null then v_mail when v_mail ~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' then left(split_part(v_mail, '@', 1), 2) || '***@' || split_part(v_mail, '@', 2) end, v_uid,
    jsonb_build_object('why', case when p_why in ('password', 'unconfirmed', 'blocked') then p_why else 'password' end, 'site', case when p_site in ('app', 'exchange', 'tartaros') then p_site else 'app' end, 'device', public._ua_device(h ->> 'user-agent'), 'known', v_uid is not null));
end $$;

/* ---------- ce que la console lit ---------- */
create or replace function public.admin_sentinel(p_days integer default 30) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_d integer := least(greatest(coalesce(p_days, 30), 7), 90); z constant text := 'Asia/Muscat'; v_day date := (now() at time zone 'Asia/Muscat')::date; v_from timestamptz;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  v_from := (v_day - (v_d - 1))::timestamp at time zone z;
  return jsonb_build_object('at', now(), 'days', v_d, 'since', (select min(created_at) from public.sentinels),
    'guards', (select jsonb_agg(jsonb_build_object('id', s.id, 'at', s.last_run, 'ms', s.last_ms, 'n', s.last_checked, 'runs', s.runs, 'err', case when s.error_at >= coalesce(s.last_run, '-infinity'::timestamptz) then s.last_error end,
        'open', coalesce(k.o, 0), 'all', coalesce(k.a, 0), 'last', k.l) order by s.ord) from public.sentinels s left join lateral (select count(*) filter (where e.seen_at is null and e.sev >= 2) o, count(*) filter (where e.sev >= 2 and e.created_at >= v_from) a, max(e.created_at) filter (where e.sev >= 2) l
          from public.security_events e where public._sentinel_of(e.kind) = s.id) k on true),
    'series', (select jsonb_agg(jsonb_build_object('d', g.d, 'new', coalesce(u.n, 0), 'no', coalesce(e.no, 0), 'in', coalesce(e.ok, 0), 'bad', coalesce(e.bad, 0), 'al', coalesce(e.al, 0), 'vis', coalesce(v.n, 0)) order by g.d)
        from (select generate_series(v_day - (v_d - 1), v_day, interval '1 day')::date d) g
        left join (select (created_at at time zone z)::date d, count(*) n from auth.users where created_at >= v_from group by 1) u on u.d = g.d
        left join (select (created_at at time zone z)::date d, count(*) filter (where kind in ('SIGNUP_DOMAIN', 'SIGNUP_QUARANTINE')) no, count(*) filter (where kind = 'LOGIN_OK') ok, count(*) filter (where kind = 'LOGIN_FAILED') bad, count(*) filter (where sev >= 2) al from public.security_events where created_at >= v_from group by 1) e on e.d = g.d
        left join (select (last_at at time zone z)::date d, count(*) n from public.site_visits where last_at >= v_from group by 1) v on v.d = g.d),
    'heat', (select coalesce(jsonb_agg(jsonb_build_object('w', w, 'h', h, 'n', n)), '[]'::jsonb) from (select extract(isodow from created_at at time zone z)::int - 1 w, extract(hour from created_at at time zone z)::int h, count(*) n from public.security_events where kind in ('LOGIN_OK', 'LOGIN_FAILED') and created_at >= v_from group by 1, 2) q),
    'kinds', (select coalesce(jsonb_agg(jsonb_build_object('k', kind, 'n', n) order by n desc), '[]'::jsonb) from (select kind, count(*) n from public.security_events where sev >= 1 and created_at >= v_from group by 1) q),
    'devices', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n, 'u', u) order by n desc), '[]'::jsonb) from (select device k, sum(sessions) n, count(distinct user_id) u from public.security_devices group by 1) q),
    'nets', (select coalesce(jsonb_agg(jsonb_build_object('ip', ip, 'n', n, 'u', u, 'bad', bad) order by n desc), '[]'::jsonb) from (select ip, count(*) n, count(distinct user_id) u, count(*) filter (where kind = 'LOGIN_FAILED') bad from public.security_events where kind in ('LOGIN_OK', 'LOGIN_FAILED') and ip is not null and created_at >= v_from group by 1 order by 2 desc limit 8) q),
    'logins', (select coalesce(jsonb_agg(jsonb_build_object('ok', q.kind = 'LOGIN_OK', 'why', q.detail ->> 'why', 'site', q.detail ->> 'site', 'device', q.detail ->> 'device', 'email', q.email, 'ip', q.ip, 'yorId', p.yor_id, 'at', q.created_at) order by q.created_at desc), '[]'::jsonb)
        from (select * from public.security_events where kind in ('LOGIN_OK', 'LOGIN_FAILED') order by created_at desc limit 80) q left join public.profiles p on p.id = q.user_id),
    'alerts', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'kind', q.kind, 'sev', q.sev, 'email', q.email, 'ip', q.ip, 'yorId', p.yor_id, 'detail', q.detail, 'seen', q.seen_at is not null, 'at', q.created_at) order by (q.seen_at is null and q.sev >= 2) desc, q.created_at desc), '[]'::jsonb)
        from (select * from public.security_events where sev >= 1 and kind <> 'LOGIN_FAILED' order by (seen_at is null and sev >= 2) desc, created_at desc limit 80) q left join public.profiles p on p.id = q.user_id),
    'open', (select count(*) from public.security_events where sev >= 2 and seen_at is null),
    'blocked', (select count(*) from public.profiles where status = 'SUSPENDED'),
    'quarantine', (select coalesce(jsonb_agg(jsonb_build_object('ip', ip, 'reason', reason, 'until', until, 'hits', hits) order by until desc), '[]'::jsonb) from public.security_blocklist where until > now()),
    /* points à renforcer, comptés maintenant */
    'weak', jsonb_build_object('members', (select count(*) from public.profiles where status = 'ACTIVE'), 'admins', (select count(*) from public.profiles where role = 'admin'),
      'adminMfa', (select count(distinct p.id) from public.profiles p join auth.mfa_factors f on f.user_id = p.id and f.status = 'verified' where p.role = 'admin'),
      'mfa', (select count(distinct f.user_id) from auth.mfa_factors f where f.status = 'verified'), 'pin', (select count(*) from public.pin_credentials k join public.profiles p on p.id = k.user_id and p.status = 'ACTIVE'),
      'unconfirmed', (select count(*) from auth.users u join public.profiles p on p.id = u.id and p.status = 'ACTIVE' where u.email_confirmed_at is null), 'sessions', (select count(*) from auth.sessions),
      'old', (select count(*) from auth.sessions where coalesce(refreshed_at::timestamptz, updated_at, created_at) < now() - interval '30 days'), 'me', exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')));
end $$;

-- une alerte vue (ou toutes) : elle reste dans l'historique
create or replace function public.admin_sentinel_seen(p_id bigint default null) returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.security_events set seen_at = now() where seen_at is null and sev >= 1 and (p_id is null or id = p_id); get diagnostics n = row_count; return n;
end $$;

-- les graphiques de la console : de vraies lignes, comptées par jour (heure de Mascate), valeurs en dollars
create or replace function public.admin_charts(p_days integer default 30) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_d integer := least(greatest(coalesce(p_days, 30), 7), 365); z constant text := 'Asia/Muscat'; v_day date := (now() at time zone 'Asia/Muscat')::date; v_from timestamptz;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  v_from := (v_day - (v_d - 1))::timestamp at time zone z;
  return jsonb_build_object('at', now(), 'days', v_d,
    'series', (select jsonb_agg(jsonb_build_object('d', g.d, 'n', coalesce(t.n, 0), 'usd', coalesce(t.usd, 0), 'cr', coalesce(t.cr, 0), 'new', coalesce(u.n, 0), 'tot', (select count(*) from public.profiles p where p.created_at < (g.d + 1)::timestamp at time zone z), 'mail', coalesce(m.ok, 0), 'mailBad', coalesce(m.bad, 0)) order by g.d)
        from (select generate_series(v_day - (v_d - 1), v_day, interval '1 day')::date d) g
        left join (select (x.created_at at time zone z)::date d, count(*) filter (where x.kind <> 'ADMIN_DEPOSIT') n, sum(public._sentinel_usd(x.asset, x.amount)) filter (where x.kind <> 'ADMIN_DEPOSIT') usd, sum(public._sentinel_usd(x.asset, x.amount)) filter (where x.kind = 'ADMIN_DEPOSIT') cr
          from public.transactions x where x.created_at >= v_from and coalesce(x.meta ->> 'demo', '') <> 'true' group by 1) t on t.d = g.d
        left join (select (created_at at time zone z)::date d, count(*) n from public.profiles where created_at >= v_from group by 1) u on u.d = g.d
        left join (select (created_at at time zone z)::date d, count(*) filter (where status = 'SENT') ok, count(*) filter (where status in ('FAILED', 'PENDING', 'SENDING')) bad from public.email_logs where created_at >= v_from group by 1) m on m.d = g.d),
    'types', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n, 'usd', usd) order by n desc), '[]'::jsonb) from (select public._explorer_type(x) k, count(*) n, sum(public._sentinel_usd(x.asset, x.amount)) usd from public.transactions x where x.created_at >= v_from and coalesce(x.meta ->> 'demo', '') <> 'true' group by 1) q),
    'heat', (select coalesce(jsonb_agg(jsonb_build_object('w', w, 'h', h, 'n', n)), '[]'::jsonb) from (select extract(isodow from created_at at time zone z)::int - 1 w, extract(hour from created_at at time zone z)::int h, count(*) n from public.transactions where created_at >= v_from and coalesce(meta ->> 'demo', '') <> 'true' group by 1, 2) q),
    'held', (select coalesce(jsonb_agg(jsonb_build_object('a', a, 'n', n, 'u', u, 'usd', public._sentinel_usd(a, n)) order by public._sentinel_usd(a, n) desc nulls last), '[]'::jsonb) from (select currency a, sum(balance) n, count(*) u from public.accounts where balance > 0 group by 1 union all select asset, sum(balance), count(distinct user_id) from public.crypto_wallets where balance > 0 group by 1) q),
    'credits', (select coalesce(jsonb_agg(jsonb_build_object('a', asset, 'n', n, 'c', c, 'usd', public._sentinel_usd(asset, n)) order by public._sentinel_usd(asset, n) desc nulls last), '[]'::jsonb) from (select asset, sum(amount) n, count(*) c from public.transactions where kind = 'ADMIN_DEPOSIT' and coalesce(meta ->> 'demo', '') <> 'true' group by 1) q),
    'wd', (select coalesce(jsonb_agg(jsonb_build_object('s', s, 'n', n, 'usd', usd, 'old', old)), '[]'::jsonb) from (select status s, count(*) n, sum(usd) usd, min(created_at) filter (where status in ('PENDING', 'APPROVED', 'PROCESSING')) old from (select status, public._sentinel_usd(asset, amount) usd, created_at from public.crypto_withdrawals union all select status, public._sentinel_usd(currency, amount), created_at from public.withdrawal_requests) w group by 1) q),
    'top', (select coalesce(jsonb_agg(jsonb_build_object('id', yor_id, 'n', n, 'usd', usd) order by n desc), '[]'::jsonb) from (select p.yor_id, count(*) n, sum(public._sentinel_usd(x.asset, x.amount)) usd from public.transactions x join public.profiles p on p.id = x.sender_id where x.created_at >= v_from and coalesce(x.meta ->> 'demo', '') <> 'true' group by 1 order by 2 desc limit 8) q));
end $$;

/* ---------- corrections ---------- */
-- la console d'une application pas encore à jour lit toujours cette fonction : « dernier contrôle » est enfin le vrai dernier passage
create or replace function public.admin_security_overview() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'last24h', (select coalesce(jsonb_object_agg(kind, n), '{}'::jsonb) from (select kind, count(*) n from public.security_events where created_at > now() - interval '24 hours' group by kind) s),
    'total', (select coalesce(jsonb_object_agg(kind, n), '{}'::jsonb) from (select kind, count(*) n from public.security_events group by kind) s),
    'blockedAccounts', (select count(*) from public.profiles where status = 'SUSPENDED'),
    'quarantine', (select coalesce(jsonb_agg(jsonb_build_object('ip', ip, 'reason', reason, 'until', until, 'hits', hits) order by until desc), '[]'::jsonb) from public.security_blocklist where until > now()),
    'events', (select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'email', email, 'ip', ip, 'yorId', (select p.yor_id from public.profiles p where p.id = e.user_id), 'at', created_at) order by created_at desc), '[]'::jsonb)
               from (select * from public.security_events where kind in ('SIGNUP_DOMAIN', 'SIGNUP_QUARANTINE', 'IP_QUARANTINED', 'SENTINEL_BLOCK', 'IP_RELEASED') order by created_at desc limit 40) e),
    'lastSweep', (select max(last_run) from public.sentinels));
end $$;
-- l'alerte grave part aussi en notification sur le téléphone
do $$ declare d text := pg_get_functiondef('public._push_on_notification()'::regprocedure);
begin
  if strpos(d, 'SECURITY_ALERT') = 0 then
    if strpos(d, '''TOPUP_CONFIRMED'')') = 0 then raise exception '_push_on_notification a changé'; end if;
    execute replace(d, '''TOPUP_CONFIRMED'')', '''TOPUP_CONFIRMED'',''SECURITY_ALERT'')');
  end if;
end $$;
-- trois fonctions sans chemin de recherche fixe ; la liste des visites (déjà réservée au propriétaire) n'a pas à être appelable sans compte
alter function public._bn_clean_name(text) set search_path = '';
alter function public._bn_json(public.beneficiary_directory) set search_path = '';
alter function public.bm_agent_log_append_only() set search_path = '';
revoke execute on function public.visit_list(integer) from anon, public;

/* ---------- droits ---------- */
revoke all on function public._ua_device(text), public._ip_net(text), public._sentinel_from(text), public._sentinel_of(text), public._sentinel_usd(text, numeric), public._sentinel_alert(text, integer, text, uuid, text, text, jsonb, timestamptz),
  public._sentinel_signup(), public._sentinel_login(), public._sentinel_code(), public._sentinel_withdraw(), public._sentinel_money(), public._sentinel_ledger(), public._sentinel_admin(), public._sentinel_visit(), public._sentinel_system(),
  public.sentinel_sweep(), public.login_failed(text, text, text), public.admin_sentinel(integer), public.admin_sentinel_seen(bigint), public.admin_charts(integer), public.admin_security_overview() from public, anon, authenticated;
grant execute on function public.login_failed(text, text, text) to anon, authenticated;
grant execute on function public.admin_sentinel(integer), public.admin_sentinel_seen(bigint), public.admin_charts(integer), public.admin_security_overview() to authenticated;

/* ---------- départ ---------- */
-- les connexions encore ouvertes et leurs appareils sont connus dès le départ : aucune alerte sur le passé
insert into public.security_devices as d (user_id, device, net, first_at, last_at, sessions)
  select x.user_id, public._ua_device(x.user_agent), public._ip_net(host(x.ip)), min(x.created_at), max(coalesce(x.refreshed_at::timestamptz, x.updated_at, x.created_at)), count(*) from auth.sessions x group by 1, 2, 3 on conflict (user_id, device, net) do nothing;
insert into public.security_events (kind, sev, dedupe, user_id, ip, email, detail, created_at, seen_at, notified_at)
  select 'LOGIN_OK', 0, 'login:' || x.id, x.user_id, host(x.ip), lower(u.email), jsonb_build_object('device', public._ua_device(x.user_agent)), x.created_at, x.created_at, x.created_at from auth.sessions x join auth.users u on u.id = x.user_id on conflict (dedupe) where dedupe is not null do nothing;
select cron.alter_job((select jobid from cron.job where jobname = 'sentinel-sweep'), schedule => '* * * * *');
