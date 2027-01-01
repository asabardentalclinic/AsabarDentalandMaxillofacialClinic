create table if not exists public.portfolio (
  id text primary key,
  source text not null,
  after_source text,
  alt text not null check (char_length(alt) between 3 and 180),
  class_name text not null,
  position integer not null
);

alter table public.portfolio
  add column if not exists after_source text;

alter table public.portfolio enable row level security;
grant select, insert, update, delete on public.portfolio to service_role;

create table if not exists public.private_records (
  id uuid primary key,
  kind text not null check (kind in ('appointment', 'patient-card')),
  encrypted_payload text not null,
  created_at timestamptz not null,
  status text not null check (status in ('pending', 'pending-payment', 'approved'))
);

alter table public.private_records enable row level security;
revoke all on table public.private_records from public, anon, authenticated;
grant select, insert, update, delete on table public.private_records to service_role;

create or replace function public.replace_portfolio_items(p_items jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if pg_catalog.jsonb_typeof(p_items) <> 'array' then
    raise exception 'Portfolio items must be a JSON array.';
  end if;

  delete from public.portfolio where id is not null;

  insert into public.portfolio (
    id, source, after_source, alt, class_name, position
  )
  select
    item.id,
    item.source,
    item.after_source,
    item.alt,
    item.class_name,
    item.position
  from pg_catalog.jsonb_to_recordset(p_items) as item(
    id text,
    source text,
    after_source text,
    alt text,
    class_name text,
    position integer
  );
end;
$$;

revoke all on function public.replace_portfolio_items(jsonb)
  from public, anon, authenticated;
grant execute on function public.replace_portfolio_items(jsonb) to service_role;

insert into public.portfolio (id, source, alt, class_name, position)
values
  ('chair', '/images/dental-chair.webp', 'Dental chair and treatment equipment in the clinic', 'gallery-image--chair', 0),
  ('team', '/images/surgery-team.jpg', 'Members of the clinic''s surgical care team', 'gallery-image--team', 1),
  ('restoration', '/images/dental-bridge.webp', 'Dental bridge restoration', 'gallery-image--restoration', 2),
  ('plaza', '/images/amadubem-plaza.webp', 'Amadubem Plaza, where the clinic is located', 'gallery-image--plaza', 3)
on conflict (id) do nothing;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'admc-portfolio',
  'admc-portfolio',
  true,
  8388608,
  array['image/avif', 'image/gif', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
