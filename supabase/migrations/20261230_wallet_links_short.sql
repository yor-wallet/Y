-- lien plus court : 16 caractères au hasard (les liens de 32 déjà créés restent valables)
alter table public.wallet_links drop constraint if exists wallet_links_code_check;
alter table public.wallet_links add constraint wallet_links_code_check check (code ~ '^([0-9a-f]{16}|[0-9a-f]{32})$');
insert into public.function_backups (tag, name, definition) values
  ('wallet-link-long-code', 'wallet_link_create', pg_get_functiondef('public.wallet_link_create(boolean,boolean,boolean,integer)'::regprocedure)),
  ('wallet-link-long-code', 'wallet_link_view', pg_get_functiondef('public.wallet_link_view(text)'::regprocedure));
do $$
declare d text; a text := 'replace(gen_random_uuid()::text, ''-'', '''')'; b text := '^[0-9a-f]{32}$';
begin
  d := pg_get_functiondef('public.wallet_link_create(boolean,boolean,boolean,integer)'::regprocedure);
  if strpos(d, a) = 0 then raise exception 'wallet_link_create a changé'; end if;
  execute replace(d, a, 'substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 16)');
  d := pg_get_functiondef('public.wallet_link_view(text)'::regprocedure);
  if strpos(d, b) = 0 then raise exception 'wallet_link_view a changé'; end if;
  execute replace(d, b, '^([0-9a-f]{16}|[0-9a-f]{32})$');
end $$;
