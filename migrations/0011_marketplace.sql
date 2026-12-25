-- Buyers with accounts, sales made in person, riders, demo shops, search across shops, and limits for the assistant.

-- Practice shops made by EKI. Only the database owner can set this, so a shop can neither gain nor lose it.
alter table stores add column demo boolean not null default false;
grant select (demo) on stores to eki_public, eki_checkout;

alter table store_settings
  -- Customers may send their own rider to fetch an order, instead of paying the shop to deliver.
  add column customer_rider boolean not null default false;
grant update (customer_rider) on store_settings to eki_tenant;
grant select (customer_rider) on store_settings to eki_public;

alter table orders
  add column buyer_id uuid references accounts."user"("id"),
  add column source text not null default 'online' check (source in ('online','counter')),
  -- Who books the rider. Empty when nobody does, because the customer comes in person.
  add column rider_by text check (rider_by in ('shop','customer')),
  add column rider_name text not null default '' check (length(rider_name) <= 80),
  add column rider_phone text not null default '' check (length(rider_phone) <= 20),
  drop constraint orders_method_check,
  add constraint orders_method_check check (method in ('paystack','transfer','delivery','cash','card')),
  add constraint orders_counter_check check (source = 'online' or (buyer_id is null and pickup and method in ('transfer','cash','card')));
update orders set rider_by = 'shop' where not pickup;
create index on orders (buyer_id, placed_at desc) where buyer_id is not null;
alter table payments drop constraint payments_provider_check, add constraint payments_provider_check check (provider in ('paystack','transfer','cash','card'));

-- An online order always belongs to the signed-in person placing it.
create policy buyer_orders on orders as restrictive for insert to eki_checkout
  with check (source = 'online' and buyer_id = current_person());
grant update (rider_name, rider_phone) on orders to eki_checkout, eki_tenant;

-- A shop can write down a sale it made in person: already paid, already handed over, and plainly marked as its own record.
-- It still cannot make up an online order, or add to one later.
grant insert on orders, order_lines to eki_tenant;
create policy counter_orders on orders as restrictive for insert to eki_tenant
  with check (source = 'counter' and status = 'completed' and payment = 'paid' and not holding and placed_at = now());
create policy counter_lines on order_lines as restrictive for insert to eki_tenant
  with check (exists (select 1 from orders o where o.store_id = order_lines.store_id and o.id = order_id and o.source = 'counter' and o.placed_at = now()));

-- A sale in person may have no phone number, and then belongs to no customer record.
create or replace function prepare_order() returns trigger language plpgsql security definer set search_path = public as $$
declare digits text := nullif(right(regexp_replace(new.phone, '\D', '', 'g'), 10), '');
begin
  update store_settings set next_order = next_order + 1 where store_id = new.store_id returning next_order - 1 into new.number;
  new.customer_id := null;
  if digits is not null then
    insert into customers (store_id, name, phone, phone_key, email) values (new.store_id, new.name, new.phone, digits, new.email)
      on conflict (store_id, phone_key) do update set email = coalesce(nullif(customers.email, ''), excluded.email)
      returning id into new.customer_id;
  end if;
  return new;
end $$;

-- What the signed-in person has bought, across every shop.
do $$ begin
  execute format('create policy owner_functions on order_lines to %I using (true) with check (true)', current_user);
end $$;
create function my_orders() returns table (key text, number integer, placed_at timestamptz, status text, payment text, method text, pickup boolean,
    total_minor bigint, refunded_minor bigint, currency text, store_name text, slug text, country text, items text)
  language sql stable security definer set search_path = public as $$
  select o.key, o.number, o.placed_at, o.status, o.payment, o.method, o.pickup, o.total_minor, o.refunded_minor, o.currency::text, s.name, d.slug, s.country::text,
    (select string_agg(l.quantity || ' x ' || l.name, ', ' order by l.name) from order_lines l where l.store_id = o.store_id and l.order_id = o.id)
  from orders o join stores s on s.id = o.store_id left join store_domains d on d.store_id = o.store_id and d.is_primary
  where o.buyer_id = current_person() and o.source = 'online' order by o.placed_at desc limit 50 $$;
revoke execute on function my_orders() from public;
grant execute on function my_orders() to eki_account;

-- Search across shops. The name counts most, then section and tags, then the description.
create function product_words(name text, section text, tags text[], description text) returns tsvector
  language sql immutable set search_path = pg_catalog as $$
  select setweight(to_tsvector('english'::regconfig, name), 'A')
      || setweight(to_tsvector('english'::regconfig, section || ' ' || array_to_string(tags, ' ')), 'B')
      || setweight(to_tsvector('english'::regconfig, description), 'C') $$;
alter table products add column words tsvector generated always as (product_words(name, section, tags, description)) stored;
create index on products (created_at desc) where deleted_at is null and not hidden;

-- How often the assistant has been asked, by a scrambled visitor code, so that nobody can run up its cost.
create table assistant_uses (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  visitor text not null
);
create index on assistant_uses (at);
alter table assistant_uses enable row level security;
alter table assistant_uses force row level security;
do $$ begin
  execute format('create policy owner_functions on assistant_uses to %I using (true) with check (true)', current_user);
end $$;
-- Counts one question and says whether it may be answered.
create function assistant_turn(who text, an_hour integer, a_day integer) returns boolean
  language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('assistant_turn'));
  delete from assistant_uses where at < now() - interval '1 day';
  if (select count(*) from assistant_uses) >= a_day
    or (select count(*) from assistant_uses where visitor = who and at > now() - interval '1 hour') >= an_hour then
    return false;
  end if;
  insert into assistant_uses (visitor) values (who);
  return true;
end $$;
revoke execute on function assistant_turn(text, integer, integer) from public;
grant execute on function assistant_turn(text, integer, integer) to eki_public;

do $$ declare r text; begin
  foreach r in array array['anon','authenticated','service_role'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on all tables in schema public from %I', r);
      execute format('revoke all on all sequences in schema public from %I', r);
      execute format('revoke all on all functions in schema public from %I', r);
    end if;
  end loop;
end $$;
