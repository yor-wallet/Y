drop trigger if exists trg_transfers_pause on public.transactions;
drop function if exists public._trg_transfers_pause();
drop function if exists public.transfers_paused_until();
delete from public.app_settings where key = 'transfers_paused';
