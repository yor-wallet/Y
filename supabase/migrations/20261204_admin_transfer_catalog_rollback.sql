-- DYT 19.4.0 — RETOUR ARRIÈRE : revenir à la signature à 8 paramètres (Oman seulement) : rejouer supabase/migrations/20261202_admin_transfer_send.sql, puis
drop function if exists public.admin_transfer_send(text, text, text, text, text, numeric, text, text, text, text);
