-- Create an admin account (or reset its password). Run in Supabase → SQL Editor, after 004_auth_admin.sql.
--
-- 1. Paste this file into the SQL Editor and fill in v_email and v_password below.
--    Do NOT save the real password into this file or commit it.
-- 2. Run. Running again with the same email updates the password and name instead of creating a duplicate,
--    so it also serves to reset a password or to add more admins (change v_email / v_name).
--
-- The auth schema belongs to Supabase and can change between versions. This script writes the columns
-- Supabase Auth needs for an email + password login (tested against the schema as of 2026):
--   * auth.users: confirmed email, bcrypt password via crypt(), and the token columns set to ''
--     (Auth fails with "converting NULL to string is unsupported" when they are NULL);
--   * auth.identities: the 'email' identity (provider_id = user id; the email column there is generated).
-- If an insert fails because a column was renamed, create the user under Authentication → Users →
-- "Add user" (tick "Auto Confirm User") instead, then run this script again: it only adds the profile
-- and sets the password for an email that already exists.

do $$
declare
  v_email    text := 'ISI_EMAIL@contoh.com';
  v_password text := 'ISI_PASSWORD';
  v_name     text := 'MRA Digital';
  v_id       uuid;
begin
  if v_email = 'ISI_EMAIL@contoh.com' or v_password = 'ISI_PASSWORD' then
    raise exception 'Isi v_email dan v_password dulu (jangan simpan password ke file).';
  end if;
  if length(v_password) < 8 then
    raise exception 'Password minimal 8 karakter.';
  end if;
  v_email := lower(trim(v_email));

  select id into v_id from auth.users where email = v_email;

  if v_id is null then
    v_id := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
      extensions.crypt(v_password, extensions.gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}'::jsonb, jsonb_build_object('name', v_name), now(), now(),
      '', '', '', ''
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), v_id, v_id::text,
      jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
      'email', now(), now(), now()
    );
  else
    update auth.users
    set encrypted_password = extensions.crypt(v_password, extensions.gen_salt('bf')),
        email_confirmed_at = coalesce(email_confirmed_at, now()),
        updated_at = now()
    where id = v_id;
  end if;

  insert into public.profiles (id, name, role)
  values (v_id, v_name, 'admin')
  on conflict (id) do update set name = excluded.name, role = 'admin';

  raise notice 'Admin % siap (id %).', v_email, v_id;
end $$;

-- Check (run separately):
--   select u.email, u.email_confirmed_at, p.name, p.role
--   from auth.users u join public.profiles p on p.id = u.id;
