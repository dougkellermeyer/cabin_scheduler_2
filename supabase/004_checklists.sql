-- Run once after 003_cabin_pages.sql.
-- Opening and closing checklists, shared by everyone who can see the cabin.
begin;

create table public.checklist_items (
  id         uuid primary key default gen_random_uuid(),
  cabin_id   uuid not null references public.cabins (id) on delete cascade,
  list       text not null check (list in ('opening', 'closing')),
  text       text not null check (char_length(trim(text)) between 1 and 200),
  is_done    boolean not null default false,
  created_at timestamptz not null default now()
);

create index checklist_items_cabin_id_idx on public.checklist_items (cabin_id);

alter table public.checklist_items enable row level security;

-- Anyone who can see a cabin can do anything with its checklists.
create policy "Members manage checklists for their cabins" on public.checklist_items
  for all to authenticated
  using (exists (select 1 from public.cabins c where c.id = cabin_id))
  with check (exists (select 1 from public.cabins c where c.id = cabin_id));

revoke all on public.checklist_items from anon, authenticated;
grant select, insert, update, delete on public.checklist_items to authenticated;

commit;
