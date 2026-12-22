-- Retour arrière de 20261223_transaction_emails.sql : retire les déclencheurs et leurs fonctions.
-- Aucune donnée n'est supprimée (les e-mails déjà envoyés restent dans email_logs).
drop trigger if exists tx_direct_email on public.transactions;
drop trigger if exists withdrawal_email on public.withdrawal_requests;
drop trigger if exists crypto_withdrawal_email on public.crypto_withdrawals;
drop function if exists public.trg_direct_tx_email();
drop function if exists public.trg_withdrawal_email();
drop function if exists public._queue_user_email(uuid, uuid, text, text, jsonb);
