-- FA-PRODUCTION-HUB identity mapping v1
-- Maps provider-specific OIDC issuer/subject pairs to internal UUIDs.
-- Provision rows only through trusted administrative tooling.
begin;
create table if not exists public.fa_identities (
  id uuid primary key default gen_random_uuid(),
  issuer text not null check (length(trim(issuer)) between 1 and 500),
  subject text not null check (length(trim(subject)) between 1 and 500),
  user_id uuid not null,
  created_at timestamptz not null default now(),
  unique (issuer, subject),
  unique (issuer, user_id)
);
create index if not exists fa_identities_user_idx on public.fa_identities(user_id);
commit;
