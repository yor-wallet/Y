-- Retour arrière de 20261213_user_access : retire la garde et les fonctions ajoutées, remet chaque compte non actif en ACTIVE
-- (et lève le blocage de connexion) AVANT de remettre l'ancienne contrainte. Le journal user_status_log est CONSERVÉ (données).
drop trigger if exists guard_account_status on public.transactions;
drop trigger if exists guard_account_status on public.withdrawal_requests;
drop trigger if exists guard_account_status on public.crypto_withdrawals;
drop trigger if exists guard_account_status on public.service_requests;
drop function if exists public._guard_account_status();
drop function if exists public.admin_user_set_status(text, text, text);
drop function if exists public.admin_user_activity(text);
drop function if exists public.my_account_status();
update auth.users set banned_until = null where id in (select id from public.profiles where status <> 'ACTIVE');
update public.profiles set status = 'ACTIVE' where status = 'RESTRICTED';
alter table public.profiles drop constraint if exists profiles_status_check;
alter table public.profiles add constraint profiles_status_check check (status = any (array['ACTIVE','SUSPENDED']));
