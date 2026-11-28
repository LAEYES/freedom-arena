-- FA-PRODUCTION-HUB-DB-001
-- Portable PostgreSQL schema proposal v0.2.0
-- STATUS: REVIEW ONLY. NOT APPLIED TO ANY DATABASE.
-- Provider-neutral SQL. No vendor extensions, auth schema, identity functions,
-- row-level policies, or provider-specific functions are required.
begin;

create table if not exists public.fa_workspaces (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,62}$'),
  name text not null check (length(trim(name)) between 2 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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

create table if not exists public.fa_workspace_memberships (
  workspace_id uuid not null references public.fa_workspaces(id) on delete cascade,
  user_id uuid not null references public.fa_users(id) on delete cascade,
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
  owner_user_id uuid references public.fa_users(id) on delete set null,
  requester text not null default '',
  acceptance_criteria jsonb not null default '[]'::jsonb check (jsonb_typeof(acceptance_criteria) = 'array'),
  target_version text,
  blocked_reason text,
  created_by uuid not null references public.fa_users(id),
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
  created_by uuid not null,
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
  owner_user_id uuid,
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
  approver_user_id uuid references public.fa_users(id) on delete set null,
  decided_at timestamptz,
  linked_ids text[] not null default '{}',
  created_by uuid not null,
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
  created_by uuid not null,
  created_at timestamptz not null default now(),
  foreign key (workspace_id, task_id) references public.fa_tasks(workspace_id, id) on delete cascade,
  foreign key (workspace_id, asset_id) references public.fa_assets(workspace_id, id) on delete cascade,
  check (task_id is not null or asset_id is not null)
);

create table if not exists public.fa_audit_events (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.fa_workspaces(id) on delete cascade,
  actor_user_id uuid references public.fa_users(id) on delete set null,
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

-- Authorization is enforced by the versioned backend API.
-- PostgreSQL must not be reachable directly from browser clients.
-- Provision separate SQL roles for migrations and runtime in deployment automation.
-- Runtime role receives only the table/sequence privileges required by the API.
-- Audit-event INSERT/UPDATE/DELETE must be restricted to trusted backend code.

commit;
