-- Fills in the practice shops, and sample products for one real shop. Safe to run twice: whatever is there already is left alone.
-- Needs seed_images (name, bytes, width, height) and seed_input (owner, shops, real_slug, real_products).
do $seed$
declare
  i record; s jsonb; p jsonb; z text; sid uuid; pid uuid; img uuid; n int; todo jsonb;
begin
  select * into strict i from seed_input;
  todo := i.shops;
  if i.real_slug is not null then todo := todo || jsonb_build_array(jsonb_build_object('real', true, 'slug', i.real_slug, 'products', i.real_products)); end if;
  for s in select * from jsonb_array_elements(todo) loop
    select store_id into sid from store_domains where slug = s->>'slug';
    if s->>'real' is null then
      continue when sid is not null;
      sid := gen_random_uuid();
      insert into stores (id, name, category, country, currency, template, setup_step, created_by, published_at, demo)
        values (sid, s->>'name', s->>'category', 'NG', 'NGN', s->>'template', 7, i.owner, now(), true);
      insert into store_profiles (store_id, headline, description, color, city, region, delivery)
        values (sid, s->>'headline', s->>'description', s->>'color', 'Lagos', 'Lagos', coalesce(s->>'about', 'This is a demo shop, so nothing is delivered. The prices show how delivery areas work.'));
      insert into store_settings (store_id, pickup, pickup_note, customer_rider, pay_transfer, pay_on_delivery, bank_name, bank_account_number, bank_account_name)
        values (sid, true, 'Demo shop. There is nothing to collect.', true, true, true, 'èki Test Bank', '0000000000', 'DEMO - DO NOT PAY');
      if s->>'category' = 'services' then
        -- Monday to Saturday, nine to six. Two people work here, and one can travel.
        update store_profiles set hours = '[["09:00","18:00"],["09:00","18:00"],["09:00","18:00"],["09:00","18:00"],["09:00","18:00"],["09:00","18:00"],null]' where store_id = sid;
        update store_settings set chairs = 2, visit_fee_minor = 500000, visit_places = 'Lagos', diary_saved_at = now() where store_id = sid;
      else
        insert into delivery_areas (id, store_id, name, fee_minor, note, sort) values
          (gen_random_uuid(), sid, 'Lagos', 250000, 'One to two days.', 0), (gen_random_uuid(), sid, 'Other states', 500000, 'Three to five days.', 1);
      end if;
      insert into store_domains (store_id, slug, is_primary) values (sid, s->>'slug', true);
      insert into store_members (store_id, user_id, role) values (sid, i.owner, 'owner');
      insert into market_listings (store_id, decided_at, approved, payment_note) values (sid, now(), true, 'Demo shop');
    else
      continue when sid is null or exists (select 1 from products where store_id = sid);
    end if;
    n := 0;
    for p in select * from jsonb_array_elements(s->'products') loop
      img := gen_random_uuid(); pid := gen_random_uuid();
      insert into assets (id, store_id, kind, mime, width, height, bytes) select img, sid, 'product', 'image/webp', width, height, bytes from seed_images where name = p->>0;
      if not found then raise exception 'No picture called %', p->>0; end if;
      insert into products (id, store_id, name, section, description, price_minor, was_price_minor, tags, currency, stock, image_id, featured, options, service_at, style, minutes, questions, created_at)
        values (pid, sid, p->>1, p->>2, p->>3 || case when s->>'real' is null then '' else E'\n\nSample product. Replace the details with your own.' end,
          (p->>4)::bigint * 100, (p->>5)::bigint * 100, array(select jsonb_array_elements_text(p->6)), 'NGN', case when s ? 'sizes' or p->>7 is not null then null else 4 + (n * 5) % 13 end, img, n < 2,
          case when s ? 'sizes' then array['Size'] when p->9 ? 'packs' then array['Package'] when jsonb_typeof(p->8) = 'array' then array['Choice'] else '{}' end, p->>7,
          p->9->>'style', (p->9->>'minutes')::smallint, coalesce((select array_agg(q) from jsonb_array_elements_text(p->9->'questions') q), '{}'), now() - n * interval '7 minutes');
      insert into product_photos (id, store_id, product_id, asset_id) values (gen_random_uuid(), sid, pid, img);
      if s ? 'sizes' then
        insert into product_variants (id, store_id, product_id, choices, stock, sort)
          select gen_random_uuid(), sid, pid, array[v], 2 + ((k + n) % 5)::int, k::int from jsonb_array_elements_text(s->'sizes') with ordinality as t(v, k);
      end if;
      if p->9 ? 'packs' then
        insert into product_variants (id, store_id, product_id, choices, price_minor, minutes, days, revisions, photos, includes, sort)
          select gen_random_uuid(), sid, pid, array[v->>'name'], (v->>'price')::bigint * 100, (v->>'minutes')::smallint, (v->>'days')::smallint, (v->>'revisions')::smallint, (v->>'photos')::smallint, array(select jsonb_array_elements_text(v->'includes')), k::int
          from jsonb_array_elements(p->9->'packs') with ordinality as t(v, k);
      elsif jsonb_typeof(p->8) = 'array' then
        insert into product_variants (id, store_id, product_id, choices, price_minor, minutes, sort)
          select gen_random_uuid(), sid, pid, array[v->>0], (v->>1)::bigint * 100, (v->>2)::smallint, k::int from jsonb_array_elements(p->8) with ordinality as t(v, k);
      end if;
      n := n + 1;
    end loop;
  end loop;
end $seed$;
