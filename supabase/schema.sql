-- The CRM's tables. Run once in the Supabase SQL editor for this project. Safe to run again.

-- Contacts. Each row belongs to one owner (one person). owner_id is set by the server from the person's key.
create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 200),
  email text check (email is null or char_length(email) <= 254),
  phone text check (phone is null or char_length(phone) <= 40),
  created_at timestamptz not null default now()
);

-- For a table that already exists: add the owner column. Rows saved before this have no owner, so the
-- tools never show them. Give them an owner by hand if you want them back (update ... set owner_id = ...).
alter table public.contacts add column if not exists owner_id text check (owner_id is null or char_length(owner_id) between 1 and 200);

create index if not exists contacts_created_idx on public.contacts (created_at desc);
create index if not exists contacts_name_idx on public.contacts (lower(name));
create index if not exists contacts_owner_idx on public.contacts (owner_id, created_at desc);

-- Keys. Only a SHA-256 hash of each key is stored, never the key. Revoking sets revoked_at.
create table if not exists public.crm_api_keys (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null check (char_length(owner_id) between 1 and 200),
  label text check (label is null or char_length(label) <= 100),
  key_hash text not null unique,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

create index if not exists crm_api_keys_owner_idx on public.crm_api_keys (owner_id);

-- Only the server (service role) reads or writes these tables. No public access.
alter table public.contacts enable row level security;
alter table public.crm_api_keys enable row level security;
