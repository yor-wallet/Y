-- Retour arrière de 20261222_crypto_alert_emails.sql : retire le déclencheur et sa fonction (ils ne portent aucune donnée).
drop trigger if exists tx_crypto_direct_email on public.transactions;
drop function if exists public.trg_crypto_direct_email();
