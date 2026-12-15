
-- Contact details: company, job, website, address, notes and tags. Safe to run again.
alter table public.contacts
  add column if not exists company text check (company is null or char_length(company) <= 200),
  add column if not exists job_title text check (job_title is null or char_length(job_title) <= 200),
  add column if not exists website text check (website is null or char_length(website) <= 300),
  add column if not exists street text check (street is null or char_length(street) <= 200),
  add column if not exists city text check (city is null or char_length(city) <= 100),
  add column if not exists region text check (region is null or char_length(region) <= 100),
  add column if not exists postal_code text check (postal_code is null or char_length(postal_code) <= 20),
  add column if not exists country text check (country is null or char_length(country) <= 100),
  add column if not exists notes text check (notes is null or char_length(notes) <= 5000),
  add column if not exists tags text[] not null default '{}';

create index if not exists contacts_tags_idx on public.contacts using gin (tags);

-- Category (one group per contact), used by the dashboard and the agent. Safe to run again.
alter table public.contacts
  add column if not exists category text check (category is null or char_length(category) <= 50);

create index if not exists contacts_owner_category_idx on public.contacts (owner_id, category);

-- Contact details: first name, lead score, source, short details, WhatsApp, Telegram, social media,
-- purchases and last-updated time. Safe to run again.
alter table public.contacts
  add column if not exists first_name text check (first_name is null or char_length(first_name) <= 100),
  add column if not exists lead_score integer check (lead_score is null or lead_score between 0 and 100),
  add column if not exists source text check (source is null or char_length(source) <= 100),
  add column if not exists summary text check (summary is null or char_length(summary) <= 300),
  add column if not exists whatsapp text check (whatsapp is null or char_length(whatsapp) <= 60),
  add column if not exists telegram text check (telegram is null or char_length(telegram) <= 60),
  add column if not exists social jsonb not null default '{}'::jsonb,
  add column if not exists purchases jsonb not null default '[]'::jsonb,
  add column if not exists updated_at timestamptz not null default now();
