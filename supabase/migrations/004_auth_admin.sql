-- 004: login with Supabase Auth, one role: admin.
--
-- * Every account is created directly in the database (supabase/seed_admin.sql); the app has no sign-up.
-- * Access needs BOTH a signed-in user (role "authenticated") AND a row in public.profiles with role
--   'admin'. An auth user without a profile row sees nothing, so a stray sign-up gets no data.
-- * The anon role (publishable key without a session) loses all access to the data tables.
--
-- Run this together with deploying the app version that has the login page: once it has run, older
-- app versions (which use the anon role) can no longer read or write data.
-- Safe to run more than once.

-- ============ Profiles ============

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text,
  role text not null default 'admin' check (role in ('admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- security definer: reads profiles without going through profiles' own RLS (no recursion).
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- A user may read only their own profile (the app shows the name). No writes from the client.
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

-- ============ Data tables: admins only ============

do $$
declare
  t text;
begin
  foreach t in array array['business_units', 'projects', 'project_business_units', 'agendas', 'tasks', 'status_styles'] loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I enable row level security', t);
      execute format('drop policy if exists "anon all" on public.%I', t);
      execute format('drop policy if exists "admin all" on public.%I', t);
      execute format(
        'create policy "admin all" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())',
        t
      );
    end if;
  end loop;
end $$;

-- ============ Grants ============
-- Without GRANT Supabase answers "permission denied" (42501) even when a policy allows the row.

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;

-- profiles is read-only from the app; accounts are managed in the database.
revoke insert, update, delete on public.profiles from authenticated;
grant select on public.profiles to authenticated;
