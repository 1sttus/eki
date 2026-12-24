-- Database roles. The app logs in as eki_app, which can do nothing by itself.
-- Each request switches to exactly one of the narrow roles below.
--   eki_auth     sign-in tables only
--   eki_account  a signed-in person looking up their own shops
--   eki_tenant   one shop's data, limited by row-level security
--   eki_public   published shops, public columns only
--   eki_admin    platform administration
do $$
declare r text;
begin
  foreach r in array array['eki_auth','eki_account','eki_tenant','eki_public','eki_admin'] loop
    if not exists (select 1 from pg_roles where rolname = r) then
      execute format('create role %I nologin nobypassrls', r);
    end if;
    execute format('grant %I to eki_app with inherit false, set true', r);
  end loop;
end $$;

revoke create on schema public from public;

-- Not called "auth", because Supabase keeps a schema of its own under that name.
create schema accounts;
grant usage on schema accounts to eki_auth, eki_admin;

-- Clerk holds passwords, confirmed emails and sessions. EKI keeps one row per person,
-- so shops, teams and the activity log point at an id of its own.
create table accounts."user" (
  "id" uuid primary key default gen_random_uuid(),
  clerk_id text unique,
  "name" text not null,
  -- Clerk keeps emails unique. Here an address may repeat, for example after an account is deleted and made again.
  "email" text not null,
  "phone" text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create index on accounts."user" (email);
grant select, insert, update, delete on accounts."user" to eki_auth;
-- Administrators see who a person is, never their two-step records.
grant select ("id", "name", "email", "phone", "createdAt") on accounts."user" to eki_admin;
