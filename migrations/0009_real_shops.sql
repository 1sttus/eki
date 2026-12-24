-- Several photos for each product, sale prices, sections, and the words and cover photo a shop page needs.
alter table assets drop constraint assets_kind_check;
alter table assets add constraint assets_kind_check check (kind in ('logo','product','cover','cutout'));

alter table products
  add column was_price_minor bigint check (was_price_minor > price_minor),
  add column section text not null default '' check (length(section) <= 40),
  add column featured boolean not null default false;

alter table store_profiles
  add column cover_id uuid,
  add column announcement text not null default '' check (length(announcement) <= 90),
  add column delivery text not null default '' check (length(delivery) <= 400),
  add column returns text not null default '' check (length(returns) <= 400),
  add column instagram text not null default '' check (instagram ~ '^[a-z0-9._]{0,30}$'),
  add foreign key (store_id, cover_id) references assets (store_id, id);

create table product_photos (
  id uuid not null,
  store_id uuid not null references stores(id),
  product_id uuid not null,
  asset_id uuid not null,
  -- The seller's own photo, kept when asset_id is a studio version of it.
  original_id uuid,
  -- The product on its own, cut out of the background. Reused each time the seller tries another backdrop.
  cutout_id uuid,
  scene text check (scene ~ '^[a-z]{1,20}$'),
  sort smallint not null default 0,
  created_at timestamptz not null default now(),
  primary key (store_id, id),
  foreign key (store_id, product_id) references products (store_id, id),
  foreign key (store_id, asset_id) references assets (store_id, id),
  foreign key (store_id, original_id) references assets (store_id, id),
  foreign key (store_id, cutout_id) references assets (store_id, id)
);
create index on product_photos (store_id, product_id, sort);

-- Products that already have a photo. The owner is subject to the row rules too, so lift them for this one read.
alter table products no force row level security;
insert into product_photos (id, store_id, product_id, asset_id)
  select gen_random_uuid(), store_id, id, image_id from products where image_id is not null and deleted_at is null;
alter table products force row level security;

alter table product_photos enable row level security;
alter table product_photos force row level security;
create policy tenant on product_photos to eki_tenant using (store_id = current_store()) with check (store_id = current_store());
grant select, insert, update, delete on product_photos to eki_tenant;
create policy published on product_photos for select to eki_public
  using (exists (select 1 from products p where p.store_id = product_photos.store_id and p.id = product_photos.product_id));
-- Visitors get the photo on show. That an original or a cut-out exists stays with the seller.
grant select (store_id, product_id, asset_id, sort) on product_photos to eki_public;

-- A visitor could already read any picture of an open shop by its id. Limit that to pictures on show.
drop policy published on assets;
create policy published on assets for select to eki_public using (
  exists (select 1 from product_photos f where f.store_id = assets.store_id and f.asset_id = assets.id)
  or exists (select 1 from store_profiles s where s.store_id = assets.store_id and assets.id in (s.logo_id, s.cover_id))
);
create index on product_photos (store_id, asset_id);
