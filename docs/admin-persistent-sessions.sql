-- Persistent admin sessions for the Christmas Carnival portal.
-- Admin tokens are stored in browser localStorage and remain valid for 30 days.
-- Each successful dashboard entry refreshes the idle expiry; explicit Sign Out revokes the token.

alter table public.admin_sessions
  alter column expires_at set default (now() + interval '30 days');

-- Keep currently active admin sessions alive through this migration.
update public.admin_sessions
set expires_at = now() + interval '30 days'
where expires_at > now();

create or replace function public.admin_refresh_session(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin public.admins%rowtype;
begin
  select a.* into v_admin
  from public.admin_sessions s
  join public.admins a on a.id = s.admin_id
  where s.token = p_token
    and s.expires_at > now();

  if not found then
    return jsonb_build_object('ok', false, 'message', 'Admin session expired. Please sign in again.');
  end if;

  update public.admin_sessions
  set expires_at = now() + interval '30 days'
  where token = p_token;

  return jsonb_build_object(
    'ok', true,
    'name', v_admin.name,
    'role', v_admin.role,
    'game_name', v_admin.game_name
  );
end;
$$;

revoke all on function public.admin_refresh_session(uuid) from public;
grant execute on function public.admin_refresh_session(uuid) to anon, authenticated;
