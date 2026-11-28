-- FA-PRODUCTION-HUB-DB-001
-- PostgreSQL/Supabase schema proposal v0.1.0
-- STATUS: REVIEW ONLY. NOT APPLIED TO ANY DATABASE.
-- Apply only after selecting/activating the intended Freedom Arena Supabase project,
-- reviewing this SQL, and generating a proper CLI migration in the local project.
begin;

create table if not exists public.fa_workspaces (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,62}$'),
  name text not null check (length(trim(name)) between 2 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.fa_workspace_memberships (
  workspace_id uuid not null references public.fa_workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','producer','office_lead','contributor','viewer')),
  office_code text,
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id),
  check ((role = 'office_lead' and office_code is not null) or role <> 'office_lead')
);

create table if not exists public.fa_tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.fa_workspaces(id) on delete cascade,
  task_key text not null,
  title text not null check (length(trim(title)) between 3 and 240),
  description text not null default '',
  office_code text not null check (office_code ~ '^[A-Z]{2,4}$'),
  priority text not null default 'P2' check (priority in ('P0','P1','P2','P3')),
  status text not null default 'PROPOSED' check (status in ('PROPOSED','TRIAGE','BRIEF','READY','IN_PROGRESS','REVIEW','INTEGRATED','VERIFIED','ACCEPTED','BLOCKED','DEPRECATED')),
  owner_user_id uuid references auth.users(id) on delete set null,
  requester text not null default '',
  acceptance_criteria jsonb not null default '[]'::jsonb check (jsonb_typeof(acceptance_criteria) = 'array'),
  target_version text,
  blocked_reason text,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, task_key),
  unique (workspace_id, id)
);

create table if not exists public.fa_task_dependencies (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.fa_workspaces(id) on delete cascade,
  task_id uuid not null,
  depends_on_task_id uuid not null,
  dependency_type text not null default 'REQUIRES' check (dependency_type in ('BLOCKS','REQUIRES','INTERFACE_WITH','INFORMS')),
  required boolean not null default true,
  rationale text not null default '',
  created_at timestamptz not null default now(),
  foreign key (workspace_id, task_id) references public.fa_tasks(workspace_id, id) on delete cascade,
  foreign key (workspace_id, depends_on_task_id) references public.fa_tasks(workspace_id, id) on delete cascade,
  check (task_id <> depends_on_task_id),
  unique (task_id, depends_on_task_id, dependency_type)
);

create table if not exists public.fa_assets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.fa_workspaces(id) on delete cascade,
  asset_key text not null,
  name text not null,
  asset_type text not null check (asset_type in ('ENV','CHR','PRP','MAT','TEX','VFX','ANIM','UI','SFX','OTHER')),
  office_code text not null check (office_code ~ '^[A-Z]{2,4}$'),
  version text not null default '0.1.0',
  status text not null default 'PROPOSED' check (status in ('PROPOSED','READY','IN_PROGRESS','REVIEW','INTEGRATED','VERIFIED','ACCEPTED','BLOCKED','DEPRECATED')),
  source_uri text,
  license_id text,
  format text,
  technical_metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(technical_metadata) = 'object'),
  performance_budget jsonb not null default '{}'::jsonb check (jsonb_typeof(performance_budget) = 'object'),
  repository_path text,
  commit_sha text,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, asset_key),
  unique (workspace_id, id)
);

create table if not exists public.fa_risks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.fa_workspaces(id) on delete cascade,
  risk_key text not null,
  title text not null,
  category text not null default 'TECHNICAL',
  probability smallint not null check (probability between 1 and 5),
  impact smallint not null check (impact between 1 and 5),
  mitigation text not null default '',
  owner_user_id uuid references auth.users(id) on delete set null,
  status text not null default 'OPEN' check (status in ('OPEN','MITIGATING','ACCEPTED','CLOSED')),
  review_at timestamptz,
  linked_task_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, risk_key)
);

create table if not exists public.fa_decisions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.fa_workspaces(id) on delete cascade,
  decision_key text not null,
  subject text not null,
  options jsonb not null default '[]'::jsonb check (jsonb_typeof(options) = 'array'),
  selected_option text,
  rationale text not null default '',
  consequences text not null default '',
  status text not null default 'PENDING' check (status in ('PENDING','APPROVED','REJECTED','SUPERSEDED')),
  approver_user_id uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  linked_ids text[] not null default '{}',
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, decision_key),
  check ((status <> 'APPROVED') or (approver_user_id is not null and decided_at is not null and selected_option is not null))
);

create table if not exists public.fa_evidence (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.fa_workspaces(id) on delete cascade,
  task_id uuid,
  asset_id uuid,
  evidence_type text not null check (evidence_type in ('COMMIT','CI_LOG','TEST_REPORT','SCREENSHOT','VIDEO','BUILD','REVIEW','LICENSE','OTHER')),
  uri text not null,
  result text,
  environment text,
  version text,
  reproducibility_notes text not null default '',
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (workspace_id, task_id) references public.fa_tasks(workspace_id, id) on delete cascade,
  foreign key (workspace_id, asset_id) references public.fa_assets(workspace_id, id) on delete cascade,
  check (task_id is not null or asset_id is not null)
);

create table if not exists public.fa_audit_events (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.fa_workspaces(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  entity_type text not null,
  entity_id uuid,
  action text not null,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);

create index if not exists fa_tasks_workspace_status_idx on public.fa_tasks(workspace_id, status);
create index if not exists fa_tasks_workspace_priority_idx on public.fa_tasks(workspace_id, priority);
create index if not exists fa_tasks_workspace_office_idx on public.fa_tasks(workspace_id, office_code);
create index if not exists fa_dependencies_workspace_task_idx on public.fa_task_dependencies(workspace_id, task_id);
create index if not exists fa_assets_workspace_status_idx on public.fa_assets(workspace_id, status);
create index if not exists fa_risks_workspace_status_idx on public.fa_risks(workspace_id, status);
create index if not exists fa_decisions_workspace_status_idx on public.fa_decisions(workspace_id, status);
create index if not exists fa_evidence_workspace_task_idx on public.fa_evidence(workspace_id, task_id);
create index if not exists fa_audit_workspace_created_idx on public.fa_audit_events(workspace_id, created_at desc);

alter table public.fa_workspaces enable row level security;
alter table public.fa_workspace_memberships enable row level security;
alter table public.fa_tasks enable row level security;
alter table public.fa_task_dependencies enable row level security;
alter table public.fa_assets enable row level security;
alter table public.fa_risks enable row level security;
alter table public.fa_decisions enable row level security;
alter table public.fa_evidence enable row level security;
alter table public.fa_audit_events enable row level security;

-- Membership rows are provisioned by trusted server-side administration.
-- Users can only read their own membership rows; policies below use that same
-- constrained visibility to authorize workspace-scoped reads and writes.
create policy fa_memberships_select_self on public.fa_workspace_memberships
for select to authenticated using (user_id = (select auth.uid()));

create policy fa_workspaces_select_member on public.fa_workspaces
for select to authenticated using (
  exists (select 1 from public.fa_workspace_memberships m
    where m.workspace_id = fa_workspaces.id and m.user_id = (select auth.uid()))
);

create policy fa_tasks_select_member on public.fa_tasks
for select to authenticated using (
  exists (select 1 from public.fa_workspace_memberships m
    where m.workspace_id = fa_tasks.workspace_id and m.user_id = (select auth.uid()))
);
create policy fa_tasks_insert_authorized on public.fa_tasks
for insert to authenticated with check (
  created_by = (select auth.uid()) and exists (
    select 1 from public.fa_workspace_memberships m
    where m.workspace_id = fa_tasks.workspace_id and m.user_id = (select auth.uid())
      and (m.role in ('owner','producer') or (m.role = 'office_lead' and m.office_code = office_code))
  )
);
create policy fa_tasks_update_authorized on public.fa_tasks
for update to authenticated using (
  exists (select 1 from public.fa_workspace_memberships m
    where m.workspace_id = fa_tasks.workspace_id and m.user_id = (select auth.uid())
      and (m.role in ('owner','producer') or (m.role = 'office_lead' and m.office_code = office_code)))
) with check (
  exists (select 1 from public.fa_workspace_memberships m
    where m.workspace_id = fa_tasks.workspace_id and m.user_id = (select auth.uid())
      and (m.role in ('owner','producer') or (m.role = 'office_lead' and m.office_code = office_code)))
);
create policy fa_tasks_delete_producer on public.fa_tasks
for delete to authenticated using (
  exists (select 1 from public.fa_workspace_memberships m
    where m.workspace_id = fa_tasks.workspace_id and m.user_id = (select auth.uid())
      and m.role in ('owner','producer'))
);

create policy fa_dependencies_select_member on public.fa_task_dependencies
for select to authenticated using (exists (
  select 1 from public.fa_workspace_memberships m where m.workspace_id = fa_task_dependencies.workspace_id and m.user_id = (select auth.uid())
));
create policy fa_dependencies_insert_lead on public.fa_task_dependencies
for insert to authenticated with check (exists (
  select 1 from public.fa_workspace_memberships m where m.workspace_id = fa_task_dependencies.workspace_id and m.user_id = (select auth.uid())
    and m.role in ('owner','producer','office_lead')
));
create policy fa_dependencies_delete_lead on public.fa_task_dependencies
for delete to authenticated using (exists (
  select 1 from public.fa_workspace_memberships m where m.workspace_id = fa_task_dependencies.workspace_id and m.user_id = (select auth.uid())
    and m.role in ('owner','producer','office_lead')
));

create policy fa_assets_select_member on public.fa_assets
for select to authenticated using (exists (
  select 1 from public.fa_workspace_memberships m where m.workspace_id = fa_assets.workspace_id and m.user_id = (select auth.uid())
));
create policy fa_assets_insert_lead on public.fa_assets
for insert to authenticated with check (created_by = (select auth.uid()) and exists (
  select 1 from public.fa_workspace_memberships m where m.workspace_id = fa_assets.workspace_id and m.user_id = (select auth.uid())
    and (m.role in ('owner','producer') or (m.role = 'office_lead' and m.office_code = office_code))
));
create policy fa_assets_update_lead on public.fa_assets
for update to authenticated using (exists (
  select 1 from public.fa_workspace_memberships m where m.workspace_id = fa_assets.workspace_id and m.user_id = (select auth.uid())
    and (m.role in ('owner','producer') or (m.role = 'office_lead' and m.office_code = office_code))
)) with check (exists (
  select 1 from public.fa_workspace_memberships m where m.workspace_id = fa_assets.workspace_id and m.user_id = (select auth.uid())
    and (m.role in ('owner','producer') or (m.role = 'office_lead' and m.office_code = office_code))
));

create policy fa_risks_select_member on public.fa_risks
for select to authenticated using (exists (
  select 1 from public.fa_workspace_memberships m where m.workspace_id = fa_risks.workspace_id and m.user_id = (select auth.uid())
));
create policy fa_risks_write_producer on public.fa_risks
for all to authenticated using (exists (
  select 1 from public.fa_workspace_memberships m where m.workspace_id = fa_risks.workspace_id and m.user_id = (select auth.uid()) and m.role in ('owner','producer')
)) with check (exists (
  select 1 from public.fa_workspace_memberships m where m.workspace_id = fa_risks.workspace_id and m.user_id = (select auth.uid()) and m.role in ('owner','producer')
));

create policy fa_decisions_select_member on public.fa_decisions
for select to authenticated using (exists (
  select 1 from public.fa_workspace_memberships m where m.workspace_id = fa_decisions.workspace_id and m.user_id = (select auth.uid())
));
create policy fa_decisions_write_producer on public.fa_decisions
for all to authenticated using (exists (
  select 1 from public.fa_workspace_memberships m where m.workspace_id = fa_decisions.workspace_id and m.user_id = (select auth.uid()) and m.role in ('owner','producer')
)) with check (exists (
  select 1 from public.fa_workspace_memberships m where m.workspace_id = fa_decisions.workspace_id and m.user_id = (select auth.uid()) and m.role in ('owner','producer')
));

create policy fa_evidence_select_member on public.fa_evidence
for select to authenticated using (exists (
  select 1 from public.fa_workspace_memberships m where m.workspace_id = fa_evidence.workspace_id and m.user_id = (select auth.uid())
));
create policy fa_evidence_insert_contributor on public.fa_evidence
for insert to authenticated with check (created_by = (select auth.uid()) and exists (
  select 1 from public.fa_workspace_memberships m where m.workspace_id = fa_evidence.workspace_id and m.user_id = (select auth.uid())
    and m.role in ('owner','producer','office_lead','contributor')
));

create policy fa_audit_select_member on public.fa_audit_events
for select to authenticated using (exists (
  select 1 from public.fa_workspace_memberships m where m.workspace_id = fa_audit_events.workspace_id and m.user_id = (select auth.uid())
));
create policy fa_audit_insert_member on public.fa_audit_events
for insert to authenticated with check (
  actor_user_id = (select auth.uid()) and exists (
    select 1 from public.fa_workspace_memberships m where m.workspace_id = fa_audit_events.workspace_id and m.user_id = (select auth.uid())
  )
);

-- Explicit grants: tables are intentionally not exposed to anon.
grant select on public.fa_workspaces, public.fa_workspace_memberships to authenticated;
grant select, insert, update, delete on public.fa_tasks, public.fa_task_dependencies, public.fa_assets, public.fa_risks, public.fa_decisions to authenticated;
grant select, insert on public.fa_evidence, public.fa_audit_events to authenticated;
grant usage, select on sequence public.fa_audit_events_id_seq to authenticated;

commit;
