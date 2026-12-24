-- Two-step sign-in for administrators. Secrets are encrypted by the app, backup codes are hashed.
create table accounts.two_step (
  user_id uuid primary key references accounts."user"("id") on delete cascade,
  secret bytea not null,
  backup_codes text[] not null,
  confirmed_at timestamptz,
  last_step bigint not null default 0,
  failures integer not null default 0,
  locked_until timestamptz
);
-- A Clerk session that has given its code.
create table accounts.two_step_pass (
  session_id text primary key,
  user_id uuid not null references accounts."user"("id") on delete cascade,
  expires_at timestamptz not null
);
create index on accounts.two_step_pass (user_id);
grant select, insert, update, delete on accounts.two_step, accounts.two_step_pass to eki_auth;

-- Clerk's own addresses under the base domain. A shop there would collide with sign-in or its emails.
insert into reserved_slugs values ('clerk'), ('clkmail'), ('clk'), ('clk2'), ('sso'), ('session') on conflict do nothing;
