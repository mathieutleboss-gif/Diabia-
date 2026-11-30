-- Comparer deux UUID pour utiliser la clé primaire de session avec les politiques RLS.
create or replace function diabia_private.session_active()
returns boolean language sql stable security definer set search_path='' as $$
  select exists (
    select from auth.sessions s
    where s.user_id = auth.uid()
      and s.id = case
        when auth.jwt()->>'session_id' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then (auth.jwt()->>'session_id')::uuid
      end
      and (s.not_after is null or s.not_after > now())
  );
$$;
