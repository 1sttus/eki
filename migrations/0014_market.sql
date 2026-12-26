-- The market: what kind of thing each product is, and which shops EKI has let onto the market.

create table kinds (
  key text primary key,
  name text not null,
  department text not null references categories(key),
  -- Words that give it away in a product's name, section or tags.
  words text[] not null,
  sort smallint not null
);
insert into kinds (department, key, name, words, sort)
select d, k, n, string_to_array(w, ', '), row_number() over () from (values
  ('fashion', 'womens-clothing', 'Women''s clothing', 'dress, gown, blouse, skirt, women''s wear, ladies wear, bra, lingerie, jumpsuit, maxi, corset, bubu'),
  ('fashion', 'mens-clothing', 'Men''s clothing', 'shirt, trouser, suit, agbada, kaftan, senator, men''s wear, native wear, polo, jeans, tie, boxers'),
  ('fashion', 'shoes', 'Shoes', 'shoe, boot, sneaker, trainer, sandal, slipper, slides, heels, loafer, flats, palms'),
  ('fashion', 'bags', 'Bags', 'bag, tote, clutch, purse, wallet, backpack, handbag, luggage, suitcase'),
  ('fashion', 'jewellery', 'Jewellery and watches', 'jewellery, jewelry, ring, necklace, earring, hoops, bracelet, bangle, anklet, pendant, wristwatch, watch, beads'),
  ('fashion', 'fabrics', 'Fabrics', 'fabric, ankara, lace, aso oke, adire fabric, asoebi, cashmere, chiffon, george, yards'),
  ('fashion', 'childrens-clothing', 'Children''s clothing', 'children''s wear, kids wear, baby clothes, school uniform, romper, onesie'),
  ('beauty', 'skin-care', 'Skin care', 'serum, cream, lotion, moisturiser, moisturizer, sunscreen, cleanser, toner, face, scrub, shea butter, skin care, skincare'),
  ('beauty', 'hair', 'Hair and wigs', 'hair, wig, braid, shampoo, conditioner, weave, frontal, closure, attachment'),
  ('beauty', 'make-up', 'Make-up', 'make-up, makeup, lipstick, lip gloss, foundation, mascara, eyeliner, concealer, powder, lashes, nails'),
  ('beauty', 'perfume', 'Perfume', 'perfume, fragrance, cologne, body spray, body mist, oud, deodorant'),
  ('beauty', 'bath-and-body', 'Bath and body', 'soap, body wash, body oil, bath, shower gel, body'),
  ('food', 'meals', 'Meals', 'jollof, rice and, fried rice, soup, stew, meal, amala, pounded yam, burger, pizza, shawarma, pasta, grill, chicken, suya, lunch, dinner, breakfast'),
  ('food', 'small-chops', 'Snacks and small chops', 'small chops, puff puff, samosa, spring roll, snack, chin chin, popcorn, kilishi, plantain chips'),
  ('food', 'drinks', 'Drinks', 'drink, juice, smoothie, zobo, coffee, tea, water, wine, milkshake, kunu, cocktail'),
  ('bakery', 'cakes', 'Cakes', 'cake, cupcake, birthday cake, wedding cake, foil cake, banana bread'),
  ('bakery', 'bread', 'Bread', 'bread, loaf, sourdough, baguette, rolls'),
  ('bakery', 'pastries', 'Pastries and biscuits', 'pastry, croissant, doughnut, donut, cookie, biscuit, meat pie, pie, tart, muffin, brownie'),
  ('groceries', 'fruit-and-vegetables', 'Fruit and vegetables', 'fruit, vegetable, tomato, onion, pepper, orange, banana, pineapple, mango, apple, carrot, potato, yam, plantain, lettuce, avocado'),
  ('groceries', 'staples', 'Rice, grains and beans', 'rice, bean, garri, flour, semovita, oats, maize, millet, spaghetti, noodles, wheat'),
  ('groceries', 'oils-and-spices', 'Oils and spices', 'palm oil, vegetable oil, groundnut oil, olive oil, spice, seasoning, salt, honey, ogbono, egusi, curry, thyme'),
  ('groceries', 'meat-and-fish', 'Meat, fish and eggs', 'fish, meat, beef, goat, turkey, egg, crayfish, stockfish, prawn, frozen'),
  ('groceries', 'pantry', 'Packets and tins', 'milk, cereal, tin, canned, sugar, provisions, butter, jam'),
  ('electronics', 'phones', 'Phones and tablets', 'phone, smartphone, iphone, samsung, tecno, infinix, tablet, ipad'),
  ('electronics', 'computers', 'Computers', 'laptop, computer, macbook, monitor, keyboard, mouse, printer, hard drive, flash drive, ssd'),
  ('electronics', 'audio', 'Sound', 'headphone, earphone, earbud, airpods, speaker, microphone, soundbar, headset'),
  ('electronics', 'phone-accessories', 'Phone accessories', 'charger, power bank, case, screen guard, usb cable, cable, phone holder'),
  ('electronics', 'power', 'Power and solar', 'inverter, solar, generator, battery, stabiliser, stabilizer, rechargeable'),
  ('electronics', 'appliances', 'TVs and appliances', 'television, tv, fridge, freezer, fan, air conditioner, washing machine, blender, microwave, iron, kettle, camera, smart watch'),
  ('home', 'furniture', 'Furniture', 'sofa, chair, table, bed, daybed, stool, wardrobe, shelf, desk, furniture, cabinet, seating, bench'),
  ('home', 'kitchen', 'Kitchen and dining', 'pot, pan, cookware, plate, bowl, cup, mug, spoon, knife, drinking glasses, dinner set, jar, kitchen, cutlery, food flask, tray'),
  ('home', 'lighting', 'Lamps and lighting', 'lamp, light, chandelier, bulb, lantern, table lamp'),
  ('home', 'decor', 'Decoration', 'mirror, wall clock, clock, vase, plant pot, flower pot, rug, carpet, curtain, frame, candle, artificial flower, wallpaper, throw pillow'),
  ('home', 'bedding', 'Bedding and towels', 'bedsheet, bed sheet, duvet, pillow, mattress, blanket, towel'),
  ('home', 'cleaning', 'Cleaning and storage', 'detergent, bleach, mop, broom, bucket, storage box, laundry, dustbin'),
  ('health', 'vitamins', 'Vitamins and supplements', 'vitamin, supplement, omega, multivitamin, protein, herbal'),
  ('health', 'personal-care', 'Personal care', 'toothpaste, toothbrush, sanitary pad, tissue, razor, sanitiser, sanitizer'),
  ('health', 'first-aid', 'First aid and devices', 'first aid, bandage, thermometer, plaster, blood pressure, glucose, face mask, gloves'),
  ('crafts', 'art', 'Paintings and prints', 'painting, print, canvas art, drawing, portrait, poster, sculpture'),
  ('crafts', 'handmade', 'Handmade gifts', 'handmade, crochet, knitted, beaded, woven, basket, macrame, pottery, gift box'),
  ('crafts', 'craft-supplies', 'Craft supplies', 'yarn, paint brush, acrylic paint, resin, thread, needle, sewing'),
  ('general', 'baby', 'Baby and toys', 'baby, toy, doll, diaper, nappy, stroller, feeding bottle, puzzle'),
  ('general', 'books', 'Books and stationery', 'book, notebook, pen, pencil, journal, stationery, planner, bible'),
  ('general', 'sports', 'Sports and fitness', 'football, gym, dumbbell, yoga, jersey, sport, fitness, skipping rope'),
  ('general', 'car', 'Car and tools', 'car, tyre, motor, drill, hammer, tool, engine oil, seat cover')
) as t(d, k, n, w);
create index on kinds (department);
alter table kinds enable row level security;
alter table kinds force row level security;
create policy everyone on kinds for select using (true);
grant select on kinds to eki_public, eki_tenant, eki_admin;

-- The best match for a product's own words. Kinds from the shop's own trade win, so an orange bag in a fashion shop is a bag.
-- The last word before any comma counts extra, because an ankara dress is a dress and a phone case is a case.
create function guess_kind(name text, section text, tags text[], trade text) returns text
  language sql stable set search_path = public as $$
  with p as (select to_tsvector('english'::regconfig, name) as n, to_tsvector('english'::regconfig, split_part(name, ',', 1)) as h, to_tsvector('english'::regconfig, section) as s, to_tsvector('english'::regconfig, array_to_string(tags, ' ')) as t),
  -- In "Ankara wrap dress XL" both Ankara and dress say something. The one that comes later is usually the thing itself.
  f as (
    select k.key, k.department, k.sort, max(length(w)) as longest,
      sum(case when p.n @@ q then 2 else 0 end + case when p.s @@ q then 2 else 0 end + case when p.t @@ q then 1 else 0 end) as score,
      max((select max(u.at) from unnest(p.h) as l(lexeme, positions, weights), unnest(l.positions) as u(at) where p.h @@ q and l.lexeme = any(tsvector_to_array(to_tsvector('english'::regconfig, w))))) as at
    from kinds k cross join p cross join unnest(k.words) as w cross join lateral phraseto_tsquery('english'::regconfig, w) as q
    where numnode(q) > 0 and (p.n @@ q or p.s @@ q or p.t @@ q) group by 1, 2, 3)
  select key from f
  order by department = trade desc, score + case when at = max(at) over () then 2 else 0 end desc, longest desc, sort limit 1 $$;
revoke execute on function guess_kind(text, text, text[], text) from public;
grant execute on function guess_kind(text, text, text[], text) to eki_tenant;

alter table products
  -- What the seller chose, or empty to let EKI choose.
  add column kind text references kinds(key),
  -- Where it is shown: the seller's choice, or EKI's.
  add column shown_kind text references kinds(key);
create index on products (kind);
create index on products (shown_kind) where deleted_at is null and not hidden;

create function set_kind() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' and (new.name, new.section, new.tags, new.kind) is not distinct from (old.name, old.section, old.tags, old.kind) then
    new.shown_kind := old.shown_kind;
  else
    new.shown_kind := coalesce(new.kind, guess_kind(new.name, new.section, new.tags, (select category from stores where id = new.store_id)));
  end if;
  return new;
end $$;
revoke execute on function set_kind() from public;

-- A shop is on the market only while EKI has approved it and its subscription lasts. Its own address works either way.
create table market_listings (
  store_id uuid primary key references stores(id) on delete cascade,
  asked_at timestamptz not null default now(),
  decided_at timestamptz,
  approved boolean not null default false,
  -- The last day paid for. Empty means no end date.
  paid_until date,
  -- How the subscription was paid. Only administrators see it.
  payment_note text not null default '' check (length(payment_note) <= 200),
  reason text not null default '' check (length(reason) <= 300)
);

-- What is already there: file every product, and keep the shops people can see now on the market.
alter table stores no force row level security;
alter table products no force row level security;
update products p set shown_kind = guess_kind(p.name, p.section, p.tags, s.category) from stores s where s.id = p.store_id;
insert into market_listings (store_id, decided_at, approved, payment_note)
  select id, now(), true, 'On the market before subscriptions began' from stores where published_at is not null;
alter table stores force row level security;
alter table products force row level security;
create trigger set_kind before insert or update on products for each row execute function set_kind();

alter table market_listings enable row level security;
alter table market_listings force row level security;
create policy tenant on market_listings to eki_tenant using (store_id = current_store()) with check (store_id = current_store());
grant select (store_id, asked_at, decided_at, approved, paid_until, reason), insert (store_id), update (asked_at) on market_listings to eki_tenant;
create policy admin on market_listings to eki_admin using (true) with check (true);
grant select, insert, update (decided_at, approved, paid_until, payment_note, reason) on market_listings to eki_admin;
create policy listed on market_listings for select to eki_public using (approved and (paid_until is null or paid_until >= current_date));
grant select (store_id) on market_listings to eki_public;

do $$ declare r text; begin
  foreach r in array array['anon','authenticated','service_role'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on kinds, market_listings from %I', r);
      execute format('revoke all on function guess_kind(text, text, text[], text), set_kind() from %I', r);
    end if;
  end loop;
end $$;
