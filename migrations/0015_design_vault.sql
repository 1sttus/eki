-- The design vault. A layout is code. A design is a layout with a name, the trades it suits and, if wanted, its own
-- letters, corners and page colour, so èki's administrators can add and change designs without a new release.
create table designs (
  key text primary key check (key ~ '^[a-z0-9][a-z0-9-]{1,29}$'),
  layout text not null check (layout ~ '^[a-z]{3,20}$'),
  name text not null check (length(name) between 2 and 30),
  about text not null check (length(about) between 10 and 160),
  -- The kinds of shop it was made for. Empty means any.
  trades text[] not null default '{}',
  style jsonb not null default '{}' check (jsonb_typeof(style) = 'object'),
  -- Only published designs are offered. A shop already using one keeps it when it is taken out.
  published boolean not null default false,
  fresh boolean not null default false,
  sort smallint not null default 100,
  -- The one every new shop opens in is always on offer.
  constraint starting_design_stays check (key <> 'market' or published),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
insert into designs (key, layout, name, about, trades, published, fresh, sort)
select key, key, name, about, trades, true, key = 'market', sort from (values
  ('market', 'Market', 'Laid out like the èki homepage: search, sections, a big picture, price cuts, then everything you sell. For any shop.', '{}'::text[], 0),
  ('runway', 'Runway', 'Your caption in huge letters, running across the photo. For clothes and shoes.', '{fashion}', 10),
  ('grill', 'Grill', 'Half photo, half caption, then a chequerboard menu. For restaurants and street food.', '{food}', 20),
  ('oven', 'Oven', 'A tray of colourful cards sliding out of a cake box. For cakes, bread and small chops.', '{bakery}', 30),
  ('harvest', 'Harvest', 'Big, open and fast to shop, with every aisle as a list. For groceries and provisions.', '{groceries}', 40),
  ('signal', 'Signal', 'Your best product standing in front of a white stage. For phones, sound and gadgets.', '{electronics}', 50),
  ('remedy', 'Remedy', 'Coloured folders with tabs, so people find the right thing quickly. For pharmacies and health.', '{health}', 60),
  ('locket', 'Locket', 'One rich panel with a round window, and each piece in an arch. For jewellery, crafts and gifts.', '{crafts}', 70),
  ('depot', 'Depot', 'Your goods scattered around the caption, then a list of departments. For shops that sell everything.', '{general}', 80),
  ('glow', 'Glow', 'Opens on one full photo, with your products floating over it. For beauty, fashion and anything people want to touch.', '{beauty}', 90),
  ('lounge', 'Lounge', 'Your colour everywhere and big product cards to swipe through. For furniture, gifts and bold brands.', '{home}', 100),
  ('parlour', 'Parlour', 'A dark, dressed up opening with your caption across a tall photo. For furniture, fashion and beauty.', '{home,fashion,beauty}', 110),
  ('gallery', 'Gallery', 'Dark and quiet, one product filling the screen at a time. For art, jewellery and pieces made in small numbers.', '{crafts}', 120),
  ('atelier', 'Atelier', 'Tall photos, edge to edge, and very few words. For clothes, shoes and bags.', '{fashion}', 130),
  ('counter', 'Counter', 'A menu with photos and prices, one tap to add. For food, drinks and short lists.', '{food,bakery}', 140),
  ('aisle', 'Aisle', 'Search, sections and offers up front. For shops with a lot to sell.', '{groceries,electronics,general}', 150)
) as d (key, name, about, trades, sort);

alter table designs enable row level security;
alter table designs force row level security;
-- Names and layouts are no secret, and a shop may be using a design that is no longer offered.
create policy everyone on designs for select using (true);
create policy admin on designs to eki_admin using (true) with check (true);
grant select on designs to eki_public, eki_tenant, eki_checkout, eki_admin;
grant insert, update (layout, name, about, trades, style, published, fresh, sort, updated_at) on designs to eki_admin;

-- Every shop opens in the Market design. What it had before is written down, so any of them can go back.
update categories set suggested_template = 'market';
alter table stores no force row level security;
alter table audit_log no force row level security;
insert into audit_log (actor_kind, action, store_id, details)
  select 'system', 'design.moved', id, jsonb_build_object('from', template, 'to', 'market') from stores where template <> 'market';
update stores set template = 'market' where template <> 'market';
alter table stores add constraint stores_template_fkey foreign key (template) references designs (key);
alter table categories add constraint categories_template_fkey foreign key (suggested_template) references designs (key);
alter table audit_log force row level security;
alter table stores force row level security;

do $$ declare r text; begin
  foreach r in array array['anon','authenticated','service_role'] loop
    if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on designs from %I', r); end if;
  end loop;
end $$;
