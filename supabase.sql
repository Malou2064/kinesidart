-- Kinesidart : base de synchronisation (à coller une seule fois dans Supabase → SQL Editor → Run)
--
-- Chaque groupe de collègues est identifié par un code secret (ex. KD7F-3KQ9-XDMA).
-- La table n'est pas accessible directement : l'appli passe uniquement par les deux
-- fonctions ci-dessous, qui ne renvoient que les données du groupe dont on connaît le code.

create table if not exists kd_items (
  group_code text not null,
  kind       text not null check (kind in ('player', 'match', 'tournament')),
  id         text not null,
  data       jsonb,
  updated_at bigint not null default 0,          -- heure de la modification sur l'appareil (ms)
  deleted    boolean not null default false,
  server_ts  timestamptz not null default clock_timestamp(),  -- heure d'arrivée sur le serveur
  primary key (group_code, kind, id)
);
create index if not exists kd_items_pull on kd_items (group_code, server_ts);

alter table kd_items enable row level security;   -- aucune règle : accès direct interdit

-- Récupère les changements du groupe depuis une date
create or replace function kd_pull(p_group text, p_since timestamptz default null)
returns table (kind text, id text, data jsonb, updated_at bigint, deleted boolean, server_ts timestamptz)
language sql security definer set search_path = public
as $$
  select i.kind, i.id, i.data, i.updated_at, i.deleted, i.server_ts
  from kd_items i
  where i.group_code = p_group
    and length(p_group) >= 12
    and (p_since is null or i.server_ts > p_since)
  order by i.server_ts
  limit 1000;
$$;

-- Envoie des changements ; la version la plus récente gagne
create or replace function kd_push(p_group text, p_rows jsonb)
returns timestamptz
language plpgsql security definer set search_path = public
as $$
declare r jsonb;
begin
  if length(p_group) < 12 then
    raise exception 'Code de groupe invalide';
  end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    insert into kd_items as t (group_code, kind, id, data, updated_at, deleted, server_ts)
    values (p_group, r->>'kind', r->>'id', r->'data', (r->>'updated_at')::bigint,
            coalesce((r->>'deleted')::boolean, false), clock_timestamp())
    on conflict (group_code, kind, id) do update
      set data = excluded.data, updated_at = excluded.updated_at,
          deleted = excluded.deleted, server_ts = clock_timestamp()
      where t.updated_at <= excluded.updated_at;
  end loop;
  return clock_timestamp();
end;
$$;

grant execute on function kd_pull(text, timestamptz) to anon;
grant execute on function kd_push(text, jsonb) to anon;
