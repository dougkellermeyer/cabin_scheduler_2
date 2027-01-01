-- Run once after 002_cabins.sql.
-- Info pages for each cabin, shown as tabs next to the calendar.
-- Add another tab to every cabin from the SQL editor:
--   insert into public.cabin_pages (cabin_id, slug, title, sort_order)
--   select id, 'contacts', 'Contacts', 3 from public.cabins;
begin;

create table public.cabin_pages (
  id         uuid primary key default gen_random_uuid(),
  cabin_id   uuid not null references public.cabins (id) on delete cascade,
  slug       text not null check (slug ~ '^[a-z0-9-]+$'),
  title      text not null,
  body       text not null default '' check (char_length(body) <= 20000),
  sort_order integer not null default 0,
  updated_at timestamptz,
  updated_by uuid references public.user_profiles (id) on delete set null,
  unique (cabin_id, slug)
);

alter table public.cabin_pages enable row level security;

-- Anyone who can see a cabin can read and edit its pages.
create policy "Members read pages for their cabins" on public.cabin_pages
  for select to authenticated using (
    exists (select 1 from public.cabins c where c.id = cabin_id)
  );
create policy "Members edit pages for their cabins" on public.cabin_pages
  for update to authenticated using (
    exists (select 1 from public.cabins c where c.id = cabin_id)
  );

-- Only the text can be edited from the app.
revoke all on public.cabin_pages from anon, authenticated;
grant select on public.cabin_pages to authenticated;
grant update (body) on public.cabin_pages to authenticated;

create function public.stamp_cabin_page()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;

create trigger stamp_cabin_page
  before update of body on public.cabin_pages
  for each row execute function public.stamp_cabin_page();

insert into public.cabin_pages (cabin_id, slug, title, sort_order)
select c.id, p.slug, p.title, p.sort_order
from public.cabins c
cross join (values
  ('opening-closing', 'Opening & closing', 1),
  ('wifi', 'Wi-Fi', 2)
) as p (slug, title, sort_order);

commit;
