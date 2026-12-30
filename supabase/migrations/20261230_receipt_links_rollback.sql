-- Retour arrière de 20261230_receipt_links.sql : les liens ne répondent plus ; la table (les liens déjà donnés) est gardée.
drop function if exists public.receipt_check(text);
drop function if exists public.my_receipt_link(uuid, text);
drop function if exists public._receipt_type(public.transactions);
drop function if exists public._rl_bank_ref(text);
drop function if exists public._rl_first(text[]);
drop function if exists public._rl_tail(text);
drop function if exists public._rl_code(text);
drop function if exists public._rl_phone(text);
drop function if exists public._rl_name(text);
