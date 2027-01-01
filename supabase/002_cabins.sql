-- Run once after schema.sql, then run seed.sql again to fill in the addresses.
-- Adds Kellermeyer Camp, and controls who can see and book each cabin.
begin;

alter table public.cabins
  add column slug        text unique check (slug ~ '^[a-z0-9-]+$'),
  add column address     text,
  -- Null means both families can see it.
  add column visible_to  text check (visible_to in ('Kellermeyer', 'Aubrey')),
  add column is_bookable boolean not null default false,
  add column sort_order  integer not null default 0;

update public.cabins
  set slug = 'evanswood', nickname = 'Gram''s Camp', is_bookable = true, sort_order = 1
  where name = 'Evanswood';

insert into public.cabins (name, slug, visible_to, is_bookable, sort_order)
  values ('Kellermeyer Camp', 'kellermeyer-camp', 'Kellermeyer', false, 2);

alter table public.cabins alter column slug set not null;

-- People only see cabins shared with both families or belonging to their own.
drop policy "Members read cabins" on public.cabins;
create policy "Members read their cabins" on public.cabins
  for select to authenticated using (
    visible_to is null
    or visible_to = (select p.family from public.user_profiles p where p.id = auth.uid())
  );

-- Bookings follow the same rule: the cabins lookup here only finds visible cabins.
drop policy "Members read all bookings" on public.bookings;
create policy "Members read bookings for their cabins" on public.bookings
  for select to authenticated using (
    exists (select 1 from public.cabins c where c.id = cabin_id)
  );

drop policy "Users create own bookings" on public.bookings;
create policy "Users create own bookings" on public.bookings
  for insert to authenticated with check (
    auth.uid() = user_id
    and exists (select 1 from public.cabins c where c.id = cabin_id)
  );

create function public.check_cabin_bookable()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.cabins c where c.id = new.cabin_id and c.is_bookable
  ) then
    raise exception 'This cabin is not open for booking.';
  end if;
  return new;
end;
$$;

create trigger check_cabin_bookable
  before insert on public.bookings
  for each row execute function public.check_cabin_bookable();

commit;
