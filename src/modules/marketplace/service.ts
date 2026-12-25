import { sql, type SQL } from "drizzle-orm";
import { asPublic, type Tx } from "@/db/client";
import { formatMoney } from "@/lib/money";
import { productPath } from "@/modules/storefront/parts";

/** A product as it shows outside its shop. */
export interface Goods {
  id: string; name: string; section: string; about: string; tags: string[];
  price: string; lowMinor: number; currency: string; was: string | null; soldOut: boolean;
  href: string; image: string | null; shop: string; shopHref: string; category: string; demo: boolean;
}
interface Row extends Record<string, unknown> {
  id: string; name: string; section: string; description: string; tags: string[]; low: string; high: string; was: string | null; currency: string; stock: number | null; image_id: string | null;
  shop: string; slug: string; demo: boolean; category: string; decimals: number; locale: string;
}

/** Shops open on the main address, so the marketplace links and pictures need no other domain. */
const shopPath = (slug: string) => `/shop/${slug}`;
const picture = (slug: string, id: string) => `${shopPath(slug)}/media/${id}?w=480`;

const toGoods = (r: Row): Goods => {
  const money = (minor: number) => formatMoney(minor, r.currency, r.decimals, r.locale);
  const low = Number(r.low), one = low === Number(r.high);
  return {
    id: r.id, name: r.name, section: r.section, about: r.description, tags: r.tags, price: one ? money(low) : `From ${money(low)}`, lowMinor: low, currency: r.currency,
    was: one && r.was && Number(r.was) > low ? money(Number(r.was)) : null, soldOut: r.stock === 0,
    href: shopPath(r.slug) + productPath(r), image: r.image_id && picture(r.slug, r.image_id), shop: r.shop, shopHref: shopPath(r.slug), category: r.category, demo: r.demo,
  };
};
// The database shows this role only open shops and products on sale.
const goods = sql`select p.id, p.name, p.section, p.description, p.tags, p.currency, p.stock, p.image_id, p.was_price_minor as was, p.created_at,
    coalesce(v.low, p.price_minor) as low, coalesce(v.high, p.price_minor) as high,
    s.id as store_id, s.name as shop, s.demo, d.slug, c.key as category_key, c.name as category, n.currency_decimals as decimals, n.locale,
    p.words || setweight(to_tsvector('english', s.name || ' ' || c.name), 'B') as words
  from products p join stores s on s.id = p.store_id join store_domains d on d.store_id = s.id and d.is_primary
    join categories c on c.key = s.category join countries n on n.code = s.country
    left join lateral (select min(coalesce(x.price_minor, p.price_minor)) as low, max(coalesce(x.price_minor, p.price_minor)) as high
      from product_variants x where x.store_id = p.store_id and x.product_id = p.id) v on true`;
const run = async (tx: Tx, query: SQL) => (await tx.execute<Row>(query)).rows.map(toGoods);

/** The newest things on sale, a few from each shop so that one busy shop does not fill the page. Practice shops come last. */
export const newestGoods = (limit = 20, each = 4) =>
  asPublic((tx) => run(tx, sql`select * from (select g.*, row_number() over (partition by store_id order by created_at desc, id) as nth from (${goods}) g where stock is distinct from 0) r
    where nth <= ${each} order by demo, nth, created_at desc limit ${limit}`));

export interface Search { q?: string; category?: string; maxMinor?: number | null; limit?: number }
const wordsIn = (q: string) => [...new Set(q.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 1))].slice(0, 10);

/** Finds goods across every open shop. Looks for all the words first, and settles for any of them when nothing has them all. */
export async function searchGoods({ q = "", category = "", maxMinor = null, limit = 48 }: Search): Promise<{ goods: Goods[]; close: boolean }> {
  const words = wordsIn(q);
  if (q.trim() && !words.length) return { goods: [], close: false };
  const find = (join: "&" | "|") => {
    // Only letters and numbers are left in each word, so none can be read as part of the query language.
    const query = sql`to_tsquery('english', ${words.map((w) => `${w}:*`).join(` ${join} `)})`;
    return asPublic((tx) => run(tx, sql`select * from (${goods}) g
      where (${category} = '' or category_key = ${category}) and (${maxMinor}::bigint is null or low <= ${maxMinor}::bigint) ${words.length ? sql`and words @@ ${query}` : sql``}
      order by stock is not distinct from 0, ${words.length ? sql`ts_rank(words, ${query}) desc,` : sql``} demo, created_at desc limit ${limit}`));
  };
  const all = await find("&");
  if (all.length || words.length < 2) return { goods: all, close: false };
  return { goods: await find("|"), close: true };
}

export interface Stall { id: string; name: string; href: string; color: string; about: string; place: string; category: string; demo: boolean; logo: string | null; images: { src: string; name: string }[] }
/** Every open shop, with its newest pictures. */
export const listStalls = (limit = 60, stocked = false) =>
  asPublic(async (tx) => {
    const { rows } = await tx.execute<{ id: string; name: string; slug: string; color: string; headline: string; description: string; city: string; region: string; category: string; demo: boolean; logo_id: string | null; images: { id: string; name: string }[] | null }>(sql`
      select s.id, s.name, d.slug, f.color, f.headline, f.description, f.city, f.region, c.name as category, s.demo, f.logo_id, x.images
      from stores s join store_domains d on d.store_id = s.id and d.is_primary join store_profiles f on f.store_id = s.id join categories c on c.key = s.category
      left join lateral (select json_agg(json_build_object('id', i.image_id, 'name', i.name)) as images from
        (select p.image_id, p.name from products p where p.store_id = s.id and p.image_id is not null order by p.featured desc, p.created_at desc limit 3) i) x on true
      where ${stocked} = false or x.images is not null
      order by s.demo, s.published_at desc limit ${limit}`);
    return rows.map((r): Stall => ({
      id: r.id, name: r.name, href: shopPath(r.slug), color: r.color, about: r.headline || r.description.slice(0, 120), place: [...new Set([r.city, r.region])].filter(Boolean).join(", "), category: r.category, demo: r.demo,
      logo: r.logo_id && `${shopPath(r.slug)}/media/${r.logo_id}?w=480`, images: (r.images ?? []).map((i) => ({ src: picture(r.slug, i.id), name: i.name })),
    }));
  });

/** Kinds of shop that have something on sale now. */
export const openCategories = () =>
  asPublic(async (tx) => (await tx.execute<{ key: string; name: string }>(sql`select c.key, c.name from categories c
    where exists (select 1 from stores s join products p on p.store_id = s.id where s.category = c.key) order by c.sort`)).rows);
/** The currency prices are given in, until EKI has shops in a second country and has to ask. */
export const mainCurrency = () =>
  asPublic(async (tx) => (await tx.execute<{ currency: string; decimals: number }>(sql`select s.currency::text as currency, n.currency_decimals as decimals from stores s join countries n on n.code = s.country
    group by 1, 2 order by count(*) desc limit 1`)).rows[0] ?? null);
