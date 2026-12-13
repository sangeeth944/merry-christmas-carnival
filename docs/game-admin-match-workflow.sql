-- Game-admin match workflow: atomic bulk ticket deduction and winner point awards.
create table if not exists public.game_match_transactions (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.admins(id),
  match_type text not null default 'group' check (match_type in ('individual','group')),
  team_a_uids uuid[] not null default '{}',
  team_b_uids uuid[] not null default '{}',
  tickets_per_player integer not null check (tickets_per_player > 0),
  winning_team text check (winning_team in ('A','B','individual')),
  points_each integer,
  created_at timestamptz not null default now()
);
alter table public.game_match_transactions enable row level security;
revoke all on public.game_match_transactions from anon, authenticated;

create or replace function public.admin_start_group_game(
  p_token uuid, p_team_a uuid[], p_team_b uuid[], p_tickets_per_player integer
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_admin uuid; v_role text; v_uid uuid; v_shortages jsonb := '[]'::jsonb;
begin
  select a.id,a.role into v_admin,v_role from public.admin_sessions s join public.admins a on a.id=s.admin_id
  where s.token=p_token and s.expires_at>now();
  if v_admin is null or v_role<>'game_admin' then raise exception 'Valid game-admin session required.'; end if;
  if coalesce(array_length(p_team_a,1),0)<1 or coalesce(array_length(p_team_b,1),0)<1 then raise exception 'Both teams need at least one player.'; end if;
  if p_tickets_per_player is null or p_tickets_per_player<1 or p_tickets_per_player>100 then raise exception 'Ticket deduction must be 1–100.'; end if;
  if (select count(distinct uid) from unnest(p_team_a||p_team_b) as u(uid)) <> cardinality(p_team_a)+cardinality(p_team_b) then raise exception 'A player appears more than once or on both teams.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('uid',s.uid,'name',s.name,'tickets',s.tickets)), '[]'::jsonb)
  into v_shortages from public.students s where s.uid=any(p_team_a||p_team_b) and coalesce(s.tickets,0)<p_tickets_per_player;
  if jsonb_array_length(v_shortages)>0 then return jsonb_build_object('ok',false,'insufficient',v_shortages); end if;
  if (select count(*) from public.students where uid=any(p_team_a||p_team_b)) <> cardinality(p_team_a)+cardinality(p_team_b) then raise exception 'One or more students could not be found.'; end if;
  update public.students set tickets=coalesce(tickets,0)-p_tickets_per_player where uid=any(p_team_a||p_team_b);
  insert into public.game_match_transactions(admin_id,team_a_uids,team_b_uids,tickets_per_player)
  values(v_admin,p_team_a,p_team_b,p_tickets_per_player);
  return jsonb_build_object('ok',true);
end $$;

create or replace function public.admin_award_game_points(
  p_token uuid, p_uids uuid[], p_points_each integer, p_match_type text default 'group',
  p_team_a uuid[] default '{}', p_team_b uuid[] default '{}', p_winning_team text default null
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_admin uuid; v_role text; v_count integer;
begin
  select a.id,a.role into v_admin,v_role from public.admin_sessions s join public.admins a on a.id=s.admin_id
  where s.token=p_token and s.expires_at>now();
  if v_admin is null or v_role<>'game_admin' then raise exception 'Valid game-admin session required.'; end if;
  if p_points_each is null or p_points_each<1 or p_points_each>100 then raise exception 'Points must be between 1 and 100.'; end if;
  if coalesce(cardinality(p_uids),0)<1 then raise exception 'No winning players selected.'; end if;
  update public.students set points=coalesce(points,0)+p_points_each where uid=any(p_uids);
  get diagnostics v_count=row_count;
  if v_count<>cardinality(p_uids) then raise exception 'One or more students could not be found; no award completed.'; end if;
  insert into public.game_match_transactions(admin_id,match_type,team_a_uids,team_b_uids,tickets_per_player,winning_team,points_each)
  values(v_admin,p_match_type,p_team_a,p_team_b,1,coalesce(p_winning_team,'individual'),p_points_each);
  return jsonb_build_object('ok',true,'players_awarded',v_count);
end $$;

revoke all on function public.admin_start_group_game(uuid,uuid[],uuid[],integer) from public;
revoke all on function public.admin_award_game_points(uuid,uuid[],integer,text,uuid[],uuid[],text) from public;
grant execute on function public.admin_start_group_game(uuid,uuid[],uuid[],integer) to anon,authenticated;
grant execute on function public.admin_award_game_points(uuid,uuid[],integer,text,uuid[],uuid[],text) to anon,authenticated;


create or replace function public.admin_start_individual_game(p_token uuid,p_uid uuid,p_tickets integer default 1)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_admin uuid; v_role text; v_student public.students%rowtype;
begin
 select a.id,a.role into v_admin,v_role from public.admin_sessions s join public.admins a on a.id=s.admin_id where s.token=p_token and s.expires_at>now();
 if v_admin is null or v_role<>'game_admin' then raise exception 'Valid game-admin session required.'; end if;
 if p_tickets is null or p_tickets<1 or p_tickets>100 then raise exception 'Ticket deduction must be 1–100.'; end if;
 update public.students set tickets=coalesce(tickets,0)-p_tickets where uid=p_uid and coalesce(tickets,0)>=p_tickets returning * into v_student;
 if not found then raise exception 'Student not found or has insufficient tickets.'; end if;
 return jsonb_build_object('uid',v_student.uid,'name',v_student.name,'tickets',v_student.tickets,'points',v_student.points);
end $$;
revoke all on function public.admin_start_individual_game(uuid,uuid,integer) from public;
grant execute on function public.admin_start_individual_game(uuid,uuid,integer) to anon,authenticated;
