-- Provisionner l'empreinte SHA-256 du secret serveur avant l'ouverture de la recette.
-- La table vide ferme le chemin de données même pour un JWT utilisateur valide.
create table diabia_private.gateway_key (
  singleton boolean primary key check (singleton),
  digest bytea not null check (octet_length(digest) = 32)
);
revoke all on diabia_private.gateway_key from public, anon, authenticated;

create function diabia_private.gateway_verified() returns boolean
language sql stable security definer set search_path='' as $$
  select exists (
    select from diabia_private.gateway_key
    where digest = pg_catalog.sha256(pg_catalog.convert_to(
      nullif(pg_catalog.current_setting('request.headers',true),'')::jsonb
        ->> 'x-diabia-data-key','UTF8'))
  );
$$;
revoke all on function diabia_private.gateway_verified() from public, anon;
grant execute on function diabia_private.gateway_verified() to authenticated;

create policy snapshot_gateway on public.diabia_snapshots as restrictive
  for all to authenticated using ((select diabia_private.gateway_verified()))
  with check ((select diabia_private.gateway_verified()));
create policy sync_test_gateway on public.diabia_sync_tests as restrictive
  for all to authenticated using ((select diabia_private.gateway_verified()))
  with check ((select diabia_private.gateway_verified()));
