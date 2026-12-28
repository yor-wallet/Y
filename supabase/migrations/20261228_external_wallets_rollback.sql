-- Retour arrière : les sorties redeviennent libres ; la table et ses lignes sont gardées.
drop trigger if exists ext_wallet_guard on public.crypto_withdrawals;
drop function if exists public._ext_wallet_guard();
drop function if exists public.ext_wallet_add(text,text,text,text,uuid);
drop function if exists public.ext_wallet_remove(uuid);
drop function if exists public.ext_wallet_check(text,text);
drop function if exists public.ext_wallet_list();
drop function if exists public._ext_wallet_require(text,text);
drop function if exists public._ext_wallet_state(text,text);
drop function if exists public._ext_norm(text,text);
