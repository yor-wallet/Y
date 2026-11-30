-- DYT 19.4.1 — RETOUR ARRIÈRE du SMS des transferts par numéro : retire le déclencheur et les trois fonctions (aucune donnée supprimée)
drop trigger if exists trg_transfer_sms on public.transactions;
drop function if exists public._trg_transfer_sms();
drop function if exists public._dispatch_transfer_sms(uuid);
drop function if exists public._transfer_sms_done(uuid, jsonb);
