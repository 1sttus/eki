import { sql } from "drizzle-orm";
import { shopLabel } from "@/lib/shop-url";
import { cache } from "react";
import { asPublic } from "@/db/client";
import { formatMoney } from "@/lib/money";
import { productPath } from "@/modules/storefront/parts";

/** A product as it shows outside its shop. */
export interface Goods {
  id: string; name: string; section: string; about: string; tags: string[];
  price: string; lowMinor: number; currency: string; was: string | null; off: number; left: number | null; soldOut: boolean;
  href: string; image: string | null; shop: string; shopHref: string; category: string; kind: string | null; demo: boolean;
  /** What a tap on "add" needs. A product with sizes or colours has to be opened first. */
  store: string; stock: number | null; choose: boolean;
  service: boolean;
}
interface Row extends Record<string, unknown> {
  id: string; name: string; section: string; description: string; tags: string[]; low: string; high: string; was: string | null; currency: string; stock: number | null; image_id: string | null;
  store_id: string; choose: boolean; service: boolean; shop: string; slug: string; demo: boolean; category: string; kind: string | null; decimals: number; locale: string;
}

/** Shops open on the main address, so the marketplace links and pictures need no other domain. */
const shopPath = (slug: string) => `/shop/${slug}`;
const picture = (slug: string, id: string) => `${shopPath(slug)}/media/${id}?w=480`;

const toGoods = (r: Row): Goods => {
  const money = (minor: number) => formatMoney(minor, r.currency, r.decimals, r.locale);
  const low = Number(r.low), one = low === Number(r.high), was = one && r.was && Number(r.was) > low ? Number(r.was) : null;
  return {
    id: r.id, name: r.name, section: r.section, about: r.description, tags: r.tags, price: one ? money(low) : `From ${money(low)}`, lowMinor: low, currency: r.currency,
    was: was === null ? null : money(was), off: was ? Math.floor((1 - low / was) * 100) : 0, left: r.stock !== null && r.stock > 0 && r.stock <= 5 ? r.stock : null, soldOut: r.stock === 0,
    href: shopPath(r.slug) + productPath(r), image: r.image_id && picture(r.slug, r.image_id), shop: r.shop, shopHref: shopPath(r.slug), category: r.category, kind: r.kind, demo: r.demo, store: r.store_id, stock: r.stock, choose: r.choose, service: r.service,
  };
};
// The database shows this role only open shops, products on sale, and places on the market that are approved and paid for.
// A product is filed by its own kind, so a shop that sells bags and lamps has goods in two departments.
const goods = sql`select p.id, p.name, p.section, p.description, p.tags, p.currency, p.stock, p.image_id, p.was_price_minor as was, p.created_at,
    coalesce(v.low, p.price_minor) as low, coalesce(v.high, p.price_minor) as high, v.low is not null as choose,
    s.id as store_id, s.name as shop, s.demo, d.slug, c.key as category_key, c.name as category, coalesce(k.key, 'own:' || lower(o.name)) as kind_key, coalesce(k.name, o.name) as kind, p.service_at is not null as service, n.currency_decimals as decimals, n.locale,
    p.words || setweight(to_tsvector('english', s.name || ' ' || c.name || ' ' || coalesce(k.name, o.name, '')), 'B') as words
  from products p join stores s on s.id = p.store_id join market_listings m on m.store_id = s.id join store_domains d on d.store_id = s.id and d.is_primary
    left join kinds k on k.key = p.shown_kind
    -- With no kind on the list, what the seller called it: on the product, or for the whole shop.
    cross join lateral (select case when k.key is null then coalesce(nullif(p.own_kind, ''), case when s.category = 'other' or p.service_at is not null then nullif(s.own_trade, '') end) end as name) o
    join categories c on c.key = case when k.key is not null then k.department when p.service_at is not null then 'services' when o.name is not null or s.category = 'services' then 'other' else s.category end join countries n on n.code = s.country
    left join lateral (select min(coalesce(x.price_minor, p.price_minor)) as low, max(coalesce(x.price_minor, p.price_minor)) as high
      from product_variants x where x.store_id = p.store_id and x.product_id = p.id) v on true`;

export const sorts = { best: "Best match", new: "Newest", low: "Lowest price", high: "Highest price" } as const;
export type Sort = keyof typeof sorts;
export interface Search {
  q?: string; category?: string; kind?: string; minMinor?: number | null; maxMinor?: number | null;
  /** Only goods with a price cut, or only goods that are not sold out. */
  offer?: boolean; ready?: boolean;
  sort?: Sort; limit?: number; page?: number;
}
export interface Aisle { key: string; name: string; count: number; image: string | null; kinds: { key: string; name: string; count: number; image: string | null }[] }
const wordsIn = (q: string) => [...new Set(q.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 1))].slice(0, 10);

/** Finds goods across the market. Looks for all the words first, and settles for any of them when nothing has them all. */
export async function searchGoods({ q = "", category = "", kind = "", minMinor = null, maxMinor = null, offer = false, ready = false, sort = "best", limit = 48, page = 1 }: Search): Promise<{ goods: Goods[]; close: boolean; total: number }> {
  const words = wordsIn(q);
  if (q.trim() && !words.length) return { goods: [], close: false, total: 0 };
  const find = (join: "&" | "|") => {
    // Only letters and numbers are left in each word, so none can be read as part of the query language.
    const query = sql`to_tsquery('english', ${words.map((w) => `${w}:*`).join(` ${join} `)})`;
    const order = {
      best: words.length ? sql`ts_rank(words, ${query}) desc, demo, created_at desc` : sql`demo, nth, created_at desc`,
      new: sql`created_at desc`, low: sql`low, created_at desc`, high: sql`low desc, created_at desc`,
    }[sort];
    // With no words, shops take turns, so that one busy shop does not fill the first page.
    return asPublic(async (tx) => {
      const { rows } = await tx.execute<Row & { total: string }>(sql`select *, count(*) over () as total from (select g.*, row_number() over (partition by store_id order by created_at desc, id) as nth from (${goods}) g) r
        where (${category} = '' or category_key = ${category}) and (${kind} = '' or kind_key = ${kind})
          and (${minMinor}::bigint is null or low >= ${minMinor}::bigint) and (${maxMinor}::bigint is null or low <= ${maxMinor}::bigint)
          and (not ${offer} or (low = high and was > low)) and (not ${ready} or stock is distinct from 0) ${words.length ? sql`and words @@ ${query}` : sql``}
        order by stock is not distinct from 0, ${order}, id limit ${limit} offset ${(page - 1) * limit}`);
      return { goods: rows.map(toGoods), total: Number(rows[0]?.total ?? 0) };
    });
  };
  const all = await find("&");
  if (all.total || page > 1 || words.length < 2) return { ...all, close: false };
  return { ...(await find("|")), close: true };
}

/** Every department and kind that has something on the market, with how many and a picture of one of them. */
export const listAisles = cache(() =>
  asPublic(async (tx) => {
    const { rows } = await tx.execute<{ key: string; name: string; kind: string | null; kind_name: string | null; n: string; slug: string | null; image: string | null }>(sql`
      select g.category_key as key, g.category as name, g.kind_key as kind, min(g.kind) as kind_name, count(*) as n,
        (array_agg(g.slug order by g.demo, g.created_at desc) filter (where g.image_id is not null))[1] as slug, (array_agg(g.image_id::text order by g.demo, g.created_at desc) filter (where g.image_id is not null))[1] as image
      from (${goods}) g join categories c on c.key = g.category_key left join kinds k on k.key = g.kind_key group by 1, 2, 3, c.sort, k.sort order by c.sort, k.sort nulls last, 4`);
    const aisles = new Map<string, Aisle>();
    for (const r of rows) {
      const image = r.slug && r.image ? picture(r.slug, r.image) : null;
      const aisle = aisles.get(r.key) ?? { key: r.key, name: r.name, count: 0, image: null, kinds: [] };
      aisle.count += Number(r.n);
      aisle.image ??= image;
      if (r.kind) aisle.kinds.push({ key: r.kind, name: r.kind_name!, count: Number(r.n), image });
      aisles.set(r.key, aisle);
    }
    return [...aisles.values()];
  }),
);

/** The kinds sellers have named themselves, so that the next one can use the same words. */
export const namedKinds = async () => (await listAisles()).flatMap((a) => a.kinds.filter((k) => k.key.startsWith("own:")).map((k) => k.name));

export interface Stall { id: string; name: string; href: string; address: string; color: string; about: string; place: string; category: string; demo: boolean; logo: string | null; picture: string | null; images: { src: string; name: string }[] }
/** Every shop on the market, with its newest pictures. */
export const listStalls = (limit = 60, stocked = false) =>
  asPublic(async (tx) => {
    const { rows } = await tx.execute<{ id: string; name: string; slug: string; color: string; headline: string; description: string; city: string; region: string; category: string; demo: boolean; logo_id: string | null; cover_id: string | null; images: { id: string; name: string }[] | null }>(sql`
      select s.id, s.name, d.slug, f.color, f.headline, f.description, f.city, f.region, coalesce(nullif(s.own_trade, ''), c.name) as category, s.demo, f.logo_id, f.cover_id, x.images
      from stores s join market_listings m on m.store_id = s.id join store_domains d on d.store_id = s.id and d.is_primary join store_profiles f on f.store_id = s.id join categories c on c.key = s.category
      left join lateral (select json_agg(json_build_object('id', i.image_id, 'name', i.name)) as images from
        (select p.image_id, p.name from products p where p.store_id = s.id and p.image_id is not null order by p.featured desc, p.created_at desc limit 4) i) x on true
      where ${stocked} = false or x.images is not null
      order by s.demo, s.published_at desc limit ${limit}`);
    return rows.map((r): Stall => ({
      id: r.id, name: r.name, href: shopPath(r.slug), address: shopLabel(r.slug), color: r.color, about: r.headline || r.description.slice(0, 120), place: [...new Set([r.city, r.region])].filter(Boolean).join(", "), category: r.category, demo: r.demo,
      logo: r.logo_id && `${shopPath(r.slug)}/media/${r.logo_id}?w=480`, picture: r.cover_id && `${shopPath(r.slug)}/media/${r.cover_id}?w=960`, images: (r.images ?? []).map((i) => ({ src: picture(r.slug, i.id), name: i.name })),
    }));
  });

/** The currency prices are given in, until èki has shops in a second country and has to ask. */
export const mainCurrency = () =>
  asPublic(async (tx) => (await tx.execute<{ currency: string; decimals: number }>(sql`select s.currency::text as currency, n.currency_decimals as decimals from stores s join market_listings m on m.store_id = s.id join countries n on n.code = s.country
    group by 1, 2 order by count(*) desc limit 1`)).rows[0] ?? null);
