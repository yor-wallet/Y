-- Retour arrière de 20261228_verify_links.sql : plus de messages ni de vérification. La table est conservée (aucune donnée supprimée).
drop trigger if exists validation_notify on public.withdrawal_requests;
drop trigger if exists validation_notify on public.crypto_withdrawals;
drop trigger if exists validation_notify on public.profiles;
drop function if exists public.trg_validation_notify();
drop function if exists public._validation_sms_done(uuid, text);
drop function if exists public._validation_link(text, uuid);
drop function if exists public.link_revoke(uuid);
drop function if exists public.link_list();
drop function if exists public.link_create(text, integer);
drop function if exists public.tx_link(uuid);
drop function if exists public.link_check(text);
drop function if exists public._new_link_code();
