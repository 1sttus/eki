create function current_store() returns uuid language sql stable
  as $$ select nullif(current_setting('app.store_id', true), '')::uuid $$;
create function current_person() returns uuid language sql stable
  as $$ select nullif(current_setting('app.user_id', true), '')::uuid $$;

-- Reference data, so no country or category is fixed in code.
create table countries (
  code char(2) primary key,
  name text not null,
  currency char(3) not null,
  currency_decimals smallint not null default 2,
  locale text not null,
  dial_code text not null,
  timezone text not null,
  region_label text not null default 'State',
  active boolean not null default false
);
insert into countries values
  ('NG', 'Nigeria', 'NGN', 2, 'en-NG', '+234', 'Africa/Lagos', 'State', true),
  ('GH', 'Ghana', 'GHS', 2, 'en-GH', '+233', 'Africa/Accra', 'Region', false);

create table categories (
  key text primary key,
  name text not null,
  suggested_template text not null,
  sort smallint not null,
  active boolean not null default true
);
insert into categories (key, name, suggested_template, sort) values
  ('fashion', 'Fashion and clothing', 'atelier', 1),
  ('beauty', 'Beauty and cosmetics', 'atelier', 2),
  ('food', 'Restaurant and food', 'counter', 3),
  ('bakery', 'Cakes and bakery', 'counter', 4),
  ('groceries', 'Groceries and provisions', 'aisle', 5),
  ('electronics', 'Electronics and gadgets', 'aisle', 6),
  ('home', 'Home and furniture', 'atelier', 7),
  ('health', 'Health and pharmacy', 'aisle', 8),
  ('crafts', 'Arts and crafts', 'atelier', 9),
  ('general', 'General merchandise', 'aisle', 10);

create table reserved_slugs (slug text primary key);
insert into reserved_slugs select unnest(array[
  'www','app','admin','api','auth','mail','email','smtp','imap','pop','ftp','ns','ns1','ns2','mx','cdn','static',
  'assets','media','images','img','files','docs','help','support','status','blog','news','about','careers','jobs',
  'legal','terms','privacy','security','login','signin','signup','register','account','accounts','billing','pay',
  'payment','payments','checkout','cart','order','orders','shop','shops','store','stores','mall','market',
  'marketplace','rider','riders','dispatch','delivery','ads','adverts','dashboard','console','root','system',
  'eki','ekistore','eki-store','eki-support','eki-pay','official','verify','verified','webhook','webhooks',
  'test','testing','staging','dev','demo','preview','sandbox','localhost','wpad','autodiscover','autoconfig'
]);

create table stores (
  id uuid primary key,
  name text not null default '' check (length(name) <= 60),
  category text not null references categories(key),
  country char(2) not null references countries(code),
  currency char(3) not null,
  template text not null,
  setup_step smallint not null default 2 check (setup_step between 1 and 7),
  created_by uuid not null references accounts."user"("id"),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  suspended_at timestamptz,
  suspended_reason text
);
create index on stores (created_at desc);

create table store_profiles (
  store_id uuid primary key references stores(id),
  description text not null default '' check (length(description) <= 500),
  headline text not null default '' check (length(headline) <= 90),
  phone text not null default '',
  email text not null default '',
  address text not null default '' check (length(address) <= 200),
  city text not null default '',
  region text not null default '',
  color text not null default '#1D2FB8' check (color ~ '^#[0-9A-F]{6}$'),
  logo_id uuid,
  updated_at timestamptz not null default now()
);

create table store_domains (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id),
  slug text not null unique check (slug ~ '^[a-z0-9]([a-z0-9-]{1,38})[a-z0-9]$'),
  is_primary boolean not null default true,
  -- Set on an old address after a change. It redirects until then.
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index store_domains_one_primary on store_domains (store_id) where is_primary;
create function refuse_reserved_slug() returns trigger language plpgsql security definer set search_path = public
as $$ begin
  if exists (select 1 from reserved_slugs r where r.slug = new.slug) then
    raise exception 'reserved address' using errcode = 'check_violation', constraint = 'slug_reserved';
  end if;
  return new;
end $$;
create trigger store_domains_reserved before insert or update of slug on store_domains
  for each row execute function refuse_reserved_slug();

create table store_members (
  store_id uuid not null references stores(id),
  user_id uuid not null references accounts."user"("id"),
  role text not null check (role in ('owner','administrator','sales_manager','inventory_manager','order_manager')),
  created_at timestamptz not null default now(),
  primary key (store_id, user_id)
);
create index on store_members (user_id);
create unique index store_members_one_owner on store_members (store_id) where role = 'owner';

create table assets (
  id uuid not null,
  store_id uuid not null references stores(id),
  kind text not null check (kind in ('logo','product')),
  mime text not null,
  width integer not null,
  height integer not null,
  bytes bytea not null check (octet_length(bytes) <= 1500000),
  created_at timestamptz not null default now(),
  primary key (store_id, id)
);
create unique index on assets (id);
alter table store_profiles add foreign key (store_id, logo_id) references assets (store_id, id);

create table products (
  id uuid not null,
  store_id uuid not null references stores(id),
  name text not null check (length(name) between 1 and 120),
  description text not null default '' check (length(description) <= 1000),
  price_minor bigint not null check (price_minor >= 0),
  currency char(3) not null,
  stock integer check (stock >= 0),
  image_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (store_id, id),
  foreign key (store_id, image_id) references assets (store_id, id)
);
create index on products (store_id, created_at desc) where deleted_at is null;

create table platform_admins (
  user_id uuid primary key references accounts."user"("id"),
  created_at timestamptz not null default now()
);

create table audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid,
  actor_kind text not null check (actor_kind in ('store','admin','system')),
  action text not null,
  store_id uuid,
  details jsonb not null default '{}'
);
create index on audit_log (at desc);
create index on audit_log (store_id, at desc);
