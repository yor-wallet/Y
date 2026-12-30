-- Retour arrière de 20261230_transfer_reference_own.sql : la règle d'avant.
create or replace function public._rl_bank_ref(p text) returns text language sql immutable set search_path to '' as $$
  select case when v ~ '^[0-9A-Za-z._-]{6,32}$' and char_length(regexp_replace(v, '\D', '', 'g')) >= 4
    and (select count(distinct c) from regexp_split_to_table(v, '') c) >= 3 then v end from (select regexp_replace(coalesce(p, ''), '\s', '', 'g') as v) x $$;
