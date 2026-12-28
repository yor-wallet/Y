-- 20.1.1.83 — amvora_export() et amvora_verify() exigent aussi la double vérification (mfa_ok), comme amvora_list / amvora_block.
-- Retour arrière : 20261228_export_mfa_rollback.sql (définitions d'avant : function_backups, tag 20261228_export_mfa).
insert into public.function_backups (tag, name, definition)
select '20261228_export_mfa', p.proname, pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('amvora_export', 'amvora_verify');

create or replace function public.amvora_export() returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not public._is_owner((select auth.uid())) then raise exception 'forbidden' using errcode = '42501'; end if;
  if not public.mfa_ok() then raise exception 'mfa_required' using errcode = '42501'; end if;
  return jsonb_build_object('now', floor(extract(epoch from clock_timestamp()) * 1000), 'blocks', (
    select jsonb_agg(jsonb_build_object('h', b.height, 'prev', b.prev_hash, 'hash', b.hash, 'root', b.root, 'n', b.n, 'at', extract(epoch from b.sealed_at)::text,
      'ops', coalesce((select jsonb_agg(jsonb_build_array(e.digest,
          concat_ws('|', t.id, coalesce(t.reference, ''), t.kind, coalesce(t.sender_id::text, ''), coalesce(t.receiver_id::text, ''), coalesce(t.asset, ''), coalesce(t.network, ''),
            trim_scale(t.amount), trim_scale(coalesce(t.fee, 0)), trim_scale(coalesce(t.total, 0)), extract(epoch from t.created_at), e.status),
          t.reference) order by e.idx)
        from public.amvora_entries e join public.transactions t on t.id = e.transaction_id where e.block = b.height), '[]'::jsonb)) order by b.height)
    from public.amvora_blocks b));
end $$;

create or replace function public.amvora_verify() returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare b public.amvora_blocks; v_prev text := repeat('0', 64); h bigint := 0; v_root text; v_n int; v_bad bigint; v_alt jsonb;
begin
  if not public._is_owner((select auth.uid())) then raise exception 'forbidden' using errcode = '42501'; end if;
  if not public.mfa_ok() then raise exception 'mfa_required' using errcode = '42501'; end if;
  for b in select * from public.amvora_blocks order by height loop
    select encode(sha256(convert_to(coalesce(string_agg(digest, '' order by idx), ''), 'UTF8')), 'hex'), count(*) into v_root, v_n from public.amvora_entries where block = b.height;
    if b.height <> h or b.prev_hash <> v_prev or b.root <> v_root or b.n <> v_n or b.hash <> public._amvora_hash(b.height, b.prev_hash, b.root, b.n, b.sealed_at) then v_bad := h; exit; end if;
    v_prev := b.hash; h := h + 1;
  end loop;
  select jsonb_agg(t.reference) into v_alt from public.amvora_entries e join public.transactions t on t.id = e.transaction_id where e.digest <> public._amvora_digest(t, e.status);
  return jsonb_build_object('ok', v_bad is null and v_alt is null, 'blocks', h, 'entries', (select count(*) from public.amvora_entries), 'bad_block', v_bad, 'altered', coalesce(v_alt, '[]'::jsonb));
end $$;
