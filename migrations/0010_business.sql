-- Sizes and colours, stock, orders, customers, payments, discounts and staff invitations.

-- Placing an order or following one. Sees one shop and, of its orders, only the one whose key it was given.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'eki_checkout') then create role eki_checkout nologin nobypassrls; end if;
  grant eki_checkout to eki_app with inherit false, set true;
end $$;
alter function current_store() set search_path = '';
alter function current_person() set search_path = '';
create function current_order_key() returns text language sql stable set search_path = ''
  as $$ select nullif(current_setting('app.order_key', true), '') $$;

create table store_settings (
  store_id uuid primary key references stores(id),
  next_order integer not null default 1001,
  low_stock integer not null default 3 check (low_stock between 0 and 1000),
  pickup boolean not null default false,
  pickup_note text not null default '' check (length(pickup_note) <= 300),
  pay_transfer boolean not null default false,
  pay_on_delivery boolean not null default false,
  pay_online boolean not null default false,
  -- Shown to a customer once they have ordered, never on the public shop.
  bank_name text not null default '' check (length(bank_name) <= 80),
  bank_account_number text not null default '' check (length(bank_account_number) <= 34),
  bank_account_name text not null default '' check (length(bank_account_name) <= 120),
  -- Where Paystack sends this shop's money.
  paystack_subaccount text,
  payout_bank text not null default '',
  payout_name text not null default '',
  payout_last4 text not null default '' check (length(payout_last4) <= 4),
  email_orders boolean not null default true,
  email_customers boolean not null default true,
  updated_at timestamptz not null default now(),
  check (not pay_transfer or (bank_name <> '' and bank_account_number <> '' and bank_account_name <> '')),
  check (not pay_online or paystack_subaccount is not null)
);
alter table stores no force row level security;
insert into store_settings (store_id) select id from stores;
alter table stores force row level security;

alter table store_profiles
  -- Seven days from Monday, each null when closed or like ["09:00","18:00"].
  add column hours jsonb,
  add column seo_title text not null default '' check (length(seo_title) <= 70),
  add column seo_description text not null default '' check (length(seo_description) <= 160);

alter table products
  add column hidden boolean not null default false,
  add column tags text[] not null default '{}' check (cardinality(tags) <= 15),
  -- What customers choose between, like {Size,Colour}. Empty for a product that comes one way.
  add column options text[] not null default '{}' check (cardinality(options) <= 2);

create table product_variants (
  id uuid not null,
  store_id uuid not null references stores(id),
  product_id uuid not null,
  choices text[] not null check (cardinality(choices) between 1 and 2),
  -- Empty means the product's own price.
  price_minor bigint check (price_minor >= 0),
  stock integer check (stock >= 0),
  sort smallint not null default 0,
  -- Kept after removal, because old orders point here.
  removed_at timestamptz,
  primary key (store_id, id),
  foreign key (store_id, product_id) references products (store_id, id)
);
create index on product_variants (store_id, product_id, sort);
create unique index product_variants_once on product_variants (store_id, product_id, choices) where removed_at is null;

-- A product with choices has as many in stock as its choices have together.
create function total_variant_stock() returns trigger language plpgsql set search_path = public as $$
begin
  update products p set stock = v.total
  from (select case when bool_or(stock is null) then null else sum(stock)::int end as total, count(*) as n
        from product_variants where store_id = new.store_id and product_id = new.product_id and removed_at is null) v
  where p.store_id = new.store_id and p.id = new.product_id and v.n > 0 and p.stock is distinct from v.total;
  return null;
end $$;
revoke execute on function total_variant_stock() from public;
create trigger product_variants_total after insert or update of stock, removed_at on product_variants
  for each row execute function total_variant_stock();

create table customers (
  id uuid not null default gen_random_uuid(),
  store_id uuid not null references stores(id),
  name text not null,
  phone text not null default '',
  -- The last ten digits, so 0803... and +234 803... are one person.
  phone_key text,
  email text not null default '',
  note text not null default '' check (length(note) <= 1000),
  created_at timestamptz not null default now(),
  primary key (store_id, id),
  unique (store_id, phone_key)
);

create table delivery_areas (
  id uuid not null,
  store_id uuid not null references stores(id),
  name text not null check (length(name) between 1 and 60),
  fee_minor bigint not null check (fee_minor >= 0),
  note text not null default '' check (length(note) <= 100),
  sort smallint not null default 0,
  primary key (store_id, id)
);

create table discounts (
  id uuid not null,
  store_id uuid not null references stores(id),
  code text not null check (code ~ '^[A-Z0-9-]{3,20}$'),
  kind text not null check (kind in ('percent','amount')),
  value bigint not null check (value > 0 and (kind = 'amount' or value <= 100)),
  min_minor bigint not null default 0 check (min_minor >= 0),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  max_uses integer check (max_uses > 0),
  uses integer not null default 0 check (uses >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (store_id, id),
  unique (store_id, code)
);

create table orders (
  id uuid not null,
  store_id uuid not null references stores(id),
  number integer not null,
  -- The secret in the customer's own link to this order.
  key text not null unique check (length(key) >= 32),
  -- Made by the browser once per checkout, so a second tap finds the first order.
  attempt uuid not null,
  status text not null check (status in ('waiting','new','accepted','preparing','ready','sent','completed','cancelled','expired')),
  payment text not null default 'unpaid' check (payment in ('unpaid','claimed','paid')),
  method text not null check (method in ('paystack','transfer','delivery')),
  customer_id uuid,
  name text not null check (length(name) between 1 and 80),
  phone text not null check (length(phone) <= 20),
  email text not null default '' check (length(email) <= 200),
  pickup boolean not null,
  area text not null default '',
  address text not null default '' check (length(address) <= 300),
  note text not null default '' check (length(note) <= 500),
  currency char(3) not null,
  subtotal_minor bigint not null check (subtotal_minor >= 0),
  discount_minor bigint not null default 0 check (discount_minor between 0 and subtotal_minor),
  discount_id uuid,
  discount_code text,
  delivery_minor bigint not null default 0 check (delivery_minor >= 0),
  total_minor bigint not null check (total_minor = subtotal_minor - discount_minor + delivery_minor),
  refunded_minor bigint not null default 0 check (refunded_minor between 0 and total_minor),
  -- True while this order's goods are taken out of stock.
  holding boolean not null default true,
  hold_until timestamptz,
  placed_at timestamptz not null default now(),
  paid_at timestamptz,
  closed_at timestamptz,
  cancel_reason text not null default '' check (length(cancel_reason) <= 300),
  -- A scrambled form of the visitor's network address, used only to stop floods of orders.
  visitor text,
  primary key (store_id, id),
  unique (store_id, number),
  unique (store_id, attempt),
  foreign key (store_id, customer_id) references customers (store_id, id),
  foreign key (store_id, discount_id) references discounts (store_id, id)
);
create index on orders (store_id, placed_at desc);
create index on orders (store_id, customer_id);
create index on orders (hold_until) where hold_until is not null;
create index on orders (store_id, visitor, placed_at) where visitor is not null;

create table order_lines (
  id uuid not null default gen_random_uuid(),
  store_id uuid not null references stores(id),
  order_id uuid not null,
  product_id uuid not null,
  variant_id uuid,
  -- As they were on the day, whatever the shop changes later.
  name text not null,
  choices text not null default '',
  price_minor bigint not null check (price_minor >= 0),
  quantity integer not null check (quantity between 1 and 99),
  primary key (store_id, id),
  foreign key (store_id, order_id) references orders (store_id, id),
  foreign key (store_id, product_id) references products (store_id, id),
  foreign key (store_id, variant_id) references product_variants (store_id, id)
);
create index on order_lines (store_id, order_id);
create index on order_lines (store_id, product_id);

create table order_events (
  id bigint generated always as identity primary key,
  store_id uuid not null references stores(id),
  order_id uuid not null,
  at timestamptz not null default now(),
  what text not null,
  -- Empty for the customer or the system.
  actor_id uuid,
  note text not null default '',
  foreign key (store_id, order_id) references orders (store_id, id)
);
create index on order_events (store_id, order_id, id);

create table stock_moves (
  id bigint generated always as identity primary key,
  store_id uuid not null references stores(id),
  product_id uuid not null,
  variant_id uuid,
  at timestamptz not null default now(),
  why text not null check (why in ('order','returned','set')),
  change integer not null,
  after integer not null,
  order_id uuid,
  actor_id uuid,
  foreign key (store_id, product_id) references products (store_id, id),
  foreign key (store_id, variant_id) references product_variants (store_id, id),
  foreign key (store_id, order_id) references orders (store_id, id)
);
create index on stock_moves (store_id, product_id, id desc);

create table payments (
  id uuid not null,
  store_id uuid not null references stores(id),
  order_id uuid not null,
  provider text not null check (provider in ('paystack','transfer','cash')),
  reference text not null unique check (reference ~ '^[a-zA-Z0-9.=-]{8,64}$'),
  amount_minor bigint not null check (amount_minor > 0),
  currency char(3) not null,
  -- 'review' means money moved but does not match the order.
  status text not null default 'started' check (status in ('started','paid','failed','review')),
  url text,
  provider_id text,
  channel text,
  fee_minor bigint,
  problem text not null default '',
  confirmed_by uuid,
  created_at timestamptz not null default now(),
  checked_at timestamptz,
  paid_at timestamptz,
  primary key (store_id, id),
  foreign key (store_id, order_id) references orders (store_id, id)
);
create index on payments (store_id, order_id);
create index on payments (created_at) where status = 'started' and provider = 'paystack';

create table refunds (
  id uuid not null,
  store_id uuid not null references stores(id),
  order_id uuid not null,
  payment_id uuid not null,
  -- 'manual' means the shop sent the money itself.
  provider text not null check (provider in ('paystack','manual')),
  reference text not null unique,
  amount_minor bigint not null check (amount_minor > 0),
  status text not null default 'pending' check (status in ('pending','done','failed','attention')),
  reason text not null default '' check (length(reason) <= 300),
  actor_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (store_id, id),
  foreign key (store_id, order_id) references orders (store_id, id),
  foreign key (store_id, payment_id) references payments (store_id, id)
);
create index on refunds (store_id, order_id);

-- Messages from Paystack, saved before anything is done about them. Card and customer details are left out.
create table payment_messages (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  digest text not null unique,
  event text not null,
  reference text not null,
  handled_at timestamptz
);
alter table payment_messages enable row level security;
alter table payment_messages force row level security;
create policy checkout on payment_messages to eki_checkout using (true) with check (true);
grant insert, select, update (handled_at) on payment_messages to eki_checkout;

create table notices (
  id bigint generated always as identity primary key,
  store_id uuid not null references stores(id),
  at timestamptz not null default now(),
  kind text not null,
  text text not null,
  order_id uuid,
  product_id uuid,
  read_at timestamptz,
  foreign key (store_id, order_id) references orders (store_id, id),
  foreign key (store_id, product_id) references products (store_id, id)
);
create index on notices (store_id, id desc);

create table store_invites (
  id uuid not null,
  store_id uuid not null references stores(id),
  email text not null,
  role text not null check (role in ('administrator','sales_manager','inventory_manager','order_manager')),
  token_hash text not null unique,
  invited_by uuid not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  primary key (store_id, id)
);

-- Rows of one shop stay with that shop.
do $$ declare t text; begin
  foreach t in array array['store_settings','product_variants','customers','delivery_areas','discounts','orders','order_lines',
                           'order_events','stock_moves','payments','refunds','notices','store_invites'] loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
    execute format('create policy tenant on %I to eki_tenant using (store_id = current_store()) with check (store_id = current_store())', t);
    execute format('grant select on %I to eki_tenant', t);
  end loop;
end $$;
grant insert (store_id) on store_settings to eki_tenant;
grant update (low_stock, pickup, pickup_note, pay_transfer, pay_on_delivery, pay_online, bank_name, bank_account_number, bank_account_name,
  paystack_subaccount, payout_bank, payout_name, payout_last4, email_orders, email_customers, updated_at) on store_settings to eki_tenant;
grant insert, update on product_variants to eki_tenant;
grant update (name, phone, phone_key, email, note) on customers to eki_tenant;
grant insert, update, delete on delivery_areas to eki_tenant;
grant insert, update on discounts to eki_tenant;
-- A shop moves its orders along. It cannot make one up, or change what was bought or what it cost.
grant update (status, payment, holding, hold_until, paid_at, closed_at, cancel_reason, refunded_minor, name, phone, email, address, note) on orders to eki_tenant;
grant insert on order_events, stock_moves, notices, payments, refunds to eki_tenant;
grant update (status) on refunds to eki_tenant;
-- The words change only when a customer's details are removed.
grant update (read_at, text) on notices to eki_tenant;
grant insert, delete, update (accepted_at) on store_invites to eki_tenant;

-- The checkout.
create policy checkout on stores for select to eki_checkout using (id = current_store());
create policy checkout on store_profiles for select to eki_checkout using (store_id = current_store());
create policy checkout on store_domains for select to eki_checkout using (store_id = current_store());
grant select (id, name, category, country, currency, template, published_at, suspended_at) on stores to eki_checkout;
grant select on store_profiles, countries to eki_checkout;
grant select (store_id, slug, is_primary, expires_at) on store_domains to eki_checkout;
create policy checkout on countries for select to eki_checkout using (true);
do $$ declare t text; begin
  foreach t in array array['store_settings','products','product_variants','delivery_areas','discounts','stock_moves','notices'] loop
    execute format('create policy checkout on %I to eki_checkout using (store_id = current_store()) with check (store_id = current_store())', t);
  end loop;
  foreach t in array array['order_lines','order_events','payments','refunds'] loop
    execute format('create policy checkout on %I to eki_checkout using (store_id = current_store() and exists (select 1 from orders o where o.store_id = %1$I.store_id and o.id = order_id))
      with check (store_id = current_store() and exists (select 1 from orders o where o.store_id = %1$I.store_id and o.id = order_id))', t);
  end loop;
end $$;
create policy checkout on orders to eki_checkout
  using (store_id = current_store() and key = current_order_key()) with check (store_id = current_store() and key = current_order_key());
grant select on store_settings, products, product_variants, delivery_areas, discounts, orders, order_lines, order_events, payments, refunds to eki_checkout;
grant update (stock) on products, product_variants to eki_checkout;
grant update (uses) on discounts to eki_checkout;
grant insert on orders, order_lines, order_events, payments, stock_moves, notices to eki_checkout;
grant update (status, payment, holding, hold_until, paid_at, closed_at, cancel_reason, refunded_minor) on orders to eki_checkout;
grant update (status, url, provider_id, channel, fee_minor, problem, checked_at, paid_at) on payments to eki_checkout;
grant update (status) on refunds to eki_checkout;

-- Visitors: what can be bought and how, never bank details.
drop policy published on products;
create policy published on products for select to eki_public
  using (deleted_at is null and not hidden and exists (select 1 from stores s where s.id = products.store_id));
create policy published on product_variants for select to eki_public
  using (removed_at is null and exists (select 1 from products p where p.store_id = product_variants.store_id and p.id = product_id));
create policy published on delivery_areas for select to eki_public using (exists (select 1 from stores s where s.id = delivery_areas.store_id));
create policy published on store_settings for select to eki_public using (exists (select 1 from stores s where s.id = store_settings.store_id));
grant select on product_variants, delivery_areas to eki_public;
grant select (store_id, pickup, pickup_note, pay_transfer, pay_on_delivery, pay_online) on store_settings to eki_public;

-- The functions below run as their owner, who needs a policy too.
do $$ declare t text; begin
  foreach t in array array['store_settings','customers','orders','payments','refunds','store_invites','stores','store_members'] loop
    execute format('create policy owner_functions on %I to %I using (true) with check (true)', t, current_user);
  end loop;
end $$;

-- Gives a new order its number and its customer. The checkout itself can read neither the counter nor the customer list.
create function prepare_order() returns trigger language plpgsql security definer set search_path = public as $$
declare digits text := right(regexp_replace(new.phone, '\D', '', 'g'), 10);
begin
  update store_settings set next_order = next_order + 1 where store_id = new.store_id returning next_order - 1 into new.number;
  insert into customers (store_id, name, phone, phone_key, email) values (new.store_id, new.name, new.phone, digits, new.email)
    on conflict (store_id, phone_key) do update set email = coalesce(nullif(customers.email, ''), excluded.email)
    returning id into new.customer_id;
  return new;
end $$;
revoke execute on function prepare_order() from public;
create trigger orders_prepare before insert on orders for each row execute function prepare_order();

-- Each finds one thing by a secret or unique value, or lists work that is due. None shows who a customer is.
create function order_by_attempt(shop uuid, wanted uuid) returns text language sql stable security definer set search_path = public
  as $$ select key from orders where store_id = shop and attempt = wanted $$;
create function order_shop(wanted text) returns uuid language sql stable security definer set search_path = public
  as $$ select store_id from orders where key = wanted $$;
create function order_by_payment(wanted text) returns table (store_id uuid, key text) language sql stable security definer set search_path = public
  as $$ select o.store_id, o.key from payments p join orders o on o.store_id = p.store_id and o.id = p.order_id where p.reference = wanted $$;
create function recent_orders_from(shop uuid, who text) returns integer language sql stable security definer set search_path = public
  as $$ select count(*)::int from orders where store_id = shop and visitor = who and placed_at > now() - interval '1 hour' $$;
create function orders_past_hold(only_shop uuid) returns table (store_id uuid, key text) language sql stable security definer set search_path = public
  as $$ select o.store_id, o.key from orders o where o.hold_until < now() and (only_shop is null or o.store_id = only_shop) order by o.hold_until limit 100 $$;
create function payments_to_check() returns table (reference text) language sql stable security definer set search_path = public
  as $$ select p.reference from payments p where p.status = 'started' and p.provider = 'paystack' and p.created_at > now() - interval '3 days'
        and p.created_at < now() - interval '2 minutes' and (p.checked_at is null or p.checked_at < now() - interval '9 minutes') order by p.checked_at nulls first limit 40 $$;
create function refunds_to_check() returns table (reference text) language sql stable security definer set search_path = public
  as $$ select distinct p.reference from refunds r join payments p on p.store_id = r.store_id and p.id = r.payment_id
        where r.status in ('pending','attention') and r.provider = 'paystack' and r.created_at > now() - interval '60 days' limit 40 $$;
-- Many copies of the app may be asked to do the regular check at once. One gets to.
create table chores (name text primary key, last_at timestamptz not null default '-infinity');
insert into chores (name) values ('payments');
alter table chores enable row level security;
alter table chores force row level security;
create policy checkout on chores to eki_checkout using (true) with check (true);
grant select, update (last_at) on chores to eki_checkout;
-- Visitor codes are only useful for an hour.
create function forget_visitors() returns void language sql security definer set search_path = public
  as $$ update orders set visitor = null where visitor is not null and placed_at < now() - interval '1 day' $$;
do $$ declare f text; begin
  foreach f in array array['order_by_attempt(uuid,uuid)','order_shop(text)','order_by_payment(text)','recent_orders_from(uuid,text)','orders_past_hold(uuid)',
                           'payments_to_check()','refunds_to_check()','forget_visitors()'] loop
    execute format('revoke execute on function %s from public', f);
    execute format('grant execute on function %s to eki_checkout', f);
  end loop;
end $$;

-- The team's names, for the shop that is open.
create function team() returns table (user_id uuid, name text, email text, role text, joined timestamptz)
  language sql stable security definer set search_path = public as $$
  select m.user_id, u.name, u.email, m.role, m.created_at from store_members m join accounts."user" u on u.id = m.user_id
  where m.store_id = current_store() order by m.role <> 'owner', m.created_at $$;
create function invite_by_token(hash text) returns table (id uuid, store_id uuid, store_name text, email text, role text, invited_by uuid)
  language sql stable security definer set search_path = public as $$
  select i.id, i.store_id, s.name, i.email, i.role, i.invited_by from store_invites i join stores s on s.id = i.store_id
  where i.token_hash = hash and i.accepted_at is null and i.expires_at > now() $$;
revoke execute on function team(), invite_by_token(text) from public;
grant execute on function team() to eki_tenant;
grant execute on function invite_by_token(text) to eki_account;

-- Supabase hands new tables to its own web roles unless told not to. Close these too.
do $$ declare r text; begin
  foreach r in array array['anon','authenticated','service_role'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on all tables in schema public from %I', r);
      execute format('revoke all on all sequences in schema public from %I', r);
      execute format('revoke all on all functions in schema public from %I', r);
    end if;
  end loop;
end $$;
