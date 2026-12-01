-- DYT 19.5.0 — RETOUR ARRIÈRE des factures : retire les quatre fonctions et la table (la table est vide tant que personne n'a créé de facture ; sinon, ne pas exécuter sans accord du propriétaire)
drop function if exists public.admin_bill_list(text, integer);
drop function if exists public.admin_bill_cancel(uuid);
drop function if exists public.admin_bill_confirm(uuid);
drop function if exists public.admin_bill_create(text, text, numeric, text);
drop table if exists public.admin_bills;
