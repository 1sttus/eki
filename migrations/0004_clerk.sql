-- Clerk now holds passwords, confirmed emails and sessions. EKI keeps one row per person,
-- so shops, teams and the activity log still point at an id of its own.
drop table auth."session", auth."account", auth."verification", auth."twoFactor", auth."rateLimit";
alter table auth."user"
  drop column "emailVerified", drop column "image", drop column "twoFactorEnabled",
  -- Clerk keeps emails unique. Here an address may repeat, for example after an account is deleted and made again.
  drop constraint "user_email_key",
  -- Empty only on rows made before Clerk. Nobody can sign in to those.
  add column clerk_id text unique;
create index on auth."user" (email);

-- Two-step sign-in for administrators. Secrets are encrypted by the app, backup codes are hashed.
create table auth.two_step (
  user_id uuid primary key references auth."user"("id") on delete cascade,
  secret bytea not null,
  backup_codes text[] not null,
  confirmed_at timestamptz,
  last_step bigint not null default 0,
  failures integer not null default 0,
  locked_until timestamptz
);
-- A Clerk session that has given its code.
create table auth.two_step_pass (
  session_id text primary key,
  user_id uuid not null references auth."user"("id") on delete cascade,
  expires_at timestamptz not null
);
create index on auth.two_step_pass (user_id);
grant select, insert, update, delete on auth.two_step, auth.two_step_pass to eki_auth;

-- Clerk's own addresses under the base domain. A shop there would collide with sign-in or its emails.
insert into reserved_slugs values ('clerk'), ('clkmail'), ('clk'), ('clk2'), ('sso'), ('session') on conflict do nothing;
