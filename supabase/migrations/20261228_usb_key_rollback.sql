-- Retour arrière de 20261228_usb_key.sql. Refuse tant qu'une clé porte des fonds (les restaurer d'abord avec la clé ou les 24 mots).
-- Les tables sont gardées (historique) ; aucune donnée n'est supprimée.
do $$ begin
  if exists (select 1 from public.usb_key_balances where amount > 0) then
    raise exception 'des fonds sont encore sur une clé USB : les restaurer avant de revenir en arrière';
  end if;
end $$;

drop function if exists public.usb_key_apply(uuid, text, text, text, numeric, text, bigint, text, text);
drop function if exists public.usb_key_load(uuid, text, numeric, text, uuid);
drop function if exists public.usb_key_create(text, text, uuid);
drop function if exists public.usb_key_list();
drop function if exists public._usb_balances(uuid);
drop function if exists public._usb_history(uuid);

-- my_transactions / my_transaction_detail : les versions d'avant (function_backups, tag 20261228_usb_key)
do $$ declare r record; begin
  for r in select definition from public.function_backups where tag = '20261228_usb_key' and name in ('my_transactions', 'my_transaction_detail') loop
    execute r.definition;
  end loop;
end $$;
