-- Every shop can check out from its first day, services stand beside goods, and sellers can name their own kind of thing.

-- A new shop takes orders to collect and pay for in person until its owner says otherwise. With both off, checkout stayed
-- closed and buyers were left with WhatsApp alone, without the shop being told why.
alter table store_settings alter column pickup set default true, alter column pay_on_delivery set default true;
alter table store_settings no force row level security;
alter table delivery_areas no force row level security;
update store_settings s set pickup = true, pay_on_delivery = true
  where not (pickup or customer_rider or pay_transfer or pay_on_delivery or pay_online) and not exists (select 1 from delivery_areas a where a.store_id = s.store_id);
alter table store_settings force row level security;
alter table delivery_areas force row level security;

alter table kinds no force row level security;
insert into categories (key, name, suggested_template, sort) values ('services', 'Services', 'market', 11), ('other', 'Other', 'market', 12);
insert into kinds (department, key, name, words, sort)
select 'services', k, n, string_to_array(w, ', '), 100 + row_number() over () from (values
  ('graphic-design', 'Graphic design', 'graphic, logo, flyer, branding, brand identity, banner, poster, business card, illustration, design'),
  ('websites', 'Websites and apps', 'website, web design, app, software, landing page, hosting, online store'),
  ('make-up-artist', 'Make-up artists', 'make-up, makeup, bridal, gele, face beat, glam'),
  ('barber', 'Barbers', 'barber, haircut, beard, shave, fade, low cut, dye'),
  ('hair-styling', 'Hair styling', 'hair, braid, braiding, cornrow, weave, wig, frontal, locs, dreadlocks, retouching'),
  ('nails-and-spa', 'Nails, lashes and spa', 'nail, manicure, pedicure, lash, massage, spa, facial, waxing, brow'),
  ('cleaning-services', 'Cleaning', 'clean, cleaning, fumigation, janitor, post construction, housekeeping'),
  ('laundry', 'Laundry', 'laundry, dry cleaning, ironing, wash and fold'),
  ('tailoring', 'Tailoring', 'tailor, sewing, sew, alteration, fitting, amendment'),
  ('photography', 'Photos and video', 'photo, photography, photoshoot, video, videography, editing, headshot, drone'),
  ('events', 'Events and catering', 'event, catering, decoration, planner, mc, dj, usher, rental, party'),
  ('repairs', 'Repairs', 'repair, fix, screen replacement, servicing, mechanic, generator, phone repair'),
  ('home-services', 'Plumbing, electrical and building', 'plumbing, plumber, electrician, wiring, painting, carpentry, carpenter, tiling, installation, solar installation'),
  ('moving', 'Moving and delivery', 'moving, movers, relocation, dispatch, delivery, haulage, errand'),
  ('lessons', 'Lessons and training', 'lesson, tutor, tutoring, training, class, course, coaching, language'),
  ('fitness', 'Fitness', 'fitness, personal trainer, gym, workout, yoga, dance'),
  ('writing-and-business', 'Writing and business help', 'writing, cv, resume, copywriting, proofreading, translation, printing, accounting, bookkeeping, registration, consulting')
) as t(k, n, w);
alter table kinds force row level security;

alter table stores add column own_trade text not null default '' check (length(own_trade) <= 30);
grant select (own_trade) on stores to eki_public, eki_checkout;
grant insert (own_trade), update (own_trade) on stores to eki_tenant;

alter table products
  -- Where a service is done. Empty means this is goods.
  add column service_at text check (service_at in ('shop', 'customer', 'either', 'online')),
  -- A kind the seller named because none on the list fits.
  add column own_kind text not null default '' check (length(own_kind) <= 30),
  add check (own_kind = '' or kind is null),
  -- There is nothing on a shelf to count.
  add check (service_at is null or stock is null);

drop function guess_kind(text, text, text[], text);
-- As before, except that a service is only ever filed with services, and goods never are.
create function guess_kind(name text, section text, tags text[], trade text, service boolean) returns text
  language sql stable set search_path = public as $$
  with p as (select to_tsvector('english'::regconfig, name) as n, to_tsvector('english'::regconfig, split_part(name, ',', 1)) as h, to_tsvector('english'::regconfig, section) as s, to_tsvector('english'::regconfig, array_to_string(tags, ' ')) as t),
  f as (
    select k.key, k.department, k.sort, max(length(w)) as longest,
      sum(case when p.n @@ q then 2 else 0 end + case when p.s @@ q then 2 else 0 end + case when p.t @@ q then 1 else 0 end) as score,
      max((select max(u.at) from unnest(p.h) as l(lexeme, positions, weights), unnest(l.positions) as u(at) where p.h @@ q and l.lexeme = any(tsvector_to_array(to_tsvector('english'::regconfig, w))))) as at
    from kinds k cross join p cross join unnest(k.words) as w cross join lateral phraseto_tsquery('english'::regconfig, w) as q
    where (k.department = 'services') = service and numnode(q) > 0 and (p.n @@ q or p.s @@ q or p.t @@ q) group by 1, 2, 3)
  select key from f
  order by department = trade desc, score + case when at = max(at) over () then 2 else 0 end desc, longest desc, sort limit 1 $$;
revoke execute on function guess_kind(text, text, text[], text, boolean) from public;
grant execute on function guess_kind(text, text, text[], text, boolean) to eki_tenant;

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
  new.shown_kind := case when new.kind is not null then new.kind when new.own_kind <> '' or (trade = 'other' and own <> '') then null
    else guess_kind(new.name, new.section, new.tags, trade, new.service_at is not null) end;
  return new;
end $$;
revoke execute on function set_kind() from public;

alter table orders
  -- Set when everything in the order is a service: where it is done. Then nothing is packed, sent or collected.
  add column done_at text check (done_at in ('shop', 'customer', 'online')),
  -- The day and time the customer asked for. The shop agrees by accepting the order.
  add column booked_for date,
  add column booked_time text not null default '' check (booked_time = '' or booked_time ~ '^([01]\d|2[0-3]):[0-5]\d$'),
  add check (done_at is null or (rider_by is null and delivery_minor = 0));

drop function my_orders();
create function my_orders() returns table (key text, number integer, placed_at timestamptz, status text, payment text, method text, pickup boolean,
    total_minor bigint, refunded_minor bigint, currency text, store_name text, slug text, country text, items text, declined boolean, asked boolean, done_at text, booked_for date, booked_time text)
  language sql stable security definer set search_path = public as $$
  select o.key, o.number, o.placed_at, o.status, o.payment, o.method, o.pickup, o.total_minor, o.refunded_minor, o.currency::text, s.name, d.slug, s.country::text,
    (select string_agg(l.quantity || ' x ' || l.name, ', ' order by l.name) from order_lines l where l.store_id = o.store_id and l.order_id = o.id),
    o.declined, exists (select 1 from refund_requests r where r.store_id = o.store_id and r.order_id = o.id and r.status = 'open'), o.done_at, o.booked_for, o.booked_time
  from orders o join stores s on s.id = o.store_id left join store_domains d on d.store_id = o.store_id and d.is_primary
  where o.buyer_id = current_person() and o.source = 'online' order by o.placed_at desc limit 50 $$;
revoke execute on function my_orders() from public;
grant execute on function my_orders() to eki_account;

do $$ declare r text; begin
  foreach r in array array['anon','authenticated','service_role'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on function guess_kind(text, text, text[], text, boolean), set_kind(), my_orders() from %I', r);
    end if;
  end loop;
end $$;

-- The new trades are offered designs too: ones led by a photo for services, and the general ones for anything else.
alter table designs no force row level security;
update designs set trades = trades || '{services}'::text[] where key in ('parlour', 'gallery', 'runway');
update designs set trades = trades || '{other}'::text[] where key in ('depot', 'aisle');
alter table designs force row level security;
