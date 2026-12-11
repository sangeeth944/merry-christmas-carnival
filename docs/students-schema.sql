-- Christmas Carnival student profile schema
-- Run this once in Supabase Dashboard -> SQL Editor.
-- Passwords are intentionally NOT stored here. Supabase Auth securely hashes
-- and verifies passwords; public.students is a profile table linked to auth.users.

create table if not exists public.students (
  uid uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  email text not null unique,
  batch text not null,
  batch_year text,
  short_id text unique,
  avatar_url text,
  role text not null default 'student' check (role = 'student'),
  tickets integer not null default 0 check (tickets >= 0),
  points integer not null default 0 check (points >= 0),
  created_at timestamptz not null default now()
);

alter table public.students enable row level security;

-- A student can read only their own profile. Ticket/point/role changes should
-- be performed by trusted server-side/admin logic, not by the browser client.
drop policy if exists "Students can read their own profile" on public.students;
create policy "Students can read their own profile"
  on public.students
  for select
  to authenticated
  using (auth.uid() = uid);

grant select on public.students to authenticated;

create or replace function public.create_student_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.students (uid, name, email, batch, batch_year)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    lower(new.email),
    coalesce(new.raw_user_meta_data ->> 'batch', ''),
    coalesce(new.raw_user_meta_data ->> 'batch_year', new.raw_user_meta_data ->> 'batch', '')
  )
  on conflict (uid) do update
    set name = excluded.name,
        email = excluded.email,
        batch = excluded.batch,
        batch_year = excluded.batch_year;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_student on auth.users;
create trigger on_auth_user_created_student
  after insert on auth.users
  for each row execute function public.create_student_profile();


-- Safe public leaderboard projection. Student emails and ticket balances are
-- deliberately NOT exposed to other students.
create table if not exists public.student_leaderboard (
  uid uuid primary key references public.students(uid) on delete cascade,
  name text not null,
  points integer not null default 0,
  batch_year text,
  avatar_url text,
  updated_at timestamptz not null default now()
);

-- Ensure upgraded projects have the public profile fields before triggers/backfills use them.
alter table public.students add column if not exists batch_year text;
alter table public.students add column if not exists short_id text;
alter table public.students add column if not exists avatar_url text;
alter table public.student_leaderboard add column if not exists batch_year text;
alter table public.student_leaderboard add column if not exists avatar_url text;

alter table public.student_leaderboard enable row level security;
drop policy if exists "Authenticated users can read public leaderboard" on public.student_leaderboard;
create policy "Authenticated users can read public leaderboard"
  on public.student_leaderboard for select to authenticated using (true);
grant select on public.student_leaderboard to authenticated;

create or replace function public.sync_student_leaderboard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.student_leaderboard where uid = old.uid;
    return old;
  end if;

  insert into public.student_leaderboard (uid, name, points, batch_year, avatar_url, updated_at)
  values (new.uid, new.name, new.points, new.batch_year, new.avatar_url, now())
  on conflict (uid) do update
    set name = excluded.name,
        points = excluded.points,
        batch_year = excluded.batch_year,
        avatar_url = excluded.avatar_url,
        updated_at = now();
  return new;
end;
$$;

drop trigger if exists sync_student_leaderboard_after_student_change on public.students;
create trigger sync_student_leaderboard_after_student_change
  after insert or update of name, points or delete on public.students
  for each row execute function public.sync_student_leaderboard();

-- Backfill existing student profiles into the public-safe leaderboard projection.
insert into public.student_leaderboard (uid, name, points, batch_year, avatar_url)
select uid, name, points, batch_year, avatar_url from public.students
on conflict (uid) do update
  set name = excluded.name, points = excluded.points, batch_year = excluded.batch_year, avatar_url = excluded.avatar_url, updated_at = now();

-- Enable realtime for each student's private row and the safe public leaderboard.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'students'
  ) then
    alter publication supabase_realtime add table public.students;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'student_leaderboard'
  ) then
    alter publication supabase_realtime add table public.student_leaderboard;
  end if;
end;
$$;


-- Overall rank is calculated in the database so it remains correct even when
-- the college has more rows than the Supabase REST API's default row limit.
create or replace function public.get_student_rank(p_student_uid uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when exists (select 1 from public.student_leaderboard where uid = p_student_uid)
    then (
      select count(*)::integer + 1
      from public.student_leaderboard mine
      join public.student_leaderboard other on other.points > mine.points
      where mine.uid = p_student_uid
    )
    else null
  end;
$$;

grant execute on function public.get_student_rank(uuid) to authenticated;


-- Profile fields and compact student IDs (six uppercase alphanumeric characters).
alter table public.students add column if not exists batch_year text;
alter table public.students add column if not exists short_id text;
alter table public.students add column if not exists avatar_url text;
alter table public.student_leaderboard add column if not exists batch_year text;
alter table public.student_leaderboard add column if not exists avatar_url text;

create unique index if not exists students_short_id_unique on public.students(short_id);

create or replace function public.assign_student_short_id()
returns trigger language plpgsql set search_path = '' as $$
declare candidate text;
begin
  if new.short_id is null or new.short_id = '' then
    loop
      candidate := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
      exit when not exists (select 1 from public.students where short_id = candidate);
    end loop;
    new.short_id := candidate;
  end if;
  return new;
end;
$$;

drop trigger if exists assign_student_short_id_before_insert on public.students;
create trigger assign_student_short_id_before_insert
before insert on public.students for each row
execute function public.assign_student_short_id();

update public.students set short_id = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
where short_id is null;

update public.students set batch_year = batch where batch_year is null;
update public.student_leaderboard l
set batch_year = s.batch_year, avatar_url = s.avatar_url
from public.students s where s.uid = l.uid;

drop policy if exists "Students can update their own profile" on public.students;
create policy "Students can update their own profile"
on public.students for update to authenticated
using (auth.uid() = uid) with check (auth.uid() = uid);
grant update (name, batch, batch_year, avatar_url) on public.students to authenticated;

-- Public avatar bucket; each student can manage files under their own UID folder.
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = true;

drop policy if exists "Public can view student avatars" on storage.objects;
create policy "Public can view student avatars"
on storage.objects for select using (bucket_id = 'avatars');

drop policy if exists "Students upload their own avatars" on storage.objects;
create policy "Students upload their own avatars"
on storage.objects for insert to authenticated
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Students update their own avatars" on storage.objects;
create policy "Students update their own avatars"
on storage.objects for update to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- Keep public leaderboard synced when profile photo or batch changes.
drop trigger if exists sync_student_leaderboard_after_student_change on public.students;
create trigger sync_student_leaderboard_after_student_change
after insert or update of name, points, batch_year, avatar_url or delete on public.students
for each row execute function public.sync_student_leaderboard();

insert into public.student_leaderboard (uid, name, points, batch_year, avatar_url)
select uid, name, points, batch_year, avatar_url from public.students
on conflict (uid) do update set
name = excluded.name, points = excluded.points,
batch_year = excluded.batch_year, avatar_url = excluded.avatar_url, updated_at = now();
