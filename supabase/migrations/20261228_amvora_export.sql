-- 20.1.1.82 — sauvegarde du réseau Amvora sur clé USB : le propriétaire seul reçoit les blocs et, pour chaque opération,
-- la ligne exacte dont l'empreinte a été scellée (recalculée sur la base d'aujourd'hui : une modification se voit). Lecture seule.
create or replace function public.amvora_export() returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not public._is_owner((select auth.uid())) then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object('now', floor(extract(epoch from clock_timestamp()) * 1000), 'blocks', (
    select jsonb_agg(jsonb_build_object('h', b.height, 'prev', b.prev_hash, 'hash', b.hash, 'root', b.root, 'n', b.n, 'at', extract(epoch from b.sealed_at)::text,
      'ops', coalesce((select jsonb_agg(jsonb_build_array(e.digest,
          concat_ws('|', t.id, coalesce(t.reference, ''), t.kind, coalesce(t.sender_id::text, ''), coalesce(t.receiver_id::text, ''), coalesce(t.asset, ''), coalesce(t.network, ''),
            trim_scale(t.amount), trim_scale(coalesce(t.fee, 0)), trim_scale(coalesce(t.total, 0)), extract(epoch from t.created_at), e.status),
          t.reference) order by e.idx)
        from public.amvora_entries e join public.transactions t on t.id = e.transaction_id where e.block = b.height), '[]'::jsonb)) order by b.height)
    from public.amvora_blocks b));
end $$;
revoke all on function public.amvora_export() from public, anon, authenticated;
grant execute on function public.amvora_export() to authenticated;
