-- A limit on wrong discount codes, and indexes for links between tables that had none.

-- Codes one person has tried lately, by a scrambled code for that person. Rows go once they are an hour old.
create table code_tries (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  who text not null
);
create index on code_tries (who, at);
create index on code_tries (at);
alter table code_tries enable row level security;
alter table code_tries force row level security;
do $$ begin
  execute format('create policy owner_functions on code_tries to %I using (true) with check (true)', current_user);
end $$;

-- Counts one try before the code is looked at. Null means this person has been wrong too often.
create function code_turn(person text, an_hour integer) returns bigint
  language plpgsql security definer set search_path = public as $$
declare turn bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended('code_turn ' || person, 0));
  delete from code_tries where at < now() - interval '1 hour';
  if (select count(*) from code_tries where who = person) >= an_hour then return null; end if;
  insert into code_tries (who) values (person) returning id into turn;
  return turn;
end $$;
-- Takes a try off again when the code was good.
create function code_was_fine(turn bigint, person text) returns void
  language sql security definer set search_path = public as $$ delete from code_tries where id = turn and who = person $$;
revoke execute on function code_turn(text, integer), code_was_fine(bigint, text) from public;
grant execute on function code_turn(text, integer), code_was_fine(bigint, text) to eki_checkout;

create index on stores (category);
create index on stores (country);
create index on stores (created_by);
create index on store_domains (store_id);
create index on store_profiles (store_id, logo_id);
create index on store_profiles (store_id, cover_id);
create index on products (store_id, image_id);
create index on product_photos (store_id, original_id);
create index on product_photos (store_id, cutout_id);
create index on orders (store_id, discount_id);
create index on order_lines (store_id, variant_id);
create index on stock_moves (store_id, variant_id);
create index on stock_moves (store_id, order_id);
create index on refunds (store_id, payment_id);
create index on notices (store_id, order_id);
create index on notices (store_id, product_id);

do $$ declare r text; begin
  foreach r in array array['anon','authenticated','service_role'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on code_tries from %I', r);
      execute format('revoke all on all sequences in schema public from %I', r);
      execute format('revoke all on function code_turn(text, integer), code_was_fine(bigint, text) from %I', r);
    end if;
  end loop;
end $$;
