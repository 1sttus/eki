import { sql } from "drizzle-orm";
import { asPublic } from "@/db/client";
import type { Bags } from "@/lib/bags";
import { appUrl, shopUrl } from "@/lib/shop-url";
import { checkoutOptions } from "@/modules/orders/checkout";
import type { ServiceAt } from "@/modules/orders/ways";
import { chatLink, productPath } from "@/modules/storefront/parts";

export interface BaggedItem { id: string; name: string; choices: string; href: string; image: string | null; priceMinor: number; stock: number | null; serviceAt: ServiceAt | null }
export interface BaggedShop { id: string; name: string; href: string; demo: boolean; currency: string; decimals: number; locale: string; checkout: string | null; /** The shop's WhatsApp. */ chat: string | null; items: BaggedItem[] }
interface Row extends Record<string, unknown> {
  store_id: string; shop: string; slug: string; demo: boolean; currency: string; decimals: number; locale: string;
  id: string; name: string; image_id: string | null; price: string; stock: number | null; variant: string | null; choices: string[] | null; many: boolean; service_at: ServiceAt | null; phone: string; dial_code: string;
}

/**
 * What a visitor has picked, with names, prices and stock from the shops. A shop that has closed and a product that has gone are left out.
 * The ids come from the visitor's browser. That is safe because the database shows this role only what every visitor may see.
 */
export async function readBagged(bags: Bags): Promise<BaggedShop[]> {
  const wanted = Object.entries(bags).flatMap(([store, bag]) => Object.keys(bag).map((id) => ({ store, id })));
  if (!wanted.length) return [];
  const products = [...new Set(wanted.map((w) => w.id.split(".")[0]!))];
  const rows = await asPublic(async (tx) =>
    (await tx.execute<Row>(sql`select p.store_id, s.name as shop, d.slug, s.demo, p.currency, n.currency_decimals as decimals, n.locale, p.id, p.name, p.image_id,
        coalesce(v.price_minor, p.price_minor) as price, case when v.id is null then p.stock else v.stock end as stock, v.id as variant, v.choices, v.id is not null as many, p.service_at, f.phone, n.dial_code
      from products p join stores s on s.id = p.store_id join store_domains d on d.store_id = s.id and d.is_primary join store_profiles f on f.store_id = s.id join countries n on n.code = s.country
        left join product_variants v on v.store_id = p.store_id and v.product_id = p.id
      where p.id in (${sql.join(products.map((id) => sql`${id}::uuid`), sql`, `)})`)).rows);
  const found = new Map(rows.map((r) => [`${r.store_id}/${r.id}${r.variant ? `.${r.variant}` : ""}`, r]));
  const shops = Object.entries(bags).flatMap(([store, bag]) => {
    const own = Object.keys(bag).flatMap((id) => { const r = found.get(`${store}/${id}`); return r ? [r] : []; });
    return own.length ? [{ store, own }] : [];
  });
  return Promise.all(shops.map(async ({ store, own }) => {
    const { shop, slug, demo, currency, decimals, locale, phone, dial_code } = own[0]!;
    const { open, sends } = await checkoutOptions(store);
    return {
      id: store, name: shop, href: shopUrl(slug), demo, currency, decimals, locale, checkout: open && (sends || own.every((r) => r.service_at)) ? appUrl(`/buy/${slug}`) : null, chat: chatLink(phone, dial_code),
      items: own.map((r) => ({
        id: r.id + (r.variant ? `.${r.variant}` : ""), name: r.name, choices: (r.choices ?? []).join(", "), href: shopUrl(slug, productPath(r)), priceMinor: Number(r.price), stock: r.stock, serviceAt: r.service_at,
        image: r.image_id && `/shop/${slug}/media/${r.image_id}?w=480`,
      })),
    };
  }));
}
