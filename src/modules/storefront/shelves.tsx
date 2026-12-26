/** Pieces every design can use: the cover, the sections and the shelves of products. */
import { Block, Grid, Picture, reach, sectionPath, sectionsOf, Shelf, src, wide, type Product, type Props } from "./parts";

export const all = { href: "/shop", text: "Shop all" };
export const newest = (items: Product[]) => [...items].sort((a, b) => +b.createdAt - +a.createdAt);
/** What the seller chose to show first, or else what has a photo, or else anything. */
export const leads = (items: Product[]) => [...items].sort((a, b) => Number(b.featured) - Number(a.featured) || Number(Boolean(b.imageId)) - Number(Boolean(a.imageId)) || Number(b.stock !== 0) - Number(a.stock !== 0));
export const Cover = ({ shop, media, className }: Props & { className: string }) => (shop.profile.coverId ? <img src={src(media, shop.profile.coverId)} alt="" className={`${className} object-cover`} /> : null);

export function Empty(props: Props) {
  const { chat, email } = reach(props.shop);
  return (
    <div className={`${wide} py-16`}>
      <p className="max-w-md font-display text-2xl font-semibold leading-snug">The shelves are being filled.</p>
      <p className="mt-2 max-w-md text-(--muted)">Ask {props.shop.name} what is available today.</p>
      {(chat || email) && <a href={chat ?? `mailto:${email}`} rel="noreferrer" className="shop-btn mt-6">{chat ? "Message on WhatsApp" : "Send an email"}</a>}
    </div>
  );
}

/** Each section, shown by one of its own products. */
export function Sections({ round, ...props }: Props & { round?: boolean }) {
  const names = sectionsOf(props.shop.products).slice(0, 8);
  if (names.length < 2) return null;
  const lead = (name: string) => leads(props.shop.products.filter((p) => p.section === name))[0]!;
  return round ? (
    <ul className="flex gap-4 overflow-x-auto pb-1 [scrollbar-width:none] md:gap-7">
      {names.map((name) => (
        <li key={name} className="w-20 shrink-0 md:w-auto md:min-w-28 md:max-w-36 md:flex-1">
          <a href={props.base + sectionPath(name)} className="block text-center text-[15px] font-medium leading-tight hover:underline"><Picture {...props} p={{ ...lead(name), name }} className="mb-2 aspect-square w-full rounded-full bg-(--tile)" />{name}</a>
        </li>
      ))}
    </ul>
  ) : (
    <ul className={`grid grid-cols-2 gap-3 md:gap-5 ${names.length % 3 === 0 ? "md:grid-cols-3" : names.length % 4 === 0 ? "md:grid-cols-4" : ""}`}>
      {names.map((name) => (
        <li key={name}>
          <a href={props.base + sectionPath(name)} className="group relative block overflow-hidden rounded-(--card-r) bg-(--tile)">
            <Picture {...props} p={{ ...lead(name), name }} className="aspect-square w-full transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none md:aspect-[4/3]" />
            <span className="absolute bottom-2.5 left-2.5 max-w-[calc(100%-1.25rem)] truncate rounded-full bg-white px-4 py-2 font-display font-semibold text-black md:bottom-4 md:left-4 md:text-lg">{name}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export const About = ({ shop }: Props) =>
  shop.profile.description ? <section className={`${wide} pt-16 md:pt-24`}><p className="max-w-3xl whitespace-pre-line font-display text-[clamp(1.4rem,3.4vw,2.25rem)] font-medium leading-snug tracking-[-0.015em]">{shop.profile.description}</p></section> : null;

/** The shelves under every opening: sale, sections, new, everything. A short range skips straight to everything. */
export function Shelves({ sections = "tiles", ratio, cols, ...props }: Props & { sections?: "tiles" | "none"; ratio?: string; cols?: string }) {
  const items = props.shop.products;
  const sale = items.filter((p) => p.wasPriceMinor && p.stock !== 0);
  const few = items.length <= 8;
  return (
    <>
      {sections === "tiles" && sectionsOf(items).length > 1 && <section className={`${wide} pt-10 md:pt-14`}><Sections {...props} /></section>}
      {!few && <Block title="New in" more={{ href: "/shop?sort=new", text: "See all new" }} base={props.base}><Shelf {...props} ratio={ratio} items={newest(items).slice(0, 8)} /></Block>}
      {!few && sale.length > 2 && <Block title="Prices down" base={props.base}><Shelf {...props} ratio={ratio} items={sale.slice(0, 8)} /></Block>}
      <Block title={few ? "The collection" : "Shop everything"} more={items.length > 12 ? all : undefined} base={props.base}><Grid {...props} ratio={ratio} cols={cols} items={leads(items).slice(0, 12)} /></Block>
    </>
  );
}
