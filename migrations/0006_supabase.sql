-- Reference tables hold nothing private, but only EKI's own roles should reach them.
alter table countries enable row level security;
alter table categories enable row level security;
alter table reserved_slugs enable row level security;
alter table schema_migrations enable row level security;
create policy readable on countries for select to eki_account, eki_tenant, eki_public, eki_admin using (true);
create policy readable on categories for select to eki_account, eki_tenant, eki_public, eki_admin using (true);

-- Supabase opens every table in "public" to its web API. EKI does not use that API, so close it.
do $$ declare r text; begin
  foreach r in array array['anon','authenticated','service_role'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on all tables in schema public from %I', r);
      execute format('revoke all on all sequences in schema public from %I', r);
      execute format('revoke all on all functions in schema public from %I', r);
      execute format('alter default privileges in schema public revoke all on tables from %I', r);
      execute format('alter default privileges in schema public revoke all on sequences from %I', r);
      execute format('alter default privileges in schema public revoke all on functions from %I', r);
    end if;
  end loop;
end $$;
