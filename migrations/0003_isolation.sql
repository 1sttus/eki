do $$ declare t text; begin
  foreach t in array array['stores','store_profiles','store_domains','store_members','assets','products','audit_log','platform_admins'] loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
  end loop;
end $$;

grant select on countries, categories to eki_account, eki_tenant, eki_public, eki_admin;

-- eki_tenant: one shop, chosen by app.store_id after membership is checked.
do $$ declare t text; begin
  foreach t in array array['store_profiles','store_domains','store_members','assets','products'] loop
    execute format('create policy tenant on %I to eki_tenant using (store_id = current_store()) with check (store_id = current_store())', t);
  end loop;
end $$;
create policy tenant on stores to eki_tenant using (id = current_store()) with check (id = current_store());
create policy tenant_read on audit_log for select to eki_tenant using (store_id = current_store());
create policy tenant_write on audit_log for insert to eki_tenant
  with check (store_id = current_store() and actor_kind = 'store');

grant select on stores, store_profiles, store_domains, store_members, assets, products, audit_log to eki_tenant;
-- Suspension columns are missing on purpose: a shop cannot lift its own suspension.
grant insert (id, name, category, country, currency, template, setup_step, created_by) on stores to eki_tenant;
grant update (name, category, template, setup_step, updated_at, published_at) on stores to eki_tenant;
grant insert, update on store_profiles, products to eki_tenant;
grant insert, update, delete on store_domains to eki_tenant;
grant insert, delete on assets to eki_tenant;
grant insert, update, delete on store_members to eki_tenant;
grant insert on audit_log to eki_tenant;

-- eki_account: a signed-in person finding the shops they belong to.
create policy own_memberships on store_members for select to eki_account using (user_id = current_person());
create policy member_stores on stores for select to eki_account
  using (exists (select 1 from store_members m where m.store_id = stores.id));
create policy member_profiles on store_profiles for select to eki_account
  using (exists (select 1 from store_members m where m.store_id = store_profiles.store_id));
create policy member_domains on store_domains for select to eki_account
  using (exists (select 1 from store_members m where m.store_id = store_domains.store_id));
create policy own_admin on platform_admins for select to eki_account using (user_id = current_person());
grant select on store_members, stores, store_profiles, store_domains, platform_admins to eki_account;

-- eki_public: what any visitor may see.
create policy published on stores for select to eki_public using (published_at is not null and suspended_at is null);
create policy published on store_profiles for select to eki_public
  using (exists (select 1 from stores s where s.id = store_profiles.store_id));
create policy published on products for select to eki_public
  using (deleted_at is null and exists (select 1 from stores s where s.id = products.store_id));
create policy published on assets for select to eki_public
  using (exists (select 1 from stores s where s.id = assets.store_id));
create policy published on store_domains for select to eki_public
  using (exists (select 1 from stores s where s.id = store_domains.store_id));
grant select (id, name, category, country, currency, template, published_at, suspended_at) on stores to eki_public;
grant select on store_profiles, products, assets to eki_public;
grant select (store_id, slug, is_primary, expires_at) on store_domains to eki_public;

-- Answers "is this address free?" with yes or no, revealing nothing about who holds it.
create function slug_available(wanted text, asking_store uuid) returns boolean
  language sql stable security definer set search_path = public as $$
  select not exists (select 1 from reserved_slugs where slug = wanted)
     and not exists (select 1 from store_domains where slug = wanted and store_id <> asking_store
                     and (expires_at is null or expires_at > now()))
$$;
-- Frees an old address once its redirect period is over.
create function release_expired_slug(wanted text) returns void
  language sql security definer set search_path = public as $$
  delete from store_domains where slug = wanted and not is_primary and expires_at <= now()
$$;
-- The functions run as their owner, who also needs a policy on these tables.
do $$ begin
  execute format('create policy owner_slugs on store_domains to %I using (true) with check (true)', current_user);
end $$;
revoke execute on function slug_available(text, uuid), release_expired_slug(text) from public;
grant execute on function slug_available(text, uuid), release_expired_slug(text) to eki_tenant;

-- eki_admin: reads widely, changes little.
do $$ declare t text; begin
  foreach t in array array['stores','store_profiles','store_domains','store_members','products','audit_log'] loop
    execute format('create policy admin_read on %I for select to eki_admin using (true)', t);
    execute format('grant select on %I to eki_admin', t);
  end loop;
end $$;
create policy admin_suspend on stores for update to eki_admin using (true) with check (true);
grant update (suspended_at, suspended_reason) on stores to eki_admin;
create policy admin_write on audit_log for insert to eki_admin with check (actor_kind = 'admin');
grant insert on audit_log to eki_admin;

-- Used by scripts/grant-admin.mjs, which connects as the database owner.
do $$ begin
  execute format('create policy owner_admins on platform_admins to %I using (true) with check (true)', current_user);
  execute format('create policy owner_audit on audit_log for insert to %I with check (actor_kind = ''system'')', current_user);
end $$;
