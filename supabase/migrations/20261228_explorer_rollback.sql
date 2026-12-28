-- Retour arrière de 20261228_explorer.sql : le site /explorer ne lit plus rien. Le registre et les opérations ne sont pas touchés.
drop function if exists public.explorer_public_set(boolean);
drop function if exists public.explorer_block(bigint, text);
drop function if exists public.explorer_blocks(bigint, int);
drop function if exists public.explorer_tx(text);
drop function if exists public.explorer_find(text);
drop function if exists public.explorer_feed(timestamptz, uuid, int, text);
drop function if exists public.explorer_status();
drop function if exists public._explorer_block_head(public.amvora_blocks);
drop function if exists public._explorer_type(public.transactions);
drop function if exists public._explorer_state(text);
drop function if exists public._explorer_role();
drop function if exists public._explorer_uid();
drop index if exists public.amvora_entries_digest_idx;
