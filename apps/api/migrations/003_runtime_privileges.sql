-- FA-PRODUCTION-HUB runtime role v1
-- Execute as a database administrator after migrations 001 and 002.
-- The role is a NOLOGIN group role. Provision a separate login and grant membership.
begin;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'fa_runtime') then
    create role fa_runtime nologin;
  end if;
end $$;

grant usage on schema public to fa_runtime;
grant select on public.fa_users, public.fa_identities, public.fa_workspace_memberships to fa_runtime;
grant select, insert on public.fa_tasks to fa_runtime;

commit;
