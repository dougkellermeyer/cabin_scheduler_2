-- Run this once in the Supabase SQL editor on a new project, then run seed.sql.
-- Order: family members, profiles, notifications, cabins, bookings, holidays,
-- then the new user trigger.

create extension if not exists btree_gist with schema extensions;

-- ─── Family members (account allowlist) ─────────────────────────────────────
-- Only these emails can have an account, and the row decides their family.
-- RLS is on with no policies, so the app can't read or change this list.
-- To add someone, insert them here first, then create their login in the
-- Supabase dashboard (Authentication > Users > Add user):
--   insert into public.family_members (email, full_name, family)
--   values ('someone@example.com', 'Some One', 'Aubrey');
create table public.family_members (
  email      text primary key check (email = lower(trim(email))),
  full_name  text not null,
  family     text not null check (family in ('Kellermeyer', 'Aubrey')),
  created_at timestamptz not null default now()
);

alter table public.family_members enable row level security;
revoke all on public.family_members from anon, authenticated;

-- ─── Profiles ───────────────────────────────────────────────────────────────
-- One row per auth user, created by the new user trigger at the bottom.
create table public.user_profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text,
  family     text not null check (family in ('Kellermeyer', 'Aubrey')),
  role       text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;

-- Everyone signed in can see names and families, so the calendar can show them.
create policy "Members read all profiles" on public.user_profiles
  for select to authenticated using (true);
create policy "Users update own profile" on public.user_profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- Users can edit their name, but not their family or role.
revoke all on public.user_profiles from anon, authenticated;
grant select on public.user_profiles to authenticated;
grant update (full_name) on public.user_profiles to authenticated;

-- ─── Notifications ──────────────────────────────────────────────────────────
-- Shown in the header bell. Users can read and dismiss/complete their own;
-- create them from triggers, server code with the service role, or SQL.
create table public.notifications (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  type         text not null,
  message      text not null,
  action_url   text,
  is_dismissed boolean not null default false,
  dismissed_at timestamptz,
  is_completed boolean not null default false,
  created_at   timestamptz not null default now()
);

create index notifications_user_id_idx on public.notifications (user_id);

alter table public.notifications enable row level security;

create policy "Users read own notifications" on public.notifications
  for select to authenticated using (auth.uid() = user_id);
create policy "Users update own notifications" on public.notifications
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (is_dismissed, dismissed_at, is_completed) on public.notifications to authenticated;

-- ─── Cabins ─────────────────────────────────────────────────────────────────
-- Add the second cabin later with another insert.
create table public.cabins (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  nickname   text,
  created_at timestamptz not null default now()
);

alter table public.cabins enable row level security;

create policy "Members read cabins" on public.cabins
  for select to authenticated using (true);

revoke all on public.cabins from anon, authenticated;
grant select on public.cabins to authenticated;

insert into public.cabins (name, nickname) values ('Evanswood', 'Gram''s cabin');

-- ─── Bookings ───────────────────────────────────────────────────────────────
-- Stays are whole days and include both start_date and end_date. A stay ending
-- January 1 takes all of January 1, so the next one can start January 2.
create table public.bookings (
  id         uuid primary key default gen_random_uuid(),
  cabin_id   uuid not null references public.cabins (id),
  -- No cascade: a user with bookings can't be deleted, which protects the history.
  user_id    uuid not null default auth.uid() references public.user_profiles (id),
  -- Filled in by the trigger below from the booker's profile.
  family     text not null check (family in ('Kellermeyer', 'Aubrey')),
  start_date date not null,
  end_date   date not null,
  notes      text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  constraint bookings_valid_dates check (end_date >= start_date),
  constraint bookings_no_overlap exclude using gist (
    cabin_id with =,
    daterange(start_date, end_date, '[]') with &&
  )
);

create index bookings_user_id_idx on public.bookings (user_id);

-- Booking rules:
--   1. Stays must fall within the current calendar year.
--   2. Before June 1 at 9:00 am Eastern, a family can hold at most 14 days per
--      calendar month at a cabin. After that, the limit is off until January 1.
create or replace function public.enforce_booking_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_days    constant integer := 14;
  v_now       timestamp := now() at time zone 'America/New_York';
  v_year      integer := extract(year from v_now);
  v_month     date;
  v_month_end date;
  v_booked    integer;
  v_requested integer;
begin
  -- Saving a booking without moving its dates never re-runs the rules.
  if tg_op = 'UPDATE'
     and new.start_date = old.start_date
     and new.end_date = old.end_date then
    return new;
  end if;

  if tg_op = 'INSERT' then
    select p.family into new.family
      from public.user_profiles p where p.id = new.user_id;
  end if;

  if extract(year from new.start_date) <> v_year
     or extract(year from new.end_date) <> v_year then
    raise exception 'You can only book dates in %.', v_year;
  end if;

  if v_now < make_timestamp(v_year, 6, 1, 9, 0, 0) then
    -- Stops two relatives booking at the same moment from both passing the check.
    perform pg_advisory_xact_lock(
      hashtextextended(new.cabin_id::text || new.family, 0));

    v_month := make_date(v_year, extract(month from new.start_date)::integer, 1);
    while v_month <= new.end_date loop
      v_month_end := (v_month + interval '1 month')::date - 1;

      select coalesce(sum(
               least(b.end_date, v_month_end) - greatest(b.start_date, v_month) + 1), 0)
        into v_booked
        from public.bookings b
        where b.family = new.family
          and b.cabin_id = new.cabin_id
          and b.id <> new.id
          and b.start_date <= v_month_end
          and b.end_date >= v_month;

      v_requested := least(new.end_date, v_month_end) - greatest(new.start_date, v_month) + 1;

      if v_booked + v_requested > max_days then
        raise exception 'The % family can book % days in % until June 1 at 9:00 am Eastern. Already booked: %. Requested: %.',
          new.family, max_days, trim(to_char(v_month, 'Month')), v_booked, v_requested;
      end if;

      v_month := v_month_end + 1;
    end loop;
  end if;

  return new;
end;
$$;

create trigger enforce_booking_rules
  before insert or update on public.bookings
  for each row execute function public.enforce_booking_rules();

alter table public.bookings enable row level security;

create policy "Members read all bookings" on public.bookings
  for select to authenticated using (true);
create policy "Users create own bookings" on public.bookings
  for insert to authenticated with check (auth.uid() = user_id);
create policy "Users update own bookings" on public.bookings
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users delete own bookings" on public.bookings
  for delete to authenticated using (auth.uid() = user_id);

-- user_id and family aren't writable, so nobody can book as someone else.
revoke all on public.bookings from anon, authenticated;
grant select, delete on public.bookings to authenticated;
grant insert (cabin_id, start_date, end_date, notes) on public.bookings to authenticated;
grant update (start_date, end_date, notes) on public.bookings to authenticated;

-- ─── Holidays ───────────────────────────────────────────────────────────────
-- Tracking only for now; no rotation rule yet. Both dates are inclusive.
create table public.holidays (
  id        uuid primary key default gen_random_uuid(),
  name      text not null,
  starts_on date not null,
  ends_on   date not null check (ends_on >= starts_on),
  unique (name, starts_on)
);

alter table public.holidays enable row level security;

create policy "Members read holidays" on public.holidays
  for select to authenticated using (true);

revoke all on public.holidays from anon, authenticated;
grant select on public.holidays to authenticated;

-- July 4th week is July 1-7, loaded for 2027 through 2040.
insert into public.holidays (name, starts_on, ends_on)
select 'July 4th week', make_date(y, 7, 1), make_date(y, 7, 7)
from generate_series(2027, 2040) as y;

-- Who had the cabin for each holiday:
--   select * from public.holiday_bookings order by starts_on;
create view public.holiday_bookings with (security_invoker = true) as
select
  h.name as holiday,
  extract(year from h.starts_on)::integer as year,
  h.starts_on,
  h.ends_on,
  c.name as cabin,
  b.id as booking_id,
  b.family,
  p.full_name as booked_by,
  b.start_date,
  b.end_date
from public.holidays h
join public.bookings b
  on daterange(b.start_date, b.end_date, '[]') && daterange(h.starts_on, h.ends_on, '[]')
join public.cabins c on c.id = b.cabin_id
join public.user_profiles p on p.id = b.user_id;

revoke all on public.holiday_bookings from anon, authenticated;
grant select on public.holiday_bookings to authenticated;

-- ─── New user trigger ───────────────────────────────────────────────────────
-- Rejects emails that aren't in family_members; otherwise creates the profile
-- with the right name and family, plus a welcome notification.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.family_members;
begin
  select * into v_member
    from public.family_members m where m.email = lower(new.email);

  if not found then
    raise exception 'This email is not on the family list';
  end if;

  insert into public.user_profiles (id, full_name, family)
    values (new.id, v_member.full_name, v_member.family);

  insert into public.notifications (user_id, type, message, action_url)
    values (new.id, 'welcome', 'Welcome to the family cabin scheduler!', '/');

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
