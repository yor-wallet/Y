-- DYT 19.3.0 — retour arrière : retire la fonction NOUVELLE my_transaction_detail (aucune donnée, aucune autre fonction n'en dépend côté base).
-- Le reçu de l'application se passe alors de l'heure de confirmation (la 3e étape de la frise reprend l'heure de la demande) et un lien / QR vers une opération ancienne dit « Reçu introuvable ».
drop function if exists public.my_transaction_detail(uuid, text);
