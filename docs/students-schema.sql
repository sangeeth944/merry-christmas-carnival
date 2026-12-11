-- Christmas Carnival student profile schema
-- Run this once in Supabase Dashboard -> SQL Editor.
-- Passwords are intentionally NOT stored here. Supabase Auth securely hashes
-- and verifies passwords; public.students is a profile table linked to auth.users.

create table if not exists public.students (
  uid uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  email text not null unique,
  batch text not null,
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
  insert into public.students (uid, name, email, batch)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    lower(new.email),
    coalesce(new.raw_user_meta_data ->> 'batch', '')
  )
  on conflict (uid) do update
    set name = excluded.name,
        email = excluded.email,
        batch = excluded.batch;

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
  updated_at timestamptz not null default now()
);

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

  insert into public.student_leaderboard (uid, name, points, updated_at)
  values (new.uid, new.name, new.points, now())
  on conflict (uid) do update
    set name = excluded.name,
        points = excluded.points,
        updated_at = now();
  return new;
end;
$$;

drop trigger if exists sync_student_leaderboard_after_student_change on public.students;
create trigger sync_student_leaderboard_after_student_change
  after insert or update of name, points or delete on public.students
  for each row execute function public.sync_student_leaderboard();

-- Backfill existing student profiles into the public-safe leaderboard projection.
insert into public.student_leaderboard (uid, name, points)
select uid, name, points from public.students
on conflict (uid) do update
  set name = excluded.name, points = excluded.points, updated_at = now();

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
