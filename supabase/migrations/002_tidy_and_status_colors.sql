-- 002 · Perapian schema + warna status yang bisa diatur tim.
-- Aman dijalankan di database yang sudah berisi data, dan aman dijalankan ulang.

-- ============ 1. updated_at otomatis ============

create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['business_units', 'projects', 'agendas', 'tasks'] loop
    execute format('alter table %I add column if not exists updated_at timestamptz not null default now()', t);
    execute format('drop trigger if exists %I on %I', t || '_updated_at', t);
    execute format(
      'create trigger %I before update on %I for each row execute function set_updated_at()',
      t || '_updated_at', t);
  end loop;
end $$;

-- ============ 2. Nama/judul tidak boleh kosong; unit unik tanpa beda huruf besar-kecil ============

alter table business_units drop constraint if exists business_units_name_not_blank;
alter table business_units add constraint business_units_name_not_blank check (btrim(name) <> '');
alter table projects drop constraint if exists projects_name_not_blank;
alter table projects add constraint projects_name_not_blank check (btrim(name) <> '');
alter table agendas drop constraint if exists agendas_title_not_blank;
alter table agendas add constraint agendas_title_not_blank check (btrim(title) <> '');
alter table tasks drop constraint if exists tasks_title_not_blank;
alter table tasks add constraint tasks_title_not_blank check (btrim(title) <> '');

-- "F&B" dan "f&b" dianggap sama. Menggantikan constraint unique bawaan (case-sensitive).
create unique index if not exists business_units_name_ci_key on business_units (lower(btrim(name)));
alter table business_units drop constraint if exists business_units_name_key;

-- ============ 3. Format warna #rrggbb ============

alter table projects drop constraint if exists projects_color_hex;
alter table projects add constraint projects_color_hex check (color ~ '^#[0-9a-fA-F]{6}$');

-- ============ 4. Index ============

-- Filter "Membantu unit": cari project dari unit (PK hanya mengindeks project_id lebih dulu).
create index if not exists project_business_units_unit_idx on project_business_units (business_unit_id);
-- Urutan task dalam agenda.
create index if not exists tasks_agenda_position_idx on tasks (agenda_id, position);
drop index if exists tasks_agenda_idx; -- tercakup oleh index di atas

-- ============ 5. Warna & label status agenda (berlaku untuk seluruh tim) ============

create table if not exists status_styles (
  -- default = belum selesai, pending = ada task pending, done = semua task selesai
  status text primary key check (status in ('default', 'pending', 'done')),
  label text not null check (btrim(label) <> ''),
  color text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  updated_at timestamptz not null default now()
);

drop trigger if exists status_styles_updated_at on status_styles;
create trigger status_styles_updated_at before update on status_styles
  for each row execute function set_updated_at();

insert into status_styles (status, label, color) values
  ('default', 'Belum selesai', '#ffffff'),
  ('pending', 'Ada pending', '#fdba74'),
  ('done', 'Semua selesai', '#86efac')
on conflict (status) do nothing;

alter table status_styles enable row level security;
drop policy if exists "anon all" on status_styles;
create policy "anon all" on status_styles for all using (true) with check (true);
grant select, insert, update, delete on status_styles to anon, authenticated;

-- ============ Keterangan ============

comment on table business_units is 'Unit bisnis MRA Group (F&B, Retail, Media, ...)';
comment on table projects is 'Project tim';
comment on table project_business_units is 'Unit bisnis yang dibantu oleh project (many-to-many)';
comment on table agendas is 'Milestone/agenda project dengan rentang tanggal (end_date inklusif)';
comment on column agendas.escalate_to is 'Need to escalate to: nama Bapak/Ibu, teks bebas';
comment on table tasks is 'Checklist agenda; status open/done/pending';
comment on table status_styles is 'Warna dan label block agenda per status, diatur di halaman Pengaturan';
