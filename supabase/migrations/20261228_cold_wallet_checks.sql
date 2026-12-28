-- 20.1.1.81 — cold wallets : somme de contrôle des adresses (une lettre fausse est refusée) et preuve de propriété par signature.
-- _crypto_address_ok garde ses formats et exige en plus la somme de contrôle du réseau. Rien n'est supprimé.
insert into public.function_backups (tag, name, definition)
select '20261228_cold_wallet_checks', p.oid::regprocedure::text, pg_get_functiondef(p.oid) from pg_proc p
where p.oid in ('public._crypto_address_ok(text,text)'::regprocedure, 'public.ext_wallet_list()'::regprocedure);

-- base58 -> octets, avec la somme de contrôle double SHA-256 ; rend la version (1er octet) ou null
create or replace function public._b58check_version(p text) returns int language plpgsql immutable set search_path to '' as $$
declare a constant text := '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'; n numeric := 0; d int; b bytea := decode(repeat('00', 25), 'hex'); q numeric; zeros int; lead int := 0;
begin
  for i in 1..length(p) loop d := strpos(a, substr(p, i, 1)); if d = 0 then return null; end if; n := n * 58 + (d - 1); end loop;
  for i in reverse 24..0 loop q := div(n, 256); b := set_byte(b, i, (n - q * 256)::int); n := q; end loop;
  if n <> 0 then return null; end if;
  zeros := length(p) - length(ltrim(p, '1'));
  while lead < 25 and get_byte(b, lead) = 0 loop lead := lead + 1; end loop;
  if zeros <> lead then return null; end if;
  if substr(sha256(sha256(substr(b, 1, 21))), 1, 4) <> substr(b, 22, 4) then return null; end if;
  return get_byte(b, 0);
end $$;

-- une clé publique Solana fait exactement 32 octets
create or replace function public._b58_is32(p text) returns boolean language plpgsql immutable set search_path to '' as $$
declare a constant text := '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'; n numeric := 0; d int; c int := 0;
begin
  for i in 1..length(p) loop d := strpos(a, substr(p, i, 1)); if d = 0 then return false; end if; n := n * 58 + (d - 1); end loop;
  while n > 0 loop n := div(n, 256); c := c + 1; end loop;
  return c + length(p) - length(ltrim(p, '1')) = 32;
end $$;

-- bech32 (témoin v0) et bech32m (v1 et suivants : Taproot)
create or replace function public._bech32_ok(p text, p_hrp text) returns boolean language plpgsql immutable set search_path to '' as $$
declare cs constant text := 'qpzry9x8gf2tvdw0s3jn54khce6mua7l'; g constant bigint[] := array[996825010, 642813549, 513874426, 1027748829, 705979059];
  chk bigint := 1; v int[] := '{}'; d int; top bigint; body text; ver int; bits int; rest int;
begin
  if p <> lower(p) or left(p, length(p_hrp) + 1) <> p_hrp || '1' or length(p) > 90 then return false; end if;
  for i in 1..length(p_hrp) loop v := v || (ascii(substr(p_hrp, i, 1)) >> 5); end loop;
  v := v || 0;
  for i in 1..length(p_hrp) loop v := v || (ascii(substr(p_hrp, i, 1)) & 31); end loop;
  body := substr(p, length(p_hrp) + 2);
  if length(body) < 8 then return false; end if;
  for i in 1..length(body) loop d := strpos(cs, substr(body, i, 1)); if d = 0 then return false; end if; v := v || (d - 1); end loop;
  foreach d in array v loop
    top := chk >> 25; chk := ((chk & 33554431) << 5) # d;
    for i in 0..4 loop if ((top >> i) & 1) = 1 then chk := chk # g[i + 1]; end if; end loop;
  end loop;
  ver := strpos(cs, left(body, 1)) - 1; bits := (length(body) - 7) * 5; rest := bits % 8;
  if ver > 16 or rest > 4 or ((strpos(cs, substr(body, length(body) - 6, 1)) - 1) & ((1 << rest) - 1)) <> 0 then return false; end if;
  if ver = 0 then return chk = 1 and bits / 8 in (20, 32); end if;
  return chk = 734539939 and bits / 8 between 2 and 40 and (ver <> 1 or bits / 8 = 32);
end $$;

-- Keccak-256 d'un texte ASCII de moins de 136 octets (adresse EVM : 40 caractères)
create or replace function public._keccak256(p text) returns bytea language plpgsql immutable set search_path to '' as $$
declare s bigint[] := array_fill(0::bigint, array[25]); b bigint[]; c bigint[]; x int; y int; r int; j int; w bigint; t bigint; o bytea := decode(repeat('00', 32), 'hex'); m bytea;
  rc constant text[] := array['0000000000000001','0000000000008082','800000000000808A','8000000080008000','000000000000808B','0000000080000001','8000000080008081','8000000000008009','000000000000008A','0000000000000088','0000000080008009','000000008000000A','000000008000808B','800000000000008B','8000000000008089','8000000000008003','8000000000008002','8000000000000080','000000000000800A','800000008000000A','8000000080008081','8000000000008080','0000000080000001','8000000080008008'];
  rot constant int[] := array[0,1,62,28,27,36,44,6,55,20,3,10,43,25,39,41,45,15,21,8,18,2,61,56,14];
begin
  if octet_length(p) > 134 then raise exception 'too_long'; end if;
  m := convert_to(p, 'UTF8') || '\x01'::bytea || decode(repeat('00', 134 - octet_length(p)), 'hex') || '\x80'::bytea;
  for i in 0..16 loop w := 0; for k in reverse 7..0 loop w := (w << 8) | get_byte(m, i * 8 + k); end loop; s[i + 1] := w; end loop;
  for n in 1..24 loop
    c := array_fill(0::bigint, array[5]);
    for i in 0..4 loop c[i + 1] := s[i + 1] # s[i + 6] # s[i + 11] # s[i + 16] # s[i + 21]; end loop;
    for i in 0..4 loop w := c[(i + 1) % 5 + 1]; t := c[(i + 4) % 5 + 1] # ((w << 1) | ((w >> 63) & 1)); for k in 0..4 loop s[i + 5 * k + 1] := s[i + 5 * k + 1] # t; end loop; end loop;
    b := array_fill(0::bigint, array[25]);
    for i in 0..24 loop x := i % 5; y := i / 5; r := rot[i + 1]; w := s[i + 1]; j := y + 5 * ((2 * x + 3 * y) % 5);
      b[j + 1] := case when r = 0 then w else (w << r) | ((w >> (64 - r)) & ~((-1)::bigint << r)) end; end loop;
    for i in 0..24 loop x := i % 5; y := i - x; s[i + 1] := b[i + 1] # ((~ b[y + (x + 1) % 5 + 1]) & b[y + (x + 2) % 5 + 1]); end loop;
    s[1] := s[1] # (('x' || rc[n])::bit(64)::bigint);
  end loop;
  for i in 0..31 loop o := set_byte(o, i, ((s[i / 8 + 1] >> (8 * (i % 8))) & 255)::int); end loop;
  return o;
end $$;

-- EIP-55 : tout en minuscules ou tout en majuscules = sans somme de contrôle (accepté) ; casse mêlée = elle doit être juste
create or replace function public._eip55_ok(p text) returns boolean language plpgsql immutable set search_path to '' as $$
declare a text := substr(p, 3); h text; ch text;
begin
  if a = lower(a) or a = upper(a) then return true; end if;
  h := encode(public._keccak256(lower(a)), 'hex');
  for i in 1..40 loop ch := substr(a, i, 1); if ch ~ '[a-zA-Z]' and (ch = upper(ch)) <> (substr(h, i, 1) >= '8') then return false; end if; end loop;
  return true;
end $$;

create or replace function public._crypto_checksum_ok(p_network text, p text) returns boolean language sql immutable set search_path to '' as $$
  select coalesce(case lower(p_network)
    when 'bitcoin'  then case when p like 'bc1%' then public._bech32_ok(p, 'bc') else public._b58check_version(p) in (0, 5) end
    when 'litecoin' then case when p like 'ltc1%' then public._bech32_ok(p, 'ltc') else public._b58check_version(p) in (48, 50, 5) end
    when 'tron'     then public._b58check_version(p) = 65
    when 'xrp'      then public._b58check_version(translate(p, 'rpshnaf39wBUDNEGHJKLM4PQRST7VWXYZ2bcdeCg65jkm8oFqi1tuvAxyz', '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz')) = 0
    when 'solana'   then public._b58_is32(p)
    when 'ethereum' then public._eip55_ok(p) when 'bsc' then public._eip55_ok(p) when 'polygon' then public._eip55_ok(p)
    else false end, false) $$;

create or replace function public._crypto_address_ok(p_network text, p_address text) returns boolean language sql immutable set search_path to '' as $$
  select coalesce(case when case lower(coalesce(p_network, ''))
    when 'bitcoin'  then p_address ~ '^(bc1[02-9ac-hj-np-z]{11,71}|[13][1-9A-HJ-NP-Za-km-z]{25,34})$'
    when 'litecoin' then p_address ~ '^(ltc1[02-9ac-hj-np-z]{11,71}|[LM3][1-9A-HJ-NP-Za-km-z]{26,33})$'
    when 'ethereum' then p_address ~ '^0x[0-9a-fA-F]{40}$'
    when 'bsc'      then p_address ~ '^0x[0-9a-fA-F]{40}$'
    when 'polygon'  then p_address ~ '^0x[0-9a-fA-F]{40}$'
    when 'tron'     then p_address ~ '^T[1-9A-HJ-NP-Za-km-z]{33}$'
    when 'solana'   then p_address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'
    when 'xrp'      then p_address ~ '^r[1-9A-HJ-NP-Za-km-z]{24,34}$'
    else false end then public._crypto_checksum_ok(p_network, p_address) else false end, false) $$;

-- preuve de propriété : le serveur donne un texte à usage unique, le cold wallet le signe, la fonction wallet-proof vérifie la signature
alter table public.external_wallets add column if not exists proof_msg text, add column if not exists proof_until timestamptz, add column if not exists proven_at timestamptz;

create or replace function public.ext_wallet_challenge(p_id uuid) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_u uuid := (select auth.uid()); w public.external_wallets; m text;
begin
  if v_u is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  select * into w from public.external_wallets where id = p_id and user_id = v_u and status = 'ACTIVE' for update;
  if w.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if w.network = 'xrp' then raise exception 'proof_unsupported' using errcode = '22023'; end if;
  if w.proof_msg is null or w.proof_until < now() + interval '10 minutes' then
    m := 'Amvora ' || (select yor_id from public.profiles where id = v_u) || ' owns ' || w.address || ' code ' || replace(gen_random_uuid()::text, '-', '');
    update public.external_wallets set proof_msg = m, proof_until = now() + interval '60 minutes' where id = w.id returning * into w;
  end if;
  return jsonb_build_object('message', w.proof_msg, 'until', w.proof_until);
end $$;

-- appelée seulement par la fonction wallet-proof (service_role), après vérification de la signature
create or replace function public.ext_wallet_proven(p_id uuid, p_user uuid, p_msg text) returns boolean language plpgsql security definer set search_path to '' as $$
declare w public.external_wallets;
begin
  update public.external_wallets set proven_at = now(), proof_msg = null, proof_until = null
    where id = p_id and user_id = p_user and status = 'ACTIVE' and proof_msg = p_msg and proof_until > now() returning * into w;
  if w.id is null then return false; end if;
  insert into public.audit_log (actor_id, action, target_id, details) values (p_user, 'EXTERNAL_WALLET_PROVEN', p_user, jsonb_build_object('id', w.id, 'network', w.network, 'address', w.address));
  return true;
end $$;

create or replace function public.ext_wallet_list() returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if (select auth.uid()) is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'network', network, 'address', address, 'memo', memo, 'label', label,
    'created_at', created_at, 'opens_at', opens_at, 'ready', opens_at <= now(), 'proven_at', proven_at) order by created_at desc)
    from public.external_wallets where user_id = (select auth.uid()) and status = 'ACTIVE'), '[]'::jsonb);
end $$;

revoke all on function public._b58check_version(text), public._b58_is32(text), public._bech32_ok(text,text), public._keccak256(text), public._eip55_ok(text), public._crypto_checksum_ok(text,text),
  public.ext_wallet_challenge(uuid), public.ext_wallet_proven(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.ext_wallet_challenge(uuid) to authenticated;
grant execute on function public.ext_wallet_proven(uuid,uuid,text) to service_role;
