-- 001 · Struktur awal (baseline).
-- Database yang sudah berjalan sudah memiliki isi file ini; jalankan hanya untuk database baru.

-- ============ Tabel ============

create table if not exists business_units (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  color text not null default '#3b82f6',
  created_at timestamptz not null default now()
);

-- Unit bisnis yang DIBANTU oleh project (many-to-many), bukan pemilik project.
create table if not exists project_business_units (
  project_id uuid not null references projects(id) on delete cascade,
  business_unit_id uuid not null references business_units(id) on delete cascade,
  primary key (project_id, business_unit_id)
);

create table if not exists agendas (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  title text not null,
  notes text,
  start_date date not null,
  end_date date not null, -- inklusif
  escalate_to text,       -- "Need to escalate to": nama Bapak/Ibu, teks bebas
  created_at timestamptz not null default now(),
  constraint agendas_date_range check (end_date >= start_date)
);
create index if not exists agendas_dates_idx on agendas (start_date, end_date);
create index if not exists agendas_project_idx on agendas (project_id);

create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  agenda_id uuid not null references agendas(id) on delete cascade,
  title text not null,
  -- open = kotak kosong, done = centang, pending = strip (-)
  status text not null default 'open' check (status in ('open', 'done', 'pending')),
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists tasks_agenda_idx on tasks (agenda_id);

-- ============ Akses ============
-- Login belum ada: role anon (publishable key) boleh baca/tulis semua tabel.
-- Ganti policy ini saat autentikasi ditambahkan.

alter table business_units enable row level security;
alter table projects enable row level security;
alter table project_business_units enable row level security;
alter table agendas enable row level security;
alter table tasks enable row level security;

drop policy if exists "anon all" on business_units;
drop policy if exists "anon all" on projects;
drop policy if exists "anon all" on project_business_units;
drop policy if exists "anon all" on agendas;
drop policy if exists "anon all" on tasks;
create policy "anon all" on business_units for all using (true) with check (true);
create policy "anon all" on projects for all using (true) with check (true);
create policy "anon all" on project_business_units for all using (true) with check (true);
create policy "anon all" on agendas for all using (true) with check (true);
create policy "anon all" on tasks for all using (true) with check (true);

-- Tanpa GRANT, Supabase menjawab "permission denied for table ..." (42501) walaupun policy ada.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
alter default privileges in schema public
  grant select, insert, update, delete on tables to anon, authenticated;
