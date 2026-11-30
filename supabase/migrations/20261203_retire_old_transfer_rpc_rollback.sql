-- DYT 19.3.5 — RETOUR ARRIÈRE : rend à nouveau les quatre fonctions appelables (droits d'origine : utilisateurs connectés).
-- À ne faire que sur décision explicite : cela rouvre les anciens circuits de démonstration.
grant execute on function public.bank_send(text, text, text, text, text, numeric, text, uuid) to authenticated;
grant execute on function public.fiat_send_external(numeric, text, text, jsonb, text, uuid) to authenticated;
grant execute on function public.intl_send(text, text, text, numeric, jsonb, text, uuid) to authenticated;
grant execute on function public.transfer_fiat(text, numeric, text, text, text, uuid) to authenticated;
