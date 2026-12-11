-- Separate Christmas Carnival admin access.
-- Run in Supabase SQL Editor. Admin passwords are bcrypt hashes in admins.password.
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.admins (
  id uuid primary key default gen_random_uuid(),
  login_id text not null unique,
  name text not null,
  password text not null,
  role text not null check (role in ('super_admin','game_admin')),
  game_name text,
  created_at timestamptz not null default now(),
  constraint game_admin_requires_game check (role <> 'game_admin' or nullif(trim(game_name),'') is not null)
);
create unique index if not exists admins_login_id_case_insensitive on public.admins(lower(login_id));
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create table if not exists public.admin_sessions (
  token uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.admins(id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '8 hours'),
  created_at timestamptz not null default now()
);
alter table public.admin_sessions enable row level security;
revoke all on public.admin_sessions from anon, authenticated;

create or replace function public.admin_login(p_login_id text, p_password text)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare a public.admins%rowtype; t uuid;
begin
  if length(coalesce(p_login_id,'')) > 254 or length(coalesce(p_password,'')) > 200 then
    return jsonb_build_object('ok',false,'message','Invalid login ID or password.');
  end if;
  select * into a from public.admins where lower(login_id)=lower(trim(p_login_id));
  if not found or a.password <> extensions.crypt(p_password, a.password) then
    return jsonb_build_object('ok',false,'message','Invalid login ID or password.');
  end if;
  insert into public.admin_sessions(admin_id) values(a.id) returning token into t;
  return jsonb_build_object('ok',true,'token',t,'name',a.name,'role',a.role,'game_name',a.game_name);
end;
$$;

create or replace function public.admin_logout(p_token uuid)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from public.admin_sessions where token=p_token;
  return true;
end;
$$;

create or replace function public.admin_lookup_student(p_token uuid, p_identifier text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare result jsonb;
begin
  if not exists (
    select 1 from public.admin_sessions s join public.admins a on a.id=s.admin_id
    where s.token=p_token and s.expires_at > now()
  ) then raise exception 'Admin session expired. Sign in again.'; end if;
  if nullif(trim(p_identifier),'') is null or length(trim(p_identifier)) > 254 then
    raise exception 'Enter a student UID, short ID, or email.';
  end if;
  select jsonb_build_object(
    'uid',uid,'short_id',short_id,'name',name,'email',email,
    'batch',coalesce(batch_year,batch),'tickets',tickets,'points',points
  ) into result
  from public.students
  where uid::text=trim(p_identifier)
     or upper(short_id)=upper(trim(p_identifier))
     or lower(email)=lower(trim(p_identifier))
  limit 1;
  if result is null then raise exception 'No student matched that ID.'; end if;
  return result;
end;
$$;

create or replace function public.admin_apply_student_changes(
  p_token uuid,
  p_uid uuid,
  p_ticket_delta integer default 0,
  p_points_set integer default null,
  p_points_delta integer default null
)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare admin_role text; updated public.students%rowtype;
begin
  select a.role into admin_role
  from public.admin_sessions s join public.admins a on a.id=s.admin_id
  where s.token=p_token and s.expires_at > now();
  if admin_role is null then raise exception 'Admin session expired. Sign in again.'; end if;
  if not exists(select 1 from public.students where uid=p_uid) then raise exception 'Student not found.'; end if;

  if admin_role='game_admin' then
    if coalesce(p_ticket_delta,0) <> 0 or p_points_set is not null then
      raise exception 'Game admins can award points only.';
    end if;
    if p_points_delta is null or p_points_delta < 1 or p_points_delta > 100 then
      raise exception 'Game admins may award between 1 and 100 points per action.';
    end if;
    update public.students set points=points+p_points_delta where uid=p_uid returning * into updated;
  elsif admin_role='super_admin' then
    if p_points_delta is not null and p_points_set is not null then
      raise exception 'Choose either set points or add points, not both.';
    end if;
    if p_points_set is not null and p_points_set < 0 then raise exception 'Points cannot be negative.'; end if;
    update public.students
    set tickets=tickets+coalesce(p_ticket_delta,0),
        points=case when p_points_set is not null then p_points_set
                    when p_points_delta is not null then points+p_points_delta
                    else points end
    where uid=p_uid and tickets+coalesce(p_ticket_delta,0)>=0
    returning * into updated;
    if not found then raise exception 'Ticket balance cannot become negative.'; end if;
  else
    raise exception 'Unknown admin role.';
  end if;
  return jsonb_build_object('uid',updated.uid,'short_id',updated.short_id,'name',updated.name,
    'email',updated.email,'batch',coalesce(updated.batch_year,updated.batch),
    'tickets',updated.tickets,'points',updated.points);
end;
$$;

revoke all on function public.admin_login(text,text) from public;
revoke all on function public.admin_logout(uuid) from public;
revoke all on function public.admin_lookup_student(uuid,text) from public;
revoke all on function public.admin_apply_student_changes(uuid,uuid,integer,integer,integer) from public;
grant execute on function public.admin_login(text,text) to anon, authenticated;
grant execute on function public.admin_logout(uuid) to anon, authenticated;
grant execute on function public.admin_lookup_student(uuid,text) to anon, authenticated;
grant execute on function public.admin_apply_student_changes(uuid,uuid,integer,integer,integer) to anon, authenticated;

-- Example only: replace the values and run once per admin.
-- Super Admin (email login):
-- insert into public.admins(login_id,name,password,role)
-- values ('admin@college.edu','Carnival Super Admin',
--         extensions.crypt('REPLACE_WITH_A_LONG_PASSWORD',extensions.gen_salt('bf',12)),
--         'super_admin');
-- Game Volunteer (stall code login):
-- insert into public.admins(login_id,name,password,role,game_name)
-- values ('GAME01','Bucket Ball Volunteer',
--         extensions.crypt('REPLACE_WITH_A_LONG_PASSWORD',extensions.gen_salt('bf',12)),
--         'game_admin','Bucket Ball Toss');
