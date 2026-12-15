-- Contoh data dari sketsa awal. Opsional; jalankan setelah semua file di migrations/.

insert into business_units (name) values ('F&B'), ('Retail'), ('Media')
on conflict do nothing;

with p as (
  insert into projects (name, description, color) values
    ('Data Warehouse', 'Go Live bertahap: Media + Retail, lalu HD + Jamba', '#2563eb'),
    ('Netsuite → FXB (ESB)', 'Integrasi Netsuite ke FXB via ESB', '#7c3aed'),
    ('M-Society (FXB App)', 'FXB App → HD + Jamba, PIM', '#db2777')
  returning id, name
),
pu as (
  insert into project_business_units (project_id, business_unit_id)
  select p.id, bu.id
  from p join (values
    ('Data Warehouse', 'Media'),
    ('Data Warehouse', 'Retail'),
    ('Data Warehouse', 'F&B'),
    ('Netsuite → FXB (ESB)', 'F&B'),
    ('M-Society (FXB App)', 'F&B')
  ) as v(project, unit) on v.project = p.name
  join business_units bu on bu.name = v.unit
),
a as (
  insert into agendas (project_id, title, notes, start_date, end_date, escalate_to)
  select p.id, v.title, v.notes, v.start_date::date, v.end_date::date,
    coalesce(string_to_array(v.escalate_to, ','), '{}')
  from p join (values
    ('Data Warehouse', 'UAT', null, '2027-01-04', '2027-01-15', null),
    ('Data Warehouse', 'Go Live 1', 'Media + Retail', '2027-02-01', '2027-02-26', null),
    ('Data Warehouse', 'Go Live 2', 'HD + Jamba', '2027-03-01', '2027-03-31', null),
    ('Netsuite → FXB (ESB)', 'Audit Journal Entry', null, '2027-01-11', '2027-01-22', null),
    ('Netsuite → FXB (ESB)', 'Debug + Script Revisi', null, '2027-03-01', '2027-03-26', null),
    ('M-Society (FXB App)', 'UAT Final', 'With # Stores → PIM', '2027-01-13', '2027-01-29', 'Bapak/Ibu ...'),
    ('M-Society (FXB App)', 'Data Integration', 'PostgreSQL / MySQL', '2027-02-01', '2027-02-26', null)
  ) as v(project, title, notes, start_date, end_date, escalate_to) on v.project = p.name
  returning id, title
)
insert into tasks (agenda_id, title, status, position)
select a.id, t.title, t.status, t.position
from a join (values
  ('UAT', 'Siapkan skenario UAT', 'done', 0),
  ('UAT', 'Eksekusi UAT bersama user', 'done', 1),
  ('UAT', 'Sign-off UAT', 'done', 2),
  ('Audit Journal Entry', 'Review journal entry', 'done', 0),
  ('Audit Journal Entry', 'Rekonsiliasi', 'done', 1),
  ('UAT Final', 'Data store lengkap', 'done', 0),
  ('UAT Final', 'Mapping PIM', 'pending', 1),
  ('UAT Final', 'Sign-off', 'open', 2)
) as t(agenda, title, status, position) on t.agenda = a.title;
