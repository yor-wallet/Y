-- DYT 19.3.4 — RETOUR ARRIÈRE : retire la fonction admin_transfer_send (ne supprime AUCUNE opération déjà enregistrée)
drop function if exists public.admin_transfer_send(text, text, text, text, text, numeric, text, text);
