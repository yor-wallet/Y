-- DYT 19.3.5 — retrait des anciens circuits de virement (bank_send, fiat_send_external, intl_send, transfer_fiat) : plus appelables par l'API
-- Ils mettaient les opérations « en cours » avec une simulation de démonstration. Plus aucun écran ne les appelle (parcours d'envoi retiré depuis 17.3.0).
-- Ajout seulement : aucune fonction supprimée (DROP), aucune donnée touchée. Retour arrière : 20261203_retire_old_transfer_rpc_rollback.sql
revoke execute on function public.bank_send(text, text, text, text, text, numeric, text, uuid) from public, anon, authenticated;
revoke execute on function public.fiat_send_external(numeric, text, text, jsonb, text, uuid) from public, anon, authenticated;
revoke execute on function public.intl_send(text, text, text, numeric, jsonb, text, uuid) from public, anon, authenticated;
revoke execute on function public.transfer_fiat(text, numeric, text, text, text, uuid) from public, anon, authenticated;
