-- People who deliver: an account anyone can ask for, approved by èki, and the deliveries that shops and customers ask them to make.

create table couriers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique,
  country char(2) not null default 'NG' references countries (code),
  name text not null check (length(name) between 2 and 80),
  phone text not null check (length(phone) between 7 and 20),
  vehicle text not null check (vehicle in ('foot', 'bicycle', 'motorcycle', 'tricycle', 'car', 'van')),
  -- The number on the vehicle. Empty for someone on foot or on a bicycle.
  plate text not null default '' check (length(plate) <= 15),
  region text not null check (length(region) between 2 and 60),
  areas text not null check (length(areas) between 2 and 200),
  about text not null default '' check (length(about) <= 300),
  -- Their own switch. An approved person who is not taking work is not offered to anyone.
  available boolean not null default true,
  status text not null default 'waiting' check (status in ('waiting', 'approved', 'refused')),
  reason text not null default '' check (length(reason) <= 300),
  agreed_at timestamptz not null default now(),
  asked_at timestamptz not null default now(),
  decided_at timestamptz,
  check (vehicle in ('foot', 'bicycle') or plate <> '')
);
create index on couriers (status, asked_at);

-- èki approved a person with a vehicle. When either changes, it looks again.
create function courier_changed() returns trigger language plpgsql set search_path = public as $$
begin
  if (new.name, new.phone, new.vehicle, new.plate, new.country) is distinct from (old.name, old.phone, old.vehicle, old.plate, old.country)
    or (old.status = 'refused' and new.status = 'refused' and (new.region, new.areas, new.about) is distinct from (old.region, old.areas, old.about)) then
    new.status := 'waiting'; new.reason := ''; new.asked_at := now();
  end if;
  return new;
end $$;
revoke execute on function courier_changed() from public;
create trigger couriers_changed before update on couriers for each row execute function courier_changed();

create table delivery_jobs (
  id uuid not null default gen_random_uuid(),
  store_id uuid not null references stores (id),
  order_id uuid not null,
  courier_id uuid not null references couriers (id),
  -- Whoever books pays the fee, straight to the person who delivers. èki does not touch it.
  asked_by text not null check (asked_by in ('shop', 'customer')),
  fee_minor bigint not null check (fee_minor between 0 and 100000000),
  dropoff text not null default '' check (length(dropoff) <= 400),
  note text not null default '' check (length(note) <= 300),
  status text not null default 'asked' check (status in ('asked', 'accepted', 'declined', 'withdrawn', 'collected', 'delivered')),
  -- As they were at the time, so an old delivery still says who made it. The number and the plate come once they accept.
  rider_name text not null default '',
  rider_phone text not null default '',
  rider_vehicle text not null default '',
  rider_plate text not null default '',
  asked_at timestamptz not null default now(),
  answered_at timestamptz,
  collected_at timestamptz,
  closed_at timestamptz,
  primary key (store_id, id),
  foreign key (store_id, order_id) references orders (store_id, id)
);
create unique index delivery_jobs_one_open on delivery_jobs (store_id, order_id) where status in ('asked', 'accepted', 'collected');
create index on delivery_jobs (store_id, order_id);
create index on delivery_jobs (courier_id, asked_at desc);

do $$ declare t text; r text; begin
  foreach t in array array['couriers', 'delivery_jobs'] loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
    execute format('create policy owner_functions on %I to %I using (true) with check (true)', t, current_user);
    execute format('create policy admin_read on %I for select to eki_admin using (true)', t);
  end loop;
  execute format('create policy owner_functions on store_profiles for select to %I using (true)', current_user);
  execute format('create policy owner_functions on notices for insert to %I with check (true)', current_user);
end $$;

-- A person writes their own record, and can never approve it.
create policy own on couriers to eki_account using (user_id = current_person()) with check (user_id = current_person());
grant select, insert (user_id, country, name, phone, vehicle, plate, region, areas, about), update (name, phone, vehicle, plate, region, areas, about, available) on couriers to eki_account;
create policy admin_decides on couriers for update to eki_admin using (true) with check (true);
grant select, update (status, reason, decided_at) on couriers to eki_admin;
grant select on delivery_jobs to eki_admin;
-- Shops and customers choose among approved people who are taking work. The phone number and the plate are not theirs to read:
-- they come with the job, once the person has accepted it.
create policy offered on couriers for select to eki_tenant, eki_checkout using (status = 'approved' and available);
grant select (id, name, vehicle, region, areas, about, country, status, available) on couriers to eki_tenant, eki_checkout;

create policy tenant on delivery_jobs to eki_tenant using (store_id = current_store()) with check (store_id = current_store());
create policy checkout on delivery_jobs to eki_checkout
  using (store_id = current_store() and exists (select 1 from orders o where o.store_id = delivery_jobs.store_id and o.id = order_id))
  with check (store_id = current_store() and exists (select 1 from orders o where o.store_id = delivery_jobs.store_id and o.id = order_id));
-- Each side books only when the order says it books the rider, and takes back only what it asked for.
create policy shop_books on delivery_jobs as restrictive for insert to eki_tenant with check (asked_by = 'shop' and exists (select 1 from couriers c where c.id = courier_id));
create policy customer_books on delivery_jobs as restrictive for insert to eki_checkout with check (asked_by = 'customer' and exists (select 1 from couriers c where c.id = courier_id));
create policy shop_withdraws on delivery_jobs as restrictive for update to eki_tenant using (asked_by = 'shop' or status not in ('asked', 'accepted', 'collected'));
create policy customer_withdraws on delivery_jobs as restrictive for update to eki_checkout using (asked_by = 'customer');
grant select, insert (store_id, order_id, courier_id, asked_by, fee_minor, dropoff, note), update (status, closed_at) on delivery_jobs to eki_tenant, eki_checkout;
grant update (dropoff, note) on delivery_jobs to eki_tenant;

create function check_job() returns trigger language plpgsql security definer set search_path = public as $$
declare o orders; practice boolean; person uuid; many integer; known text;
begin
  select * into o from orders where store_id = new.store_id and id = new.order_id;
  select demo into practice from stores where id = new.store_id;
  select user_id, name into person, known from couriers where id = new.courier_id;
  if practice then raise exception 'A practice shop cannot book a real person' using errcode = 'EK002'; end if;
  if o.rider_by is distinct from new.asked_by then raise exception 'This order is not delivered by a rider you book' using errcode = 'EK002'; end if;
  if o.status not in ('new', 'accepted', 'preparing', 'ready', 'sent') then raise exception 'This order is closed' using errcode = 'EK002'; end if;
  if person = o.buyer_id then raise exception 'Nobody delivers their own order' using errcode = 'EK002'; end if;
  -- One order cannot be used to ring everyone's phone.
  select count(*) into many from delivery_jobs where store_id = new.store_id and order_id = new.order_id;
  if many >= 10 then raise exception 'This order has asked enough people' using errcode = 'EK002'; end if;
  if new.asked_by = 'shop' then new.dropoff := left(concat_ws(', ', nullif(o.address, ''), nullif(o.area, '')), 400); end if;
  new.rider_name := known;
  if length(new.dropoff) < 5 then raise exception 'Say where it is going' using errcode = 'EK002'; end if;
  return new;
end $$;
revoke execute on function check_job() from public;
create trigger delivery_jobs_check before insert on delivery_jobs for each row execute function check_job();

-- Shops and customers can take back a request, and nothing else. Every other step belongs to the person delivering.
create function guard_job() returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('eki_tenant', 'eki_checkout') and new.status <> old.status and not (new.status = 'withdrawn' and old.status in ('asked', 'accepted')) then
    raise exception 'Only the person delivering can do that' using errcode = 'EK002';
  end if;
  return new;
end $$;
revoke execute on function guard_job() from public;
create trigger delivery_jobs_guard before update on delivery_jobs for each row execute function guard_job();

-- When an order closes, so does its delivery.
create function close_jobs() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update delivery_jobs set closed_at = now(), status = case when new.status = 'completed' and status <> 'asked' then 'delivered' else 'withdrawn' end
    where store_id = new.store_id and order_id = new.id and status in ('asked', 'accepted', 'collected');
  return null;
end $$;
revoke execute on function close_jobs() from public;
create trigger orders_close_jobs after update of status on orders for each row when (new.status <> old.status and new.status in ('completed', 'cancelled', 'expired')) execute function close_jobs();

-- Everything someone who delivers may know about their jobs. Before they accept: the shop, the area and the fee. While the job
-- is theirs: the address and who to call. Afterwards, no customer's details at all.
create function courier_jobs() returns table (id uuid, status text, asked_by text, fee_minor bigint, currency text, country text, note text, number integer, items text,
    shop text, shop_phone text, collect_from text, collect_note text, going_to text, customer text, customer_phone text,
    order_status text, paid boolean, to_pay_minor bigint, method text, asked_at timestamptz, closed_at timestamptz)
  language sql stable security definer set search_path = public as $$
  select j.id, j.status, j.asked_by, j.fee_minor, o.currency::text, s.country::text, j.note, o.number,
    (select string_agg(l.quantity || ' x ' || l.name, ', ' order by l.name) from order_lines l where l.store_id = o.store_id and l.order_id = o.id),
    s.name, case when mine.held then p.phone else '' end, concat_ws(', ', nullif(p.address, ''), nullif(p.city, ''), nullif(p.region, '')),
    case when mine.held then coalesce(t.pickup_note, '') else '' end,
    case when mine.held then j.dropoff when j.status = 'asked' then coalesce(nullif(o.area, ''), 'You see the address once you accept') else '' end,
    case when mine.held then o.name else '' end, case when mine.held then o.phone else '' end,
    o.status, o.payment = 'paid' or o.total_minor = 0, o.total_minor, o.method, j.asked_at, j.closed_at
  from delivery_jobs j join couriers c on c.id = j.courier_id join orders o on o.store_id = j.store_id and o.id = j.order_id
    join stores s on s.id = j.store_id join store_profiles p on p.store_id = j.store_id left join store_settings t on t.store_id = j.store_id
    cross join lateral (select j.status in ('accepted', 'collected') and c.status <> 'refused' as held) mine
  where c.user_id = current_person() and j.status <> 'withdrawn' order by j.asked_at desc limit 100 $$;

-- One step on a job, by the person it was given to. Answers 'ok', or the word for why not.
create function courier_step(job uuid, step text) returns text language plpgsql security definer set search_path = public as $$
declare j delivery_jobs; o orders; c couriers; free boolean;
begin
  select * into c from couriers where user_id = current_person();
  select * into j from delivery_jobs where id = job and courier_id = c.id;
  if j.id is null then return 'gone'; end if;
  -- The order is locked before its job, as everywhere else.
  select * into o from orders where store_id = j.store_id and id = j.order_id for update;
  select * into j from delivery_jobs where store_id = j.store_id and id = j.id for update;
  if o.status not in ('new', 'accepted', 'preparing', 'ready', 'sent') then return 'gone'; end if;
  free := o.payment = 'paid' or o.total_minor = 0;
  -- Someone èki has stopped can only hand a job back.
  if c.status = 'refused' and step <> 'decline' then return 'waiting'; end if;
  if step = 'accept' and j.status = 'asked' then
    if c.status <> 'approved' then return 'waiting'; end if;
    update delivery_jobs set status = 'accepted', answered_at = now(), rider_name = c.name, rider_phone = c.phone, rider_vehicle = c.vehicle, rider_plate = c.plate where store_id = j.store_id and id = j.id;
    update orders set rider_name = c.name, rider_phone = c.phone where store_id = o.store_id and id = o.id;
    insert into notices (store_id, kind, text, order_id) values (o.store_id, 'order', c.name || ' will deliver order ' || o.number, o.id);
  elsif step = 'decline' and j.status in ('asked', 'accepted') then
    update delivery_jobs set status = 'declined', answered_at = now(), closed_at = now() where store_id = j.store_id and id = j.id;
    if j.status = 'accepted' then update orders set rider_name = '', rider_phone = '' where store_id = o.store_id and id = o.id; end if;
    insert into notices (store_id, kind, text, order_id) values (o.store_id, 'order', c.name || ' cannot deliver order ' || o.number, o.id);
  elsif step = 'collect' and j.status = 'accepted' then
    if o.status not in ('ready', 'sent') then return 'not_ready'; end if;
    if not free and o.method <> 'delivery' then return 'unpaid'; end if;
    update delivery_jobs set status = 'collected', collected_at = now() where store_id = j.store_id and id = j.id;
    insert into notices (store_id, kind, text, order_id) values (o.store_id, 'order', c.name || ' has collected order ' || o.number, o.id);
  elsif step = 'deliver' and j.status = 'collected' then
    -- Goods are paid for before they are handed over.
    if not free then return 'unpaid'; end if;
    update delivery_jobs set status = 'delivered', closed_at = now() where store_id = j.store_id and id = j.id;
    insert into notices (store_id, kind, text, order_id) values (o.store_id, 'order', c.name || ' has delivered order ' || o.number, o.id);
  else return 'changed';
  end if;
  return 'ok';
end $$;
-- Where to write to someone who has been asked. Only the part of the app that sends emails may ask.
create function job_contact(shop uuid, job uuid) returns table (email text, name text) language sql stable security definer set search_path = public as $$
  select u.email, c.name from delivery_jobs j join couriers c on c.id = j.courier_id join accounts."user" u on u.id = c.user_id where j.store_id = shop and j.id = job $$;
revoke execute on function job_contact(uuid, uuid) from public;
grant execute on function job_contact(uuid, uuid) to eki_checkout;
revoke execute on function courier_jobs(), courier_step(uuid, text) from public;
grant execute on function courier_jobs(), courier_step(uuid, text) to eki_account;
do $$ declare r text; begin
  foreach r in array array['anon', 'authenticated', 'service_role'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on couriers, delivery_jobs from %I', r);
      execute format('revoke all on function courier_jobs(), courier_step(uuid, text), job_contact(uuid, uuid), check_job(), guard_job(), close_jobs(), courier_changed() from %I', r);
    end if;
  end loop;
end $$;
