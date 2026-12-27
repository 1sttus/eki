import type { ReactNode } from "react";
import { Tile } from "@/components/ui";
import { formatMoney } from "@/lib/money";
import type { Hours } from "@/db/schema";
import type { LayoutKey, Style } from "./catalogue";
import type { ServiceAt, Style as Ordered } from "@/modules/orders/ways";
import { AddButton } from "./bag";

export interface Product {
  id: string; name: string; description: string; priceMinor: number; wasPriceMinor: number | null; currency: string;
  stock: number | null; imageId: string | null; section: string; featured: boolean; createdAt: Date;
  tags: string[]; options: string[]; variants: Variant[];
  /** Where it is done, when this is a service. */
  serviceAt: ServiceAt | null;
  /** How it is ordered, and how long it takes. */
  style: Ordered | null; minutes: number | null;
}
/** One way a product comes, like Size M in Blue. A missing price means the product's own. */
export interface Variant { id: string; choices: string[]; priceMinor: number | null; stock: number | null; minutes: number | null; days: number | null; revisions: number | null; photos: number | null; includes: string[] }
export interface ShopView {
  id: string;
  name: string;
  /** The layout, and what the shop's design changes about it. */
  layout: LayoutKey;
  style: Style;
  profile: {
    headline: string; description: string; phone: string; email: string; address: string; city: string; region: string; color: string;
    logoId: string | null; coverId: string | null; announcement: string; delivery: string; returns: string; instagram: string;
    hours: Hours | null;
  };
  country: { currencyDecimals: number; locale: string; dialCode: string };
  products: Product[];
}
/** `base` goes before every link, so the same pages work on the shop's own address and in the owner's preview. */
export interface Props { shop: ShopView; media: string; base: string }
export type View = { kind: "home" } | { kind: "list"; q: string; section: string; sort: string } | { kind: "product"; product: Product; photos: string[] };

export const price = (shop: ShopView, minor: number, currency: string) => formatMoney(minor, currency, shop.country.currencyDecimals, shop.country.locale);
export const src = (media: string, id: string) => (id.startsWith("/") ? id : media + id);
const plain = (text: string) => text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const productPath = (p: Pick<Product, "id" | "name">) => `/products/${plain(p.name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "item"}-${p.id.slice(0, 8)}`;
export const findProduct = (products: Product[], path: string) => products.find((p) => p.id.slice(0, 8) === path.slice(-8));
export const sectionPath = (section: string) => `/shop?section=${encodeURIComponent(section)}`;
export const off = (p: Product) => (p.wasPriceMinor ? Math.round((1 - p.priceMinor / p.wasPriceMinor) * 100) : 0);

/** Sections in the order the seller first used them. */
export const sectionsOf = (products: Pick<Product, "section">[]) => [...new Set(products.map((p) => p.section).filter(Boolean))];

export function pick(products: Product[], { q, section, sort }: { q: string; section: string; sort: string }) {
  const words = plain(q).split(/\s+/).filter(Boolean);
  const found = products.filter((p) => (!section || p.section === section) && words.every((w) => plain(`${p.name} ${p.section} ${p.tags.join(" ")} ${p.description}`).includes(w)));
  if (sort === "low") return found.sort((a, b) => a.priceMinor - b.priceMinor);
  if (sort === "high") return found.sort((a, b) => b.priceMinor - a.priceMinor);
  if (sort === "new") return found.sort((a, b) => +b.createdAt - +a.createdAt);
  return found.sort((a, b) => Number(b.featured) - Number(a.featured));
}

/** Links that reach the seller. */
export function chatLink(phone: string, dialCode: string) {
  const tel = phone.replace(/[^\d+]/g, "");
  return tel ? `https://wa.me/${tel.startsWith("+") ? tel.slice(1) : tel.startsWith("0") ? dialCode.slice(1) + tel.slice(1) : tel}` : null;
}
export function reach(shop: ShopView) {
  const tel = shop.profile.phone.replace(/[^\d+]/g, "");
  return { chat: chatLink(shop.profile.phone, shop.country.dialCode), call: tel ? `tel:${tel}` : null, email: shop.profile.email || null };
}

const paths = {
  search: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.3 15.3 20 20",
  bag: "M3 4h2.3l2.2 11h10.6L20.500 7.500H6M9 20a1.200 1.200 0 1 0 0-2.400A1.200 1.200 0 0 0 9 20ZM17 20a1.200 1.200 0 1 0 0-2.400 1.200 1.200 0 0 0 0 2.400Z",
  truck: "M3 6h11v10H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  back: "M4 10h11a5 5 0 0 1 0 10h-3M8 6l-4 4 4 4",
  chat: "M4 20l1.3-4A8 8 0 1 1 8.3 19L4 20Z",
};
export const Icon = ({ name, className = "h-6 w-6" }: { name: keyof typeof paths; className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>
);

/** A product's photo, or the shop's colour and the first letter of its name. */
export function Picture({ shop, media, p, className, first }: Props & { p: Product; className: string; first?: boolean }) {
  return p.imageId ? <img src={src(media, p.imageId)} alt={p.name} loading={first ? "eager" : "lazy"} className={`${className} object-cover`} /> : <Tile color={shop.profile.color} name={p.name} className={className} />;
}
export const Mark = ({ shop, media, className }: Props & { className: string }) =>
  shop.profile.logoId ? <img src={src(media, shop.profile.logoId)} alt="" className={`${className} shrink-0 object-contain`} /> : null;

/** The lowest and highest price a product comes at. */
export function range(p: Product): [number, number] {
  const all = p.variants.length ? p.variants.map((v) => v.priceMinor ?? p.priceMinor) : [p.priceMinor];
  return [Math.min(...all), Math.max(...all)];
}
export function Price({ shop, p, className = "" }: { shop: ShopView; p: Product; className?: string }) {
  const [low, high] = range(p);
  if (low !== high) return <p className={`tabular-nums ${className}`}>From {price(shop, low, p.currency)}</p>;
  p = { ...p, priceMinor: low, wasPriceMinor: p.wasPriceMinor && p.wasPriceMinor > low ? p.wasPriceMinor : null };
  return (
    <p className={`flex flex-wrap items-baseline gap-x-2 tabular-nums ${className}`}>
      <span>{price(shop, p.priceMinor, p.currency)}</span>
      {p.wasPriceMinor && <><span className="sr-only">was</span><s className="text-[0.8em] font-normal text-(--muted)">{price(shop, p.wasPriceMinor, p.currency)}</s></>}
    </p>
  );
}

export function Flag({ p }: { p: Product }) {
  const text = p.stock === 0 ? "Sold out" : p.wasPriceMinor && range(p)[0] === range(p)[1] ? `${off(p)}% off` : "";
  return text ? <span className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-1 text-[13px] font-semibold leading-none ${p.stock === 0 ? "bg-white text-black" : "bg-(--shop) text-(--shop-on)"}`}>{text}</span> : null;
}

/** Adds a product to the bag, or opens it first when there is a size or colour to choose. */
export const Add = ({ p, base, className, children }: { p: Product; base: string; className: string; children?: ReactNode }) =>
  p.variants.length ? (
    <a href={base + productPath(p)} aria-label={`Choose ${p.options.join(" and ").toLowerCase()} for ${p.name}`} className={className}>
      {children ? `Choose ${p.options.join(" and ").toLowerCase()}` : <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>}
    </a>
  ) : <AddButton id={p.id} name={p.name} className={className}>{children}</AddButton>;

/** One product in a grid. The whole card opens the product; the round button adds it to the bag. */
export function Card(props: Props & { p: Product; ratio?: string; first?: boolean; big?: boolean }) {
  const { shop, p, base, ratio = "aspect-[4/5]", first, big } = props;
  return (
    <article className="group relative flex h-full flex-col">
      <div className={`relative overflow-hidden rounded-(--card-r) bg-(--tile) ${ratio}`}>
        <Picture {...props} first={first} className="h-full w-full transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none" />
        <Flag p={p} />
        {p.stock !== 0 && <Add p={p} base={base} className="absolute bottom-2.5 right-2.5 z-10 grid h-11 w-11 place-items-center rounded-full bg-(--ink) text-(--page) hover:bg-(--shop-strong) hover:text-white" />}
      </div>
      <div className="px-0.5 pt-3">
        <h3 className={`line-clamp-2 break-words !font-medium !leading-snug !tracking-normal ${big ? "text-xl" : "text-[15px] sm:text-base"}`}>
          <a href={base + productPath(p)} className="after:absolute after:inset-0 after:rounded-(--card-r)">{p.name}</a>
        </h3>
        <Price shop={shop} p={p} className={`mt-1 font-semibold ${big ? "text-xl" : ""}`} />
      </div>
    </article>
  );
}

export const Grid = ({ items, cols = "grid-cols-2 md:grid-cols-3 lg:grid-cols-4", gap = "gap-x-3 gap-y-8 md:gap-x-5 md:gap-y-12", ...props }: Props & { items: Product[]; cols?: string; gap?: string; ratio?: string }) => (
  <ul className={`grid ${cols} ${gap}`}>{items.map((p) => <li key={p.id}><Card {...props} p={p} /></li>)}</ul>
);

/** A row to swipe on a phone, a plain grid on a wide screen. */
export const Shelf = ({ items, ...props }: Props & { items: Product[]; ratio?: string; big?: boolean }) => (
  <ul className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:-mx-6 md:scroll-px-6 md:gap-5 md:px-6 lg:mx-0 lg:px-0">
    {items.map((p) => <li key={p.id} className="w-[62%] shrink-0 snap-start sm:w-[38%] lg:w-[calc((100%-3.75rem)/4)]"><Card {...props} p={p} /></li>)}
  </ul>
);

export const wide = "mx-auto w-full max-w-(--wide) px-4 md:px-6";
export function Block({ title, more, base, children, className = "" }: { title: string; more?: { href: string; text: string }; base: string; children: ReactNode; className?: string }) {
  return (
    <section className={`${wide} pt-14 md:pt-20 ${className}`}>
      <div className="mb-5 flex items-end justify-between gap-4 md:mb-7">
        <h2 className="break-words text-[clamp(1.6rem,4.5vw,2.5rem)]">{title}</h2>
        {more && <a href={base + more.href} className="shrink-0 py-1 font-medium underline decoration-1 underline-offset-4 hover:decoration-2">{more.text}</a>}
      </div>
      {children}
    </section>
  );
}
