import { LiveLine } from "./services";
import type { CSSProperties, ReactNode } from "react";
import type { Hours } from "@/db/schema";
import { contrast, shopColors } from "@/lib/color";
import { marketUrl } from "@/lib/shop-url";
import { BagButton, BagProvider, type BagItem } from "./bag";
import { captionOf } from "./captions";
import { corners, letters, type LayoutKey, type Style } from "./catalogue";
import { homes } from "./homes";
import { Closer } from "./closer";
import { MarketHeader, MarketListing } from "./market";
import { Listing, ProductPage } from "./pages";
import { PhoneBar, ShopTabs } from "./phone";
import { Icon, Mark, reach, sectionPath, sectionsOf, src, wide, type Product, type Props, type View } from "./parts";

interface Design { display: string; text: string; page?: string; ink?: string; muted?: string; line?: string; tile?: string; radius: string; center?: boolean; light?: boolean; search?: boolean; look?: string; bar?: string; barInk?: string }
const designs: Record<LayoutKey, Design> = {
  market: { display: "Libre Caslon Condensed Variable", text: "Plus Jakarta Sans Variable", radius: "0px", page: "#ffffff", ink: "#15201a", muted: "#56605a", line: "#dbe0dd", tile: "#f4f6f5", bar: "#ffffff", look: "[&_:is(.shop-btn,.shop-btn-quiet)]:rounded-none [&_:is(.shop-btn,.shop-btn-quiet)]:font-sans" },
  glow: { display: "Archivo Variable", text: "Archivo Variable", radius: "1.5rem", look: "[&_:is(h1,h2)]:[font-stretch:118%]" },
  lounge: { display: "Gabarito Variable", text: "Lexend Variable", radius: "1.5rem", page: "var(--shop-tint)", tile: "#ffffff", line: "color-mix(in srgb, var(--shop-strong) 24%, var(--shop-tint))" },
  gallery: { display: "Libre Caslon Condensed Variable", text: "Familjen Grotesk Variable", radius: "0px", page: "#000000", ink: "#ffffff", muted: "#b9b9b9", line: "#454545", tile: "#1b1b1b", look: "[&_:is(h1,h2)]:!font-normal" },
  atelier: { display: "Hanken Grotesk Variable", text: "Hanken Grotesk Variable", radius: "0px", ink: "#000000", muted: "#5c5c5c", line: "#d9d9d9", tile: "#f0f0f0", center: true, light: true, look: "[&_h2]:!font-normal" },
  counter: { display: "Gabarito Variable", text: "Familjen Grotesk Variable", radius: "1.4rem" },
  aisle: { display: "Gabarito Variable", text: "Familjen Grotesk Variable", radius: "1rem", search: true },
  runway: { display: "Schibsted Grotesk Variable", text: "Host Grotesk Variable", radius: "0px", ink: "#111111", muted: "#6b6b6b", line: "#e3e3e3", tile: "#f2f2f2" },
  oven: { display: "Bricolage Grotesque Variable", text: "Host Grotesk Variable", radius: "1.25rem", ink: "#0e0b16", tile: "#ffffff" },
  grill: { display: "Bricolage Grotesque Variable", text: "Host Grotesk Variable", radius: "0px", ink: "#131510", center: true, bar: "var(--glow)", barInk: "var(--night)" },
  harvest: { display: "Host Grotesk Variable", text: "Host Grotesk Variable", radius: "0px", ink: "#131512", muted: "#5c6257", line: "#d5d8d0", tile: "#f1f3ee", bar: "var(--shop)", barInk: "var(--shop-on)", look: "[&_:is(h1,h2)]:!tracking-[-0.04em]" },
  signal: { display: "Host Grotesk Variable", text: "Host Grotesk Variable", radius: "1.5rem", page: "#dfe2e6", ink: "#121316", muted: "#565b62", line: "#bfc4cb", tile: "#ffffff" },
  remedy: { display: "Gabarito Variable", text: "Instrument Sans Variable", radius: "0px", page: "#e2e2e0", ink: "#131313", muted: "#575757", line: "#bdbdba", tile: "#f0f4f7", center: true },
  locket: { display: "Source Serif 4 Variable", text: "Instrument Sans Variable", radius: "1.5rem", page: "#eeeef1", ink: "#121014", muted: "#5b5a63", line: "#cfced6", tile: "#ffffff", center: true, light: true },
  parlour: { display: "Jost Variable", text: "Jost Variable", radius: "0px", ink: "#010f1c", muted: "#55585b", line: "#dfe0e1", tile: "#f6f6f6", look: "[&_:is(h1,h2)]:!font-medium [&_:is(h1,h2)]:!tracking-[-0.01em] [&_.shop-btn]:rounded-none [&_.shop-btn-quiet]:rounded-none" },
  depot: { display: "Host Grotesk Variable", text: "Host Grotesk Variable", radius: "0px", ink: "#211d1e", muted: "#66605b", line: "#dcd9d6", tile: "#f3f2f1", search: true },
};

const Strip = ({ shop }: Props) => (shop.profile.announcement ? <p className="bg-(--shop) px-4 py-2 text-center text-[15px] font-medium leading-snug text-(--shop-on)">{shop.profile.announcement}</p> : null);

function Header({ design, ...props }: Props & { design: Design }) {
  const { shop, base } = props;
  const names = sectionsOf(shop.products);
  const link = "whitespace-nowrap py-2 font-medium decoration-2 underline-offset-8 hover:underline";
  const icon = "grid h-11 w-11 place-items-center rounded-full hover:bg-current/10";
  const nav = (
    <ul className="flex gap-6">
      <li><a href={`${base}/shop`} className={link}>Shop all</a></li>
      {names.slice(0, 4).map((name) => <li key={name}><a href={base + sectionPath(name)} className={link}>{name}</a></li>)}
    </ul>
  );
  return (
    <>
      <Strip {...props} />
      <header className="sticky top-0 z-20 bg-(--bar) text-(--bar-ink)">
        <div className={`flex h-16 items-center gap-3 px-4 md:px-6 ${design.center ? "md:grid md:grid-cols-[1fr_auto_1fr]" : ""}`}>
          {design.center && <nav aria-label="Sections" className="max-md:hidden">{nav}</nav>}
          <a href={base || "/"} className="flex min-w-0 items-center gap-2.5 max-md:flex-1">
            <Mark {...props} className="h-10 w-10 rounded-[min(var(--card-r),0.6rem)]" />
            <span className={`truncate font-display leading-[1.25] tracking-[-0.03em] ${design.light ? "text-3xl font-light" : "text-2xl font-bold"}`}>{shop.name}</span>
          </a>
          {!design.center && !design.search && <nav aria-label="Sections" className="ml-8 max-lg:hidden">{nav}</nav>}
          {design.search && <Search {...props} className="mx-auto max-w-xl max-md:hidden" />}
          <div className="ml-auto flex shrink-0 items-center justify-self-end">
            <a href={`${base}/shop`} aria-label="Search" className={`${icon} ${design.search ? "hidden" : ""}`}><Icon name="search" /></a>
            <BagButton className={`${icon} max-md:hidden`}><Icon name="bag" /></BagButton>
          </div>
        </div>
        {design.search && <div className="px-4 pb-3 md:hidden"><Search {...props} className="" /></div>}
      </header>
    </>
  );
}
const Search = ({ base, className }: Props & { className: string }) => (
  <form action={`${base}/shop`} role="search" className={`relative w-full ${className}`}>
    <Icon name="search" className="pointer-events-none absolute left-4 top-3 h-5 w-5" />
    <input type="search" name="q" maxLength={60} placeholder="What are you looking for?" aria-label="Search this shop" className="min-h-11 w-full rounded-full bg-(--tile) pl-12 pr-4 placeholder:text-(--muted)" />
  </form>
);

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** Days in a row with the same hours share a line. */
export function hoursText(hours: Hours) {
  const rows: { from: number; to: number; text: string }[] = [];
  hours.forEach((h, i) => {
    const text = h ? `${h[0]} to ${h[1]}` : "Closed";
    const last = rows.at(-1);
    if (last?.text === text) last.to = i; else rows.push({ from: i, to: i, text });
  });
  return rows.map((r) => [r.from === r.to ? days[r.from]! : `${days[r.from]} to ${days[r.to]}`, r.text] as const);
}

function Footer({ market, ...props }: Props & { market: string }) {
  const { shop, base } = props;
  const { phone, address, city, region, delivery, returns, instagram, hours } = shop.profile;
  const { chat, call, email } = reach(shop);
  const place = [...new Set([address, city, region])].filter(Boolean).join(", ");
  const names = sectionsOf(shop.products).slice(0, 6);
  const link = "inline-block py-1 underline-offset-4 hover:underline";
  return (
    <footer id="contact" className="mt-auto pt-12 md:pt-20">
      {(delivery || returns || chat) && (
        <div className={`${wide} grid gap-8 border-t border-(--line) py-10 md:grid-cols-3`}>
          {delivery && <div><Icon name="truck" /><h2 className="mt-3 text-xl">Delivery</h2><p className="mt-1.5 whitespace-pre-line text-(--muted)">{delivery}</p></div>}
          {returns && <div><Icon name="back" /><h2 className="mt-3 text-xl">Returns</h2><p className="mt-1.5 whitespace-pre-line text-(--muted)">{returns}</p></div>}
          {chat && <div><Icon name="chat" /><h2 className="mt-3 text-xl">Order on WhatsApp</h2><p className="mt-1.5 text-(--muted)">Prefer to talk? Send us what you want from its page or from your cart.</p></div>}
        </div>
      )}
      <div className="bg-(--shop) text-(--shop-on)">
        <div className={`${wide} grid gap-10 py-12 md:grid-cols-[2fr_1fr_1fr]`}>
          <div>
            <p className="break-words font-display text-[clamp(2rem,6vw,3.5rem)] font-bold leading-none tracking-[-0.035em]">{shop.name}</p>
            {place && <p className="mt-4 max-w-xs">{place}</p>}
            {hours?.some(Boolean) && <table className="mt-5 text-[15px]"><caption className="sr-only">Opening hours</caption><tbody>{hoursText(hours).map(([days, times]) => <tr key={days}><th scope="row" className="pr-5 text-left font-medium">{days}</th><td className="tabular-nums">{times}</td></tr>)}</tbody></table>}
          </div>
          <nav aria-label="Shop"><ul>
            <li><a href={`${base}/shop`} className={link}>Shop all</a></li>
            {names.map((name) => <li key={name}><a href={base + sectionPath(name)} className={link}>{name}</a></li>)}
          </ul></nav>
          <ul className="break-words">
            {chat && <li><a href={chat} rel="noreferrer" className={link}>WhatsApp</a></li>}
            {call && <li><a href={call} className={link}>Call {phone}</a></li>}
            {email && <li><a href={`mailto:${email}`} className={link}>{email}</a></li>}
            {instagram && <li><a href={`https://www.instagram.com/${instagram}/`} rel="noreferrer" className={link}>Instagram</a></li>}
          </ul>
        </div>
        <p className={`${wide} pb-8 text-[15px]`}><a href={market} className="mr-6 underline underline-offset-4">More shops on èki</a><a href={marketUrl("/policies")} className="underline underline-offset-4">èki policies</a></p>
      </div>
    </footer>
  );
}

/** A layout with the letters, corners and page colour its design asks for. A dark page gets light words. */
function tuned(layout: LayoutKey, own: Style): Design {
  const design = { ...designs[layout] };
  if (own.letters) { design.display = letters[own.letters].display; design.text = letters[own.letters].text; }
  if (own.corners) design.radius = corners[own.corners].radius;
  if (own.page) {
    const dark = contrast(own.page, "#FFFFFF") > contrast(own.page, "#121212");
    const ink = dark ? "#ffffff" : "#121212";
    Object.assign(design, { page: own.page, ink, muted: `color-mix(in srgb, ${ink} 72%, ${own.page})`, line: `color-mix(in srgb, ${ink} 20%, ${own.page})`, tile: dark ? `color-mix(in srgb, #ffffff 11%, ${own.page})` : "#ffffff" });
  }
  return design;
}

/** A shop's colours and typefaces, around any page of it. */
export function Look({ color, layout, style: own = {}, children }: { color: string; layout: LayoutKey; style?: Style; children: ReactNode }) {
  const c = shopColors(color);
  const design = tuned(layout, own);
  const style = {
    "--shop": c.color, "--shop-strong": c.strong, "--shop-tint": c.tint, "--shop-on": c.onColor,
    "--page": design.page ?? "#ffffff", "--ink": design.ink ?? "#0e1240", "--muted": design.muted ?? "#5a5e7c", "--line": design.line ?? "#dcdeea", "--tile": design.tile ?? "#f2f3f8", "--card-r": design.radius,
    "--night": `color-mix(in srgb, ${c.strong} 34%, #0a0c08)`, "--glow": `color-mix(in srgb, ${c.color} 42%, #ffffff)`, "--bar": design.bar ?? "var(--page)", "--bar-ink": design.barInk ?? "var(--ink)",
    "--font-display": `"${design.display}", "Lexend Variable", sans-serif`, "--font-sans": `"${design.text}", "Lexend Variable", sans-serif`,
    // A shop keeps its own headings and corners, whatever èki's own pages use.
    "--head-weight": layout === "market" ? 500 : 600, "--wide": layout === "market" ? "90rem" : "80rem", "--head-space": "-0.025em", "--radius-md": "14px", "--radius-lg": "24px",
  } as CSSProperties;
  return <div style={style} className={`flex min-h-dvh flex-col bg-(--page) font-sans text-base leading-relaxed text-(--ink) ${design.look ?? ""}`}>{children}</div>;
}

/** Everything a visitor can put in the bag. A product with sizes or colours is one entry for each. */
export const bagItems = (products: Product[], media: string): BagItem[] =>
  products.flatMap<BagItem>((p) => {
    const one = { product: p.id, name: p.name, currency: p.currency, image: p.imageId && src(media, p.imageId), serviceAt: p.serviceAt, style: p.style };
    return p.variants.length
      ? p.variants.map((v) => ({ ...one, id: `${p.id}.${v.id}`, variant: v.id, choices: v.choices.join(", "), priceMinor: v.priceMinor ?? p.priceMinor, stock: v.stock }))
      : [{ ...one, id: p.id, variant: null, choices: "", priceMinor: p.priceMinor, stock: p.stock }];
  });

/** Shown on every page of a practice shop, so nobody mistakes it for a real one. */
export const DemoNote = ({ children }: { children?: ReactNode }) => (
  <p className="bg-sun px-4 py-2.5 text-center text-[15px] font-medium leading-snug text-ink"><strong>Demo shop.</strong> {children ?? "It is here to try èki out. Nothing you order will be delivered, so do not send real money."}</p>
);

/** `checkout` is where orders are placed. It is null while a shop has no way to be paid. Without `sends` it has no way to deliver either, and goods go by message. */
export function Storefront({ view, checkout = null, sends = true, demo = false, category, ...given }: Props & { view: View; category: string; checkout?: string | null; sends?: boolean; demo?: boolean }) {
  const { media } = given;
  const shop = { ...given.shop, profile: { ...given.shop.profile, headline: captionOf(given.shop.profile.headline, category) } };
  const props = { ...given, shop };
  const design = designs[shop.layout];
  const Home = homes[shop.layout];
  const market = shop.layout === "market";
  const { chat, email } = reach(shop);
  // A shop that serves people one after another says how long the wait is.
  const visits = shop.products.flatMap((p) => (p.style === "visit" && p.minutes && (p.serviceAt === "shop" || p.serviceAt === "either") ? [p.minutes] : []));
  return (
    <Look color={shop.profile.color} layout={shop.layout} style={shop.style}>
      <BagProvider shop={{ id: shop.id, name: shop.name, chat, email, decimals: shop.country.currencyDecimals, locale: shop.country.locale, checkout, sends, carts: marketUrl("/cart") }} items={bagItems(shop.products, media)}>
        {demo && <DemoNote />}
        {view.kind !== "home" && <PhoneBar {...props} view={view} />}
        <div className={view.kind === "home" ? "contents" : "contents max-md:hidden"}>{market ? <><Strip {...props} /><MarketHeader {...props} /></> : <Header {...props} design={design} />}</div>
        {view.kind !== "product" && visits.length > 0 && <div className={`mx-auto w-full max-w-(--wide) px-4 pt-3 md:px-6 md:pt-5`}><LiveLine storeId={shop.id} minutes={Math.min(...visits)} className="md:w-fit" /></div>}
        {view.kind === "home" ? <><Home {...props} /><Closer {...props} orders={Boolean(checkout)} chat={Boolean(chat)} /></> : view.kind === "list" ? market ? <MarketListing {...props} {...view} /> : <Listing {...props} {...view} /> : <ProductPage {...props} product={view.product} photos={view.photos} checkout={checkout} />}
        <Footer {...props} market={marketUrl("/market")} />
        <ShopTabs {...props} view={view} market={marketUrl("/market")} />
      </BagProvider>
    </Look>
  );
}
