-- DYT 19.5.1 — RETOUR ARRIÈRE : rétablir admin_bill_create et admin_bill_confirm de la version 20261206 (étape de confirmation).
-- Ce fichier ne recrée pas le corps des fonctions : relancer les deux fonctions telles qu'écrites dans 20261206_admin_bill_payments.sql
-- (admin_bill_confirm puis admin_bill_create, avec leurs revoke / grant). Aucune donnée n'est supprimée ; les factures déjà PAID restent PAID.
select 1;
