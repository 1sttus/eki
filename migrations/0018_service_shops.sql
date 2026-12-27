-- Shops that sell what they do: appointments with a live line, jobs with packages, and photo sessions.

-- Video editing is its own trade, apart from taking photos.
alter table kinds no force row level security;
update kinds set name = 'Photography', words = string_to_array('photo, photography, photoshoot, photographer, headshot, portrait, drone, passport photo', ', ') where key = 'photography';
insert into kinds (department, key, name, words, sort)
  select 'services', 'video-editing', 'Video and animation', string_to_array('video, video editing, video editor, videography, animation, motion graphics, reel, reels, subtitles, vlog', ', '), sort from kinds where key = 'photography';
alter table kinds force row level security;

-- What a shop mostly offers, and how a service shop mostly works, so that it is asked the right questions. A trade that is
-- not on the list keeps the owner's own name for it, for services as well as goods.
alter table stores add column main_kind text references kinds (key),
  add column main_style text check (main_style in ('visit', 'project', 'shoot', 'day')),
  add check (own_trade = '' or main_kind is null);
grant select (main_kind, main_style) on stores to eki_public, eki_checkout;
grant insert (main_kind, main_style), update (main_kind, main_style) on stores to eki_tenant;

create or replace function set_kind() returns trigger language plpgsql set search_path = public as $$
declare trade text; own text;
begin
  if tg_op = 'UPDATE' and current_setting('eki.refile', true) is distinct from 'yes'
    and (new.name, new.section, new.tags, new.kind, new.own_kind, new.service_at) is not distinct from (old.name, old.section, old.tags, old.kind, old.own_kind, old.service_at) then
    new.shown_kind := old.shown_kind;
    return new;
  end if;
  if new.kind is not null and (select department = 'services' from kinds where key = new.kind) <> (new.service_at is not null) then
    raise exception 'A service is filed with services, and goods with goods';
  end if;
  select category, own_trade into trade, own from stores where id = new.store_id;
  -- A seller who named what they do is not second-guessed.
  new.shown_kind := case when new.kind is not null then new.kind when new.own_kind <> '' or (own <> '' and (trade = 'other' or new.service_at is not null)) then null
    else guess_kind(new.name, new.section, new.tags, trade, new.service_at is not null) end;
  return new;
end $$;
revoke execute on function set_kind() from public;

alter table products
  -- How a service is ordered. visit: at a set time, or by joining today's line. project: a job with packages and a
  -- delivery date. shoot: a session at a set time, then a delivery. Empty: only the day is agreed.
  add column style text check (style in ('visit', 'project', 'shoot')),
  add column minutes smallint check (minutes between 5 and 720),
  -- What the seller needs to know before starting.
  add column questions text[] not null default '{}' check (cardinality(questions) <= 6),
  add check (style is null or service_at is not null),
  add check ((coalesce(style, '') in ('visit', 'shoot')) = (minutes is not null)),
  -- An appointment can be a call. A photo session needs both people there.
  add check (coalesce(style, '') <> 'shoot' or service_at <> 'online');
alter table product_variants
  add column minutes smallint check (minutes between 5 and 720),
  add column days smallint check (days between 1 and 180),
  -- Empty means as many as it takes.
  add column revisions smallint check (revisions between 0 and 20),
  add column photos smallint check (photos between 1 and 1000),
  add column includes text[] not null default '{}' check (cardinality(includes) <= 10);

alter table store_settings
  -- How many people can be served at the same time.
  add column chairs smallint not null default 1 check (chairs between 1 and 20),
  add column slot_minutes smallint not null default 30 check (slot_minutes in (15, 30, 60)),
  add column notice_minutes smallint not null default 60 check (notice_minutes between 0 and 10080),
  add column book_days smallint not null default 30 check (book_days between 1 and 90),
  -- A free time at the shop is booked at once. Otherwise the shop agrees each one.
  add column instant boolean not null default true,
  add column walk_ins boolean not null default true,
  -- The day the line was closed early. It opens again by itself the next day.
  add column line_shut_on date,
  -- What coming to the customer costs. Empty means the shop agrees it with them.
  add column visit_fee_minor bigint check (visit_fee_minor >= 0),
  add column visit_places text not null default '' check (length(visit_places) <= 200),
  add column visit_travel_minutes smallint not null default 30 check (visit_travel_minutes between 0 and 240),
  add column diary_saved_at timestamptz;
grant select (chairs, slot_minutes, notice_minutes, book_days, instant, walk_ins, line_shut_on, visit_fee_minor, visit_places, visit_travel_minutes) on store_settings to eki_public;
grant update (chairs, slot_minutes, notice_minutes, book_days, instant, walk_ins, line_shut_on, visit_fee_minor, visit_places, visit_travel_minutes, diary_saved_at) on store_settings to eki_tenant;

create table days_off (
  store_id uuid not null references stores(id),
  day date not null,
  primary key (store_id, day)
);

alter table orders drop constraint orders_check4;
alter table orders
  -- For a booking, the delivery price is what coming to the customer costs.
  add constraint orders_done_check check (done_at is null or (rider_by is null and (delivery_minor = 0 or done_at = 'customer'))),
  add column style text check (style in ('visit', 'project', 'shoot')),
  add column starts_at timestamptz,
  -- When someone joined today's line instead of choosing a time.
  add column line_at timestamptz,
  add column minutes smallint check (minutes between 5 and 1440),
  -- The shop's way to the customer and back, each way. That time is taken too.
  add column travel_minutes smallint not null default 0 check (travel_minutes between 0 and 240),
  -- How long the customer says it takes them to reach the shop.
  add column coming_minutes smallint check (coming_minutes between 0 and 240),
  add column chair smallint,
  add column arrived_at timestamptz,
  add column started_at timestamptz,
  add column finished_at timestamptz,
  add column brief jsonb not null default '[]',
  add column days smallint,
  add column revisions smallint,
  add column revisions_used smallint not null default 0,
  add column photos smallint,
  add column due_at timestamptz,
  add column delivered_at timestamptz,
  add constraint orders_style_check1 check (style is null or done_at is not null),
  add constraint orders_time_check check ((starts_at is null or line_at is null) and ((starts_at is null and line_at is null) or minutes is not null));
alter table order_lines add column includes text[] not null default '{}';
create index orders_diary on orders (store_id, starts_at) where starts_at is not null;
create index orders_line on orders (store_id, line_at) where line_at is not null;
grant update (starts_at, booked_for, booked_time, arrived_at, started_at, finished_at, due_at, delivered_at) on orders to eki_tenant;
grant update (starts_at, booked_for, booked_time, arrived_at, coming_minutes, due_at, revisions_used) on orders to eki_checkout;

-- A shop writes down a finished sale, or someone who has walked in and is waiting.
drop policy counter_orders on orders;
create policy counter_orders on orders as restrictive for insert to eki_tenant
  with check (source = 'counter' and not holding and placed_at = now() and ((status = 'completed' and payment = 'paid') or (status = 'accepted' and payment = 'unpaid' and line_at = now() and done_at = 'shop' and style = 'visit')));

-- Gives a booking a chair for its time, or refuses it. The shop's settings are locked first, so two people asking for the
-- last chair at the same moment are taken one after the other and only the first gets it.
create function seat_order() returns trigger language plpgsql security definer set search_path = public as $$
declare many smallint; busy tstzrange;
begin
  if new.starts_at is null or new.finished_at is not null or new.status not in ('waiting', 'new', 'accepted', 'preparing') then return new; end if;
  if tg_op = 'UPDATE' and new.starts_at = old.starts_at and new.chair is not null and old.status in ('waiting', 'new', 'accepted', 'preparing') then return new; end if;
  select chairs into many from store_settings where store_id = new.store_id for update;
  busy := tstzrange(new.starts_at - make_interval(mins => new.travel_minutes), new.starts_at + make_interval(mins => new.minutes + new.travel_minutes));
  new.chair := (select c from generate_series(1, many) as c where not exists (
      select 1 from orders o where o.store_id = new.store_id and o.id <> new.id and o.chair = c and o.starts_at is not null and o.finished_at is null
        and o.status in ('waiting', 'new', 'accepted', 'preparing')
        and tstzrange(o.starts_at - make_interval(mins => o.travel_minutes), o.starts_at + make_interval(mins => o.minutes + o.travel_minutes)) && busy)
    order by c limit 1);
  if new.chair is null then raise exception 'That time is taken' using errcode = 'EK001'; end if;
  return new;
end $$;
revoke execute on function seat_order() from public;
create trigger orders_seat before insert or update of starts_at, status on orders for each row execute function seat_order();

-- When an open shop is busy, and for how long. It never says with whom: only the holder of an order's key is told which one is theirs.
create function shop_diary(shop uuid, since timestamptz, until timestamptz, wanted text)
  returns table (starts_at timestamptz, line_at timestamptz, minutes smallint, travel_minutes smallint, started_at timestamptz, chair smallint, arrived boolean, mine boolean)
  language sql stable security definer set search_path = public as $$
  select o.starts_at, o.line_at, o.minutes, o.travel_minutes, o.started_at, o.chair, o.arrived_at is not null, o.key = wanted
  from orders o join stores s on s.id = o.store_id
  where o.store_id = shop and (o.key = wanted or shop = current_store() or (s.published_at is not null and s.suspended_at is null))
    and o.finished_at is null and o.status in ('waiting', 'new', 'accepted', 'preparing')
    and ((o.starts_at < until and o.starts_at + make_interval(mins => o.minutes + o.travel_minutes) > since) or (o.line_at >= since and o.line_at < until))
  order by coalesce(o.starts_at, o.line_at), o.number $$;
revoke execute on function shop_diary(uuid, timestamptz, timestamptz, text) from public;
grant execute on function shop_diary(uuid, timestamptz, timestamptz, text) to eki_public, eki_checkout, eki_tenant;

-- What the person placing an order already holds at this shop, so that nobody can fill its diary or its line.
create function my_visits(shop uuid) returns table (lines integer, bookings integer) language sql stable security definer set search_path = public as $$
  select count(*) filter (where line_at is not null)::int, count(*) filter (where starts_at > now())::int from orders
  where store_id = shop and buyer_id = current_person() and finished_at is null and status in ('waiting', 'new', 'accepted', 'preparing') $$;
revoke execute on function my_visits(uuid) from public;
grant execute on function my_visits(uuid) to eki_checkout;

-- What the customer and the shop say to each other about one order, and the files they send.
create table order_messages (
  id uuid not null default gen_random_uuid(),
  store_id uuid not null references stores(id),
  order_id uuid not null,
  at timestamptz not null default clock_timestamp(),
  sender text not null check (sender in ('customer', 'shop')),
  actor_id uuid,
  kind text not null default 'note' check (kind in ('note', 'delivery', 'revision')),
  body text not null default '' check (length(body) <= 2000),
  link text not null default '' check (link = '' or (length(link) <= 500 and link ~ '^https://')),
  primary key (store_id, id),
  foreign key (store_id, order_id) references orders (store_id, id)
);
create index on order_messages (store_id, order_id, at);
create table order_files (
  id uuid not null default gen_random_uuid(),
  store_id uuid not null references stores(id),
  order_id uuid not null,
  -- Empty until the message it belongs to is sent.
  message_id uuid,
  at timestamptz not null default clock_timestamp(),
  sender text not null check (sender in ('customer', 'shop')),
  name text not null check (length(name) between 1 and 120),
  mime text not null check (mime in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/zip')),
  size integer not null check (size between 1 and 4400000),
  bytes bytea not null,
  -- A small copy to look at. For work that is not paid for yet it is all the customer can see.
  preview bytea,
  picked boolean not null default false,
  primary key (store_id, id),
  foreign key (store_id, order_id) references orders (store_id, id),
  foreign key (store_id, message_id) references order_messages (store_id, id)
);
create index on order_files (store_id, order_id);
create index on order_files (store_id, message_id);

do $$ declare t text; r text; begin
  foreach t in array array['days_off', 'order_messages', 'order_files'] loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
    execute format('create policy tenant on %I to eki_tenant using (store_id = current_store()) with check (store_id = current_store())', t);
    execute format('grant select on %I to eki_tenant', t);
  end loop;
  foreach t in array array['order_messages', 'order_files'] loop
    execute format('create policy checkout on %I to eki_checkout using (store_id = current_store() and exists (select 1 from orders o where o.store_id = %1$I.store_id and o.id = order_id))
      with check (store_id = current_store() and exists (select 1 from orders o where o.store_id = %1$I.store_id and o.id = order_id))', t);
    -- Neither side can write as the other.
    execute format('create policy own_words on %I as restrictive for insert to eki_checkout with check (sender = ''customer'')', t);
    execute format('create policy own_words_shop on %I as restrictive for insert to eki_tenant with check (sender = ''shop'')', t);
    execute format('grant select, insert on %I to eki_checkout', t);
    execute format('grant insert on %I to eki_tenant', t);
  end loop;
  execute format('create policy owner_functions on order_files to %I using (true) with check (true)', current_user);
  foreach r in array array['anon', 'authenticated', 'service_role'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on days_off, order_messages, order_files from %I', r);
      execute format('revoke all on function seat_order(), shop_diary(uuid, timestamptz, timestamptz, text), my_visits(uuid) from %I', r);
    end if;
  end loop;
end $$;
grant insert, delete on days_off to eki_tenant;
create policy published on days_off for select to eki_public using (exists (select 1 from stores s where s.id = days_off.store_id));
create policy checkout on days_off for select to eki_checkout using (store_id = current_store());
grant select on days_off to eki_public, eki_checkout;
grant update (message_id) on order_files to eki_tenant;
grant update (message_id, picked) on order_files to eki_checkout;

-- Work is kept for a month after an order closes, then only the words remain. Files nobody sent go after a day.
create function forget_files() returns void language sql security definer set search_path = public as $$
  delete from order_files f using orders o where o.store_id = f.store_id and o.id = f.order_id
    and (o.closed_at < now() - interval '30 days' or (f.message_id is null and f.at < now() - interval '1 day')) $$;
revoke execute on function forget_files() from public;
grant execute on function forget_files() to eki_checkout;

drop function my_orders();
create function my_orders() returns table (key text, number integer, placed_at timestamptz, status text, payment text, method text, pickup boolean,
    total_minor bigint, refunded_minor bigint, currency text, store_name text, slug text, country text, items text, declined boolean, asked boolean, done_at text, booked_for date, booked_time text,
    style text, line_at timestamptz, due_at timestamptz)
  language sql stable security definer set search_path = public as $$
  select o.key, o.number, o.placed_at, o.status, o.payment, o.method, o.pickup, o.total_minor, o.refunded_minor, o.currency::text, s.name, d.slug, s.country::text,
    (select string_agg(l.quantity || ' x ' || l.name, ', ' order by l.name) from order_lines l where l.store_id = o.store_id and l.order_id = o.id),
    o.declined, exists (select 1 from refund_requests r where r.store_id = o.store_id and r.order_id = o.id and r.status = 'open'), o.done_at, o.booked_for, o.booked_time,
    o.style, o.line_at, o.due_at
  from orders o join stores s on s.id = o.store_id left join store_domains d on d.store_id = o.store_id and d.is_primary
  where o.buyer_id = current_person() and o.source = 'online' order by o.placed_at desc limit 50 $$;
revoke execute on function my_orders() from public;
grant execute on function my_orders() to eki_account;
do $$ declare r text; begin
  foreach r in array array['anon', 'authenticated', 'service_role'] loop
    if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on function my_orders(), forget_files() from %I', r); end if;
  end loop;
end $$;
