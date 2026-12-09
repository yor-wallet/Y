-- 20.1.1.23 — Accès des comptes (demande du propriétaire du 09/12/2026) : l'administrateur consulte les nouveaux utilisateurs, voit leur
-- activité, et peut RESTREINDRE (le compte s'ouvre, mais aucun envoi, retrait, échange ni demande de service n'est accepté) ou BLOQUER
-- (connexion refusée par Supabase Auth : auth.users.banned_until = infinity ; et toute opération refusée) ; « Réactiver » rend l'accès.
-- Rien n'est supprimé : le statut change, chaque changement est journalisé dans user_status_log (sans policy, invisible par l'API).
-- La garde est côté serveur (déclencheurs BEFORE INSERT sur les tables où une personne crée un mouvement d'argent) : l'application
-- ne décide de rien. L'administrateur et les tâches du serveur (auth.uid() nul) ne sont jamais arrêtés par la garde.
-- Retour arrière : 20261213_user_access_rollback.sql.

alter table public.profiles drop constraint if exists profiles_status_check;
alter table public.profiles add constraint profiles_status_check check (status = any (array['ACTIVE','SUSPENDED','RESTRICTED']));

create table if not exists public.user_status_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id),
  old_status text, new_status text not null, reason text,
  admin_id uuid, created_at timestamptz not null default now()
);
alter table public.user_status_log enable row level security;
revoke all on public.user_status_log from anon, authenticated;

create or replace function public._guard_account_status()
 returns trigger language plpgsql security definer set search_path to ''
as $$
declare v_uid uuid := auth.uid(); v_owner uuid; v_st text;
begin
  if v_uid is null or public.is_admin() then return new; end if;
  v_owner := case when tg_table_name = 'transactions' then (to_jsonb(new) ->> 'sender_id')::uuid else (to_jsonb(new) ->> 'user_id')::uuid end;
  if v_owner is distinct from v_uid then return new; end if;
  select status into v_st from public.profiles where id = v_uid;
  if coalesce(v_st, 'ACTIVE') <> 'ACTIVE' then raise exception 'account_restricted' using errcode = '42501'; end if;
  return new;
end $$;
revoke all on function public._guard_account_status() from public, anon, authenticated;

drop trigger if exists guard_account_status on public.transactions;
create trigger guard_account_status before insert on public.transactions for each row execute function public._guard_account_status();
drop trigger if exists guard_account_status on public.withdrawal_requests;
create trigger guard_account_status before insert on public.withdrawal_requests for each row execute function public._guard_account_status();
drop trigger if exists guard_account_status on public.crypto_withdrawals;
create trigger guard_account_status before insert on public.crypto_withdrawals for each row execute function public._guard_account_status();
drop trigger if exists guard_account_status on public.service_requests;
create trigger guard_account_status before insert on public.service_requests for each row execute function public._guard_account_status();

-- Statut d'un compte : ACTIVE (normal) · RESTRICTED (consultation seulement) · SUSPENDED (bloqué : plus de connexion).
create or replace function public.admin_user_set_status(p_yor_id text, p_status text, p_reason text default null)
 returns jsonb language plpgsql security definer set search_path to ''
as $$
declare v_p public.profiles; v_new text := upper(btrim(coalesce(p_status, ''))); v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_new not in ('ACTIVE', 'RESTRICTED', 'SUSPENDED') then raise exception 'invalid_status' using errcode = '22023'; end if;
  select * into v_p from public.profiles where yor_id = upper(btrim(p_yor_id));
  if v_p.id is null then raise exception 'user_not_found' using errcode = 'P0002'; end if;
  if v_p.id = auth.uid() or v_p.role = 'admin' then raise exception 'cannot_change_admin' using errcode = '42501'; end if;
  if v_new <> 'ACTIVE' and (v_reason is null or length(v_reason) < 3) then raise exception 'reason_required' using errcode = '22023'; end if;
  if v_p.status = v_new then return jsonb_build_object('ok', true, 'status', v_new, 'unchanged', true); end if;
  update public.profiles set status = v_new, updated_at = now() where id = v_p.id;
  update auth.users set banned_until = case when v_new = 'SUSPENDED' then 'infinity'::timestamptz else null end where id = v_p.id;
  insert into public.user_status_log (user_id, old_status, new_status, reason, admin_id) values (v_p.id, v_p.status, v_new, left(v_reason, 300), auth.uid());
  return jsonb_build_object('ok', true, 'status', v_new);
end $$;
revoke all on function public.admin_user_set_status(text, text, text) from public, anon;
grant execute on function public.admin_user_set_status(text, text, text) to authenticated;

-- Activité d'un compte : profil, connexion, soldes, opérations récentes, demandes de service, retraits, journal des statuts.
create or replace function public.admin_user_activity(p_yor_id text)
 returns jsonb language plpgsql stable security definer set search_path to ''
as $$
declare v_uid uuid;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select id into v_uid from public.profiles where yor_id = upper(btrim(p_yor_id));
  if v_uid is null then raise exception 'user_not_found' using errcode = 'P0002'; end if;
  return jsonb_build_object(
    'profile', (select jsonb_build_object('yor_id', p.yor_id, 'first_name', p.first_name, 'last_name', p.last_name, 'email', p.email, 'phone', p.phone,
                 'country', p.country, 'status', p.status, 'role', p.role, 'created_at', p.created_at, 'kyc', p.kyc ->> 'status') from public.profiles p where p.id = v_uid),
    'auth', (select jsonb_build_object('last_sign_in_at', u.last_sign_in_at, 'email_confirmed', u.email_confirmed_at is not null, 'banned_until', u.banned_until) from auth.users u where u.id = v_uid),
    'accounts', coalesce((select jsonb_agg(jsonb_build_object('currency', a.currency, 'balance', a.balance, 'available', a.available_balance) order by a.currency) from public.accounts a where a.user_id = v_uid), '[]'::jsonb),
    'counts', jsonb_build_object(
       'tx', (select count(*) from public.transactions t where t.sender_id = v_uid or t.receiver_id = v_uid),
       'services', (select count(*) from public.service_requests s where s.user_id = v_uid),
       'withdrawals', (select count(*) from public.withdrawal_requests w where w.user_id = v_uid),
       'devices', (select count(*) from public.push_subscriptions d where d.user_id = v_uid)),
    'transactions', coalesce((select jsonb_agg(x) from (select t.id, t.kind, t.status, t.amount, t.asset, t.reference, t.created_at, t.meta ->> 'flow' as flow,
                     (t.sender_id = v_uid) as outgoing from public.transactions t where t.sender_id = v_uid or t.receiver_id = v_uid order by t.created_at desc limit 25) x), '[]'::jsonb),
    'log', coalesce((select jsonb_agg(x) from (select l.old_status, l.new_status, l.reason, l.created_at from public.user_status_log l where l.user_id = v_uid order by l.created_at desc limit 10) x), '[]'::jsonb)
  );
end $$;
revoke all on function public.admin_user_activity(text) from public, anon;
grant execute on function public.admin_user_activity(text) to authenticated;

-- Statut de SON compte (pour que l'application l'affiche) : rien d'autre.
create or replace function public.my_account_status()
 returns text language sql stable security definer set search_path to ''
as $$ select coalesce((select status from public.profiles where id = auth.uid()), 'ACTIVE') $$;
revoke all on function public.my_account_status() from public, anon;
grant execute on function public.my_account_status() to authenticated;
