-- Retour arrière de 20261231_phone_only.sql. AVANT : éteindre l'interrupteur (20261231_phone_only_on_rollback.sql), sinon le serveur refuse toutes les demandes.
drop function if exists public._phone_only();
