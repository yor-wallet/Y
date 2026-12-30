-- 20.1.1.106 — le numéro d'une opération Amvora (OMT + 8 chiffres) n'est pas une référence de banque : même règle que BankRef.ok (js/ui/bank-ref.js) et rcBankRef (reçu).
-- _rl_bank_ref est une fonction d'aide créée le même jour (20261230_receipt_links.sql) ; aucune donnée touchée. Retour arrière : 20261230_transfer_reference_own_rollback.sql
create or replace function public._rl_bank_ref(p text) returns text language sql immutable set search_path to '' as $$
  select case when v ~ '^[0-9A-Za-z._-]{6,32}$' and char_length(regexp_replace(v, '\D', '', 'g')) >= 4
    and (select count(distinct c) from regexp_split_to_table(v, '') c) >= 3 and v !~* '^OMT[0-9]{8}$' then v end from (select regexp_replace(coalesce(p, ''), '\s', '', 'g') as v) x $$;
