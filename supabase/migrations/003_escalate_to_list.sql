-- 003 · "Need to escalate to" menjadi daftar nama (tag), bukan satu teks.
-- Nilai lama dipecah di koma/titik koma: "Randy, Bu Sari" → {Randy, Bu Sari}. Aman dijalankan ulang.

create or replace function pg_temp.split_names(s text) returns text[]
language sql immutable as $$
  select coalesce(array_agg(btrim(x)) filter (where btrim(x) <> ''), '{}')
  from unnest(regexp_split_to_array(coalesce(s, ''), '[,;]')) as x
$$;

do $$
begin
  if (select data_type from information_schema.columns
      where table_schema = 'public' and table_name = 'agendas' and column_name = 'escalate_to') = 'text' then
    alter table agendas alter column escalate_to type text[] using pg_temp.split_names(escalate_to);
  end if;
end $$;

update agendas set escalate_to = '{}' where escalate_to is null;
alter table agendas alter column escalate_to set default '{}';
alter table agendas alter column escalate_to set not null;

comment on column agendas.escalate_to is 'Need to escalate to: daftar nama Bapak/Ibu (tag), boleh kosong';
