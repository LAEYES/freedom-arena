-- FA-PRODUCTION-HUB identity registry v1
-- OIDC issuer/subject pairs map to provider-neutral internal user UUIDs.
-- Provision and link identities only through trusted administrative tooling.
begin;

create table if not exists public.fa_users (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'ACTIVE' check (status in ('ACTIVE','SUSPENDED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.fa_identities (
  id uuid primary key default gen_random_uuid(),
  issuer text not null check (length(trim(issuer)) between 1 and 500),
  subject text not null check (length(trim(subject)) between 1 and 500),
  user_id uuid not null references public.fa_users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (issuer, subject),
  unique (issuer, user_id)
);

create index if not exists fa_identities_user_idx on public.fa_identities(user_id);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'fa_memberships_user_fk') then
    alter table public.fa_workspace_memberships
      add constraint fa_memberships_user_fk
      foreign key (user_id) references public.fa_users(id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'fa_tasks_created_by_fk') then
    alter table public.fa_tasks add constraint fa_tasks_created_by_fk
      foreign key (created_by) references public.fa_users(id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'fa_tasks_owner_fk') then
    alter table public.fa_tasks add constraint fa_tasks_owner_fk
      foreign key (owner_user_id) references public.fa_users(id) on delete set null;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'fa_assets_created_by_fk') then
    alter table public.fa_assets add constraint fa_assets_created_by_fk
      foreign key (created_by) references public.fa_users(id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'fa_evidence_created_by_fk') then
    alter table public.fa_evidence add constraint fa_evidence_created_by_fk
      foreign key (created_by) references public.fa_users(id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'fa_decisions_created_by_fk') then
    alter table public.fa_decisions add constraint fa_decisions_created_by_fk
      foreign key (created_by) references public.fa_users(id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'fa_decisions_approver_fk') then
    alter table public.fa_decisions add constraint fa_decisions_approver_fk
      foreign key (approver_user_id) references public.fa_users(id) on delete set null;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'fa_risks_owner_fk') then
    alter table public.fa_risks add constraint fa_risks_owner_fk
      foreign key (owner_user_id) references public.fa_users(id) on delete set null;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'fa_audit_actor_fk') then
    alter table public.fa_audit_events add constraint fa_audit_actor_fk
      foreign key (actor_user_id) references public.fa_users(id) on delete set null;
  end if;
end $$;

commit;
