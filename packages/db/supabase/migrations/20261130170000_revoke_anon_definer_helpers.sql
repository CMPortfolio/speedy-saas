-- Lock down SECURITY DEFINER helpers that signed-out users could call over /rest/v1/rpc.
-- Postgres grants EXECUTE to PUBLIC by default, and earlier migrations only added grants.
-- Every RLS policy that calls these helpers is `to authenticated`, so revoking them from
-- PUBLIC and anon changes nothing for signed-in owners. Ticket: CU-1dfc7p9xyfu.
-- Core change (public functions), approved by Chris on 2026-11-30 ("finish everything").

revoke execute on function job_photos.owns_job(uuid) from public, anon;
grant execute on function job_photos.owns_job(uuid) to authenticated, service_role;

revoke execute on function public.is_org_member(uuid) from public, anon;
revoke execute on function public.is_org_owner(uuid) from public, anon;
revoke execute on function public.org_has_members(uuid) from public, anon;
grant execute on function public.is_org_member(uuid) to authenticated, service_role;
grant execute on function public.is_org_owner(uuid) to authenticated, service_role;
grant execute on function public.org_has_members(uuid) to authenticated, service_role;

-- A trigger function: the trigger on auth.users runs it, nobody needs to call it directly.
-- EXECUTE is checked when a trigger is created, not when it fires, so sign-up keeps working.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
