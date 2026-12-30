-- Retour arrière de 20261230_transfer_reference.sql : retire les deux fonctions. Les références déjà enregistrées (transactions.meta.tid) restent.
drop function if exists public.admin_transfer_reference(uuid, text);
drop function if exists public._transfer_reference_set(uuid, text, uuid);
