-- DYT 20.0.1 — RETOUR ARRIÈRE : retire AWASR de la liste des opérateurs. À n'exécuter que s'il n'existe aucune facture AWASR
-- (sinon la contrainte serait refusée : aucune donnée n'est supprimée). Puis relancer admin_bill_create de 20261207_admin_bill_auto_pay.sql.
alter table public.admin_bills drop constraint if exists admin_bills_operator_check;
alter table public.admin_bills add constraint admin_bills_operator_check check (operator in ('OMANTEL', 'OOREDOO', 'VODAFONE'));
