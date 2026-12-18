-- Retour arrière de 20261218_admin_crypto_to_omr.sql : retire la fonction ajoutée, rien d'autre.
-- Les conversions déjà faites (transactions CRYPTO_SWAP, écritures du grand livre, soldes) restent intactes : on ne supprime aucune donnée.
drop function if exists public.admin_crypto_to_omr(text, uuid);
