-- ============================================================================
-- Reelist Phase 2: Showtimes, Screens & Seat Reservation Holds (Demo / Preview)
-- Run this in Supabase SQL Editor to enable real DB-backed seat reservations.
-- Safe to re-run (idempotent).
-- ============================================================================

create table if not exists public.theaters (
  id text primary key,
  city_id text not null,
  name text not null check (char_length(name) between 1 and 150),
  short_name text not null check (char_length(short_name) between 1 and 80),
  location text not null default '',
  format text not null default '2D Digital',
  is_partner boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.screens (
  id uuid primary key default gen_random_uuid(),
  theater_id text not null references public.theaters(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  rows_count smallint not null default 8 check (rows_count between 4 and 20),
  cols_count smallint not null default 12 check (cols_count between 6 and 24),
  created_at timestamptz not null default now()
);

create table if not exists public.showtimes (
  id uuid primary key default gen_random_uuid(),
  tmdb_id integer not null check (tmdb_id > 0),
  media_type text not null default 'movie' check (media_type in ('movie', 'tv')),
  theater_id text not null references public.theaters(id) on delete cascade,
  screen_id uuid references public.screens(id) on delete set null,
  show_date date not null,
  show_time text not null check (char_length(show_time) between 3 and 20),
  starts_at timestamptz not null,
  language text not null default 'ta',
  format text not null default '2D',
  base_price_inr integer not null default 190 check (base_price_inr between 50 and 5000),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (screen_id, starts_at)
);

-- Seat reservations / demo holds (double-booking prevented at DB level)
create table if not exists public.seat_bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  showtime_id uuid references public.showtimes(id) on delete set null,
  showtime_key text not null check (char_length(showtime_key) between 3 and 160),
  tmdb_id integer not null check (tmdb_id > 0),
  media_type text not null default 'movie' check (media_type in ('movie', 'tv')),
  movie_title text not null check (char_length(movie_title) between 1 and 200),
  theater_name text not null check (char_length(theater_name) between 1 and 150),
  city_name text not null check (char_length(city_name) between 1 and 80),
  show_label text not null check (char_length(show_label) between 1 and 80),
  seat_ids text[] not null check (coalesce(array_length(seat_ids, 1), 0) between 1 and 12),
  total_inr integer not null check (total_inr >= 0 and total_inr <= 50000),
  booking_code text not null unique check (booking_code ~ '^RL-[A-Z0-9]{6,12}$'),
  status text not null default 'reserved' check (status in ('reserved', 'cancelled')),
  is_demo_hold boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.seat_bookings drop constraint if exists seat_bookings_seat_ids_check;
alter table public.seat_bookings add constraint seat_bookings_seat_ids_check
  check (coalesce(array_length(seat_ids, 1), 0) between 1 and 12);

create index if not exists idx_seat_bookings_showtime_key
  on public.seat_bookings (showtime_key)
  where status = 'reserved';

-- Enable RLS
alter table public.theaters enable row level security;
alter table public.screens enable row level security;
alter table public.showtimes enable row level security;
alter table public.seat_bookings enable row level security;

-- Public catalog read policies
drop policy if exists "theaters viewable by everyone" on public.theaters;
create policy "theaters viewable by everyone" on public.theaters
  for select to anon, authenticated using (true);

drop policy if exists "screens viewable by everyone" on public.screens;
create policy "screens viewable by everyone" on public.screens
  for select to anon, authenticated using (true);

drop policy if exists "active showtimes viewable by everyone" on public.showtimes;
create policy "active showtimes viewable by everyone" on public.showtimes
  for select to anon, authenticated using (is_active = true);

-- Own seat reservations only (users never see other users' personal booking rows)
drop policy if exists "users read own reservations" on public.seat_bookings;
create policy "users read own reservations" on public.seat_bookings
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "users insert own reservations" on public.seat_bookings;
create policy "users insert own reservations" on public.seat_bookings
  for insert to authenticated
  with check ((select auth.uid()) = user_id and status = 'reserved');

drop policy if exists "users cancel own reservations" on public.seat_bookings;
create policy "users cancel own reservations" on public.seat_bookings
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and status = 'cancelled');

-- Aggregate view of taken seats per showtime (NO user_id or personal data exposed)
create or replace view public.showtime_occupied_seats as
  select
    showtime_key,
    seat_id
  from public.seat_bookings,
       unnest(seat_ids) as seat_id
  where status = 'reserved';

grant select on public.theaters to anon, authenticated;
grant select on public.screens to anon, authenticated;
grant select on public.showtimes to anon, authenticated;
grant select, insert, update on public.seat_bookings to authenticated;
grant select on public.showtime_occupied_seats to anon, authenticated;

-- Atomic server-side overlap prevention & per-user limit
create or replace function public.enforce_seat_availability() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.status = 'reserved' then
    -- Prevent holding > 10 active reservations per user to block seat hoarding
    if (select count(*) from public.seat_bookings
        where user_id = new.user_id and status = 'reserved') >= 10 then
      raise exception 'Active reservation limit reached (10)';
    end if;

    -- Prevent double booking any requested seat in the same showtime_key
    if exists (
      select 1 from public.seat_bookings sb
      where sb.showtime_key = new.showtime_key
        and sb.status = 'reserved'
        and sb.seat_ids && new.seat_ids
    ) then
      raise exception 'Seat already reserved';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists seat_bookings_availability on public.seat_bookings;
create trigger seat_bookings_availability before insert on public.seat_bookings
  for each row execute function public.enforce_seat_availability();
