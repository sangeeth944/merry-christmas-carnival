-- Super-admin ticket workflow for the Christmas Carnival.
-- Run this migration in the Supabase SQL Editor before deploying the matching UI.

create table if not exists public.ticket_transactions (
  id uuid primary key default gen_random_uuid(),
  student_uid uuid not null references public.students(uid) on delete cascade,
  admin_id uuid not null references public.admins(id),
  transaction_type text not null check (transaction_type in ('flag_reward','gpay_purchase')),
  tickets_delta integer not null check (tickets_delta > 0),
  amount_inr numeric(10,2) not null default 0 check (amount_inr >= 0),
  flags_collected integer,
  created_at timestamptz not null default now()
);

alter table public.ticket_transactions enable row level security;
revoke all on public.ticket_transactions from anon, authenticated;

create or replace function public.admin_grant_tickets(
  p_token uuid,
  p_uid uuid,
  p_tickets integer,
  p_transaction_type text,
  p_amount_inr numeric default 0,
  p_flags_collected integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin_id uuid;
  v_role text;
  v_student public.students%rowtype;
begin
  select a.id, a.role into v_admin_id, v_role
  from public.admin_sessions s
  join public.admins a on a.id = s.admin_id
  where s.token = p_token and s.expires_at > now();

  if v_admin_id is null then raise exception 'Admin session expired. Sign in again.'; end if;
  if v_role <> 'super_admin' then raise exception 'Only super admins can manage tickets.'; end if;
  if p_tickets is null or p_tickets < 1 or p_tickets > 100000 then raise exception 'Ticket grant must be between 1 and 100000.'; end if;
  if p_transaction_type not in ('flag_reward','gpay_purchase') then raise exception 'Invalid ticket transaction type.'; end if;
  if coalesce(p_amount_inr,0) < 0 then raise exception 'Amount cannot be negative.'; end if;
  if p_transaction_type = 'flag_reward' and (p_flags_collected is null or p_flags_collected < 1) then
    raise exception 'Enter a valid number of flags collected.';
  end if;
  -- The UI defaults to 5 tickets per flag; an authorized super admin may
  -- override the final grant amount when an exception needs to be recorded.
  if p_transaction_type = 'gpay_purchase' and coalesce(p_amount_inr,0) <= 0 then
    raise exception 'A GPay purchase must have a positive amount.';
  end if;

  update public.students
  set tickets = coalesce(tickets,0) + p_tickets
  where uid = p_uid
  returning * into v_student;

  if not found then raise exception 'Student not found.'; end if;

  insert into public.ticket_transactions(student_uid,admin_id,transaction_type,tickets_delta,amount_inr,flags_collected)
  values(p_uid,v_admin_id,p_transaction_type,p_tickets,coalesce(p_amount_inr,0),p_flags_collected);

  return jsonb_build_object(
    'uid',v_student.uid,'short_id',v_student.short_id,'name',v_student.name,
    'email',v_student.email,'batch',coalesce(v_student.batch_year,v_student.batch),
    'tickets',v_student.tickets,'points',v_student.points
  );
end;
$$;

-- Keep the legacy function for game_admin point awards, but deny every point
-- mutation by super_admin. Super admins must use admin_grant_tickets instead.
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
    if coalesce(p_ticket_delta,0) <> 0 then
      raise exception 'Use the audited ticket-grant workflow to add tickets.';
    end if;
    if p_points_set is not null or p_points_delta is not null then
      raise exception 'Super admins are not permitted to modify points.';
    end if;
    select * into updated from public.students where uid=p_uid;
  else
    raise exception 'Unknown admin role.';
  end if;

  return jsonb_build_object('uid',updated.uid,'short_id',updated.short_id,'name',updated.name,
    'email',updated.email,'batch',coalesce(updated.batch_year,updated.batch),
    'tickets',updated.tickets,'points',updated.points);
end;
$$;

revoke all on function public.admin_grant_tickets(uuid,uuid,integer,text,numeric,integer) from public;
grant execute on function public.admin_grant_tickets(uuid,uuid,integer,text,numeric,integer) to anon, authenticated;

-- Student pages already subscribe to public.students. Ensure that table is
-- included in Supabase Realtime publication (safe to run more than once).
alter table public.students replica identity full;
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'students'
  ) then
    alter publication supabase_realtime add table public.students;
  end if;
end $$;
