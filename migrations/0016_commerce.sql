-- Emails that wait their turn and are tried again, refund requests, orders a shop turns down, and room for a second payment company.

create table mails (
  id uuid primary key default gen_random_uuid(),
  store_id uuid references stores(id) on delete cascade,
  order_id uuid,
  -- The same news about the same order is written once, however many times it is announced.
  once text unique,
  to_address text not null check (length(to_address) between 3 and 320),
  from_name text not null default '',
  reply_to text not null default '',
  subject text not null check (length(subject) <= 300),
  -- Emptied once the email is sent, because the link in it opens the order.
  lines text[] not null,
  link_text text,
  link_url text,
  status text not null default 'waiting' check (status in ('waiting','sent','failed')),
  tries integer not null default 0,
  next_at timestamptz not null default now(),
  problem text not null default '',
  provider_id text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index on mails (next_at) where status = 'waiting';
create index on mails (created_at desc);
create index on mails (store_id);
create index on mails (order_id);
alter table mails enable row level security;
alter table mails force row level security;
-- No shop can read these: one shop's customer may be another's.
create policy checkout on mails to eki_checkout using (true) with check (true);
grant select, insert, delete, update (status, tries, next_at, problem, provider_id, sent_at, lines, link_text, link_url) on mails to eki_checkout;
create policy admin on mails to eki_admin using (true) with check (true);
-- Administrators see who an email was for and what went wrong, not what it says.
grant select (id, store_id, to_address, subject, status, tries, next_at, problem, created_at, sent_at), update (status, tries, next_at, problem, created_at) on mails to eki_admin;

-- A shop that says no to a new order. It is closed like any cancelled one, and named for what it is.
alter table orders add declined boolean not null default false, add check (not declined or status = 'cancelled');
grant update (declined) on orders to eki_tenant;

create table refund_requests (
  id uuid not null default gen_random_uuid(),
  store_id uuid not null references stores(id),
  order_id uuid not null,
  reason text not null check (length(reason) <= 500),
  status text not null default 'open' check (status in ('open','refunded','declined')),
  answer text not null default '' check (length(answer) <= 300),
  asked_at timestamptz not null default now(),
  decided_at timestamptz,
  actor_id uuid,
  primary key (store_id, id),
  foreign key (store_id, order_id) references orders (store_id, id)
);
create unique index refund_requests_one_open on refund_requests (store_id, order_id) where status = 'open';
create index on refund_requests (store_id, order_id);
alter table refund_requests enable row level security;
alter table refund_requests force row level security;
create policy tenant on refund_requests to eki_tenant using (store_id = current_store()) with check (store_id = current_store());
grant select, update (status, answer, decided_at, actor_id, reason) on refund_requests to eki_tenant;
create policy checkout on refund_requests to eki_checkout
  using (store_id = current_store() and exists (select 1 from orders o where o.store_id = refund_requests.store_id and o.id = order_id))
  -- A customer can only ask. The answer is the shop's.
  with check (store_id = current_store() and status = 'open' and answer = '' and decided_at is null and actor_id is null
    and exists (select 1 from orders o where o.store_id = refund_requests.store_id and o.id = order_id));
grant select, insert on refund_requests to eki_checkout;
-- For my_orders() below, which runs as the owner.
do $$ begin execute format('create policy owner_functions on refund_requests for select to %I using (true)', current_user); end $$;

-- Any company that takes payments online is checked the same way.
drop index payments_created_at_idx;
create index payments_online_started on payments (created_at) where status = 'started' and provider not in ('transfer','cash','card');
create or replace function payments_to_check() returns table (reference text) language sql stable security definer set search_path = public
  as $$ select p.reference from payments p where p.status = 'started' and p.provider not in ('transfer','cash','card') and p.created_at > now() - interval '3 days'
        and p.created_at < now() - interval '2 minutes' and (p.checked_at is null or p.checked_at < now() - interval '9 minutes') order by p.checked_at nulls first limit 40 $$;
create or replace function refunds_to_check() returns table (reference text) language sql stable security definer set search_path = public
  as $$ select distinct p.reference from refunds r join payments p on p.store_id = r.store_id and p.id = r.payment_id
        where r.status in ('pending','attention') and r.provider <> 'manual' and r.created_at > now() - interval '60 days' limit 40 $$;

-- What an administrator needs to see that money and messages are moving. Nothing here says who a customer is.
create policy admin_read on payments for select to eki_admin using (true);
grant select (id, store_id, order_id, provider, reference, amount_minor, currency, status, problem, created_at, checked_at) on payments to eki_admin;
create policy admin_read on refunds for select to eki_admin using (true);
grant select (id, store_id, order_id, provider, reference, amount_minor, status, created_at) on refunds to eki_admin;
create policy admin_read on orders for select to eki_admin using (true);
grant select (id, store_id, number, currency, status) on orders to eki_admin;
create policy admin_read on payment_messages for select to eki_admin using (true);
grant select on payment_messages to eki_admin;
create policy admin_read on chores for select to eki_admin using (true);
grant select on chores to eki_admin;

do $$ declare r text; begin
  foreach r in array array['anon','authenticated','service_role'] loop
    if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on mails, refund_requests from %I', r); end if;
  end loop;
end $$;

-- A shopper's own list also says when a shop turned the order down, or a refund is being looked at.
drop function my_orders();
create function my_orders() returns table (key text, number integer, placed_at timestamptz, status text, payment text, method text, pickup boolean,
    total_minor bigint, refunded_minor bigint, currency text, store_name text, slug text, country text, items text, declined boolean, asked boolean)
  language sql stable security definer set search_path = public as $$
  select o.key, o.number, o.placed_at, o.status, o.payment, o.method, o.pickup, o.total_minor, o.refunded_minor, o.currency::text, s.name, d.slug, s.country::text,
    (select string_agg(l.quantity || ' x ' || l.name, ', ' order by l.name) from order_lines l where l.store_id = o.store_id and l.order_id = o.id),
    o.declined, exists (select 1 from refund_requests r where r.store_id = o.store_id and r.order_id = o.id and r.status = 'open')
  from orders o join stores s on s.id = o.store_id left join store_domains d on d.store_id = o.store_id and d.is_primary
  where o.buyer_id = current_person() and o.source = 'online' order by o.placed_at desc limit 50 $$;
revoke execute on function my_orders() from public;
grant execute on function my_orders() to eki_account;
do $$ declare r text; begin
  foreach r in array array['anon','authenticated','service_role'] loop
    if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on function my_orders() from %I', r); end if;
  end loop;
end $$;
