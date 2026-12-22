/* Retour arrière : retire les quatre fonctions. La table user_locations est conservée (aucune donnée supprimée), sans accès. */
drop function if exists public.my_location_set(double precision, double precision, real);
drop function if exists public.my_location_clear();
drop function if exists public.admin_user_location(text);
drop function if exists public.admin_user_confirm(text);
