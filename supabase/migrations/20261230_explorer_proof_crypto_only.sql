-- La page de preuve d'une transaction (lien direct) : crypto seulement, comme le reste de Tartaros.
insert into public.function_backups (tag, name, definition) values ('explorer-proof-any-kind', 'explorer_tx', pg_get_functiondef('public.explorer_tx(text)'::regprocedure));
do $$
declare d text := pg_get_functiondef('public.explorer_tx(text)'::regprocedure); a text := 'if t.id is null then return';
begin
  if strpos(d, a) = 0 then raise exception 'explorer_tx a changé'; end if;
  execute replace(d, a, 'if t.id is null or not public._explorer_coin(t) then return');
end $$;
