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
