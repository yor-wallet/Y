-- Retour arrière de 20261231_withdraw_pause.sql (aucune donnée en cause : la pause est expirée, les déclencheurs sont retirés).
update public.app_settings set value = jsonb_build_object('until', now()) where key = 'withdraw_paused';
drop trigger if exists trg_withdraw_pause on public.withdrawal_requests;
drop trigger if exists trg_withdraw_pause on public.crypto_withdrawals;
drop trigger if exists trg_withdraw_pause on public.transactions;
drop function if exists public._trg_withdraw_pause();
drop function if exists public.withdraw_paused_until();
