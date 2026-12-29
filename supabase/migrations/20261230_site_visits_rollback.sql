-- Retour arrière : plus d'enregistrement ni de lecture (la table et ses lignes restent).
revoke execute on function public.visit_log(text, text) from anon, authenticated;
revoke execute on function public.visit_list(integer) from authenticated;
