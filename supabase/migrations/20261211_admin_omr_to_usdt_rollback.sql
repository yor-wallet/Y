-- Retour arrière de 20261211_admin_omr_to_usdt.sql : retire seulement la fonction (les opérations déjà faites restent).
drop function if exists public.admin_omr_to_usdt(numeric, text);
