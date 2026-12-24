import type { JSX } from "react";
import { AddButton } from "./bag";
import { Block, Card, Flag, Grid, Picture, Price, productPath, reach, sectionPath, sectionsOf, Shelf, src, wide, type Product, type Props } from "./parts";

const all = { href: "/shop", text: "Shop all" };
const newest = (items: Product[]) => [...items].sort((a, b) => +b.createdAt - +a.createdAt);
/** What the seller chose to show first, or else what has a photo, or else anything. */
const leads = (items: Product[]) => [...items].sort((a, b) => Number(b.featured) - Number(a.featured) || Number(Boolean(b.imageId)) - Number(Boolean(a.imageId)) || Number(b.stock !== 0) - Number(a.stock !== 0));
const Cover = ({ shop, media, className }: Props & { className: string }) => (shop.profile.coverId ? <img src={src(media, shop.profile.coverId)} alt="" className={`${className} object-cover`} /> : null);

function Empty(props: Props) {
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
function Sections({ round, ...props }: Props & { round?: boolean }) {
  const names = sectionsOf(props.shop.products).slice(0, 8);
  if (names.length < 2) return null;
  const lead = (name: string) => leads(props.shop.products.filter((p) => p.section === name))[0]!;
  return round ? (
    <ul className="flex gap-4 overflow-x-auto pb-1 [scrollbar-width:none] md:gap-7">
      {names.map((name) => (
        <li key={name} className="w-20 shrink-0 md:w-28">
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

const About = ({ shop }: Props) =>
  shop.profile.description ? <section className={`${wide} pt-16 md:pt-24`}><p className="max-w-3xl whitespace-pre-line font-display text-[clamp(1.4rem,3.4vw,2.25rem)] font-medium leading-snug tracking-[-0.015em]">{shop.profile.description}</p></section> : null;

/** The shelves under every opening: sale, sections, new, everything. A short range skips straight to everything. */
function Shelves({ sections = "tiles", ratio, cols, ...props }: Props & { sections?: "tiles" | "none"; ratio?: string; cols?: string }) {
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

/** A photo fills the stage and three products float on it. With no cover photo, the lead product takes the right-hand side. */
function Glow(props: Props) {
  const { shop, base } = props;
  const { headline, description, coverId } = shop.profile;
  const [lead, ...others] = leads(shop.products);
  const floating = (coverId ? [lead, ...others] : others).filter((p) => p !== undefined).slice(0, 3);
  return (
    <main>
      <section className={`relative m-2.5 mt-0 overflow-hidden rounded-[1.75rem] md:m-4 md:mt-0 md:rounded-[2.25rem] ${coverId ? "flex min-h-[min(46rem,82svh)] flex-col justify-end bg-(--shop-strong) text-white" : "bg-(--shop) text-(--shop-on) md:grid md:min-h-[min(44rem,80svh)] md:grid-cols-2"}`}>
        {coverId && <><Cover {...props} className="absolute inset-0 h-full w-full" /><div aria-hidden className="absolute inset-0 bg-linear-to-t from-black/75 via-black/25 to-transparent" /></>}
        {!coverId && lead && <a href={base + productPath(lead)} className="relative block md:order-2 md:m-3"><Picture {...props} p={lead} first className="aspect-square w-full md:absolute md:inset-0 md:aspect-auto md:h-full md:rounded-[1.6rem]" /></a>}
        <div className={`relative flex flex-col p-5 pt-8 md:p-9 ${coverId ? "gap-8 lg:flex-row lg:items-end lg:justify-between" : "justify-between gap-10"}`}>
          <div className="max-w-xl">
            <h1 className="break-words text-[clamp(2.3rem,6.2vw,4.25rem)] !font-medium !leading-[1.02]">{headline || shop.name}</h1>
            {description && <p className="mt-4 line-clamp-3 max-w-md text-lg leading-snug">{description}</p>}
            <a href={`${base}/shop`} className="mt-6 inline-flex min-h-12 items-center rounded-full bg-white px-7 font-medium text-black hover:bg-white/85">Shop all</a>
          </div>
          {floating.length > 0 && (
            <ul className={`-mx-5 flex gap-2.5 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:px-0 ${coverId ? "lg:w-[34rem]" : ""}`}>
              {floating.map((p) => (
                <li key={p.id} className="relative w-[42%] shrink-0 rounded-[1.25rem] bg-white p-1.5 text-black md:w-auto">
                  <Picture {...props} p={p} className="aspect-square w-full rounded-[0.95rem]" />
                  <div className="flex items-end justify-between gap-1 px-1.5 pb-1 pt-2">
                    <div className="min-w-0"><a href={base + productPath(p)} className="block truncate text-[15px] font-medium after:absolute after:inset-0">{p.name}</a><Price shop={shop} p={{ ...p, wasPriceMinor: null }} className="text-[15px]" /></div>
                    {p.stock !== 0 && <AddButton id={p.id} name={p.name} className="relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-black text-white hover:bg-(--shop-strong)" />}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
      {shop.products.length ? <Shelves {...props} /> : <Empty {...props} />}
    </main>
  );
}

/** The shop's name fills the width in its colour, with a row of large cards over the edge. */
function Lounge(props: Props) {
  const { shop, base } = props;
  const { headline } = shop.profile;
  const longest = Math.max(...shop.name.split(/\s+/).map((w) => w.length), 4);
  const items = leads(shop.products);
  const star = items.find((p) => p.description && p.imageId);
  return (
    <main>
      <section className="overflow-hidden rounded-b-[2.5rem] bg-(--shop) pb-52 pt-6 text-(--shop-on) md:pb-64 md:pt-10">
        <div className={`${wide} md:flex md:items-end md:justify-between md:gap-10`}>
          <h1 className="!font-extrabold !leading-[0.84] tracking-[-0.045em]" style={{ fontSize: `clamp(2.75rem, ${Math.min(26, 150 / longest)}vw, ${Math.min(10.5, 80 / longest, Math.max(6, 104 / shop.name.length))}rem)` }}>{shop.name}</h1>
          {headline && <p className="mt-5 max-w-sm font-display text-xl font-semibold leading-tight md:mt-0 md:pb-2 md:text-2xl">{headline}</p>}
        </div>
      </section>
      <div className="relative -mt-44 md:-mt-56">
        {items.length ? (
          <ul className="mx-auto flex max-w-7xl snap-x scroll-px-4 gap-3 overflow-x-auto px-4 [scrollbar-width:none] md:grid md:grid-cols-4 md:gap-4 md:px-6">
            {items.slice(0, 4).map((p, i) => <li key={p.id} className="w-[72%] shrink-0 snap-start rounded-[2rem] bg-white p-2.5 pb-4 sm:w-[42%] md:w-auto [&_h3]:px-2 [&_p]:px-2"><Card {...props} p={p} big first={i < 2} /></li>)}
          </ul>
        ) : <div className="mx-4 rounded-[2rem] bg-white md:mx-6"><Empty {...props} /></div>}
      </div>
      {star && (
        <section className={`${wide} pt-14 md:pt-20`}>
          <div className="overflow-hidden rounded-[2rem] bg-white md:grid md:grid-cols-2">
            {shop.profile.coverId ? <Cover {...props} className="aspect-square w-full md:aspect-auto md:h-full md:min-h-[32rem]" /> : <Picture {...props} p={star} className="aspect-square w-full md:aspect-auto md:h-full md:min-h-[32rem]" />}
            <div className="flex flex-col justify-center p-6 md:p-12">
              <h2 className="break-words text-4xl md:text-5xl">{star.name}</h2>
              <p className="mt-4 line-clamp-5 max-w-md whitespace-pre-line text-lg leading-snug text-(--muted)">{star.description}</p>
              <Price shop={shop} p={star} className="mt-5 font-display text-2xl font-bold" />
              <div className="mt-6 flex flex-wrap gap-3">{star.stock !== 0 && <AddButton id={star.id} name={star.name} className="shop-btn">Add to bag</AddButton>}<a href={base + productPath(star)} className="shop-btn-quiet">See details</a></div>
            </div>
          </div>
        </section>
      )}
      {items.length > 4 && <Shelves {...props} />}
      <About {...props} />
    </main>
  );
}

const two = (n: number) => String(n).padStart(2, "0");
/** The first three products have the screen to themselves, numbered like works in a show. The rest follow as an index. */
function Gallery(props: Props) {
  const { shop, base } = props;
  const items = leads(shop.products);
  const shown = items.slice(0, 3);
  return (
    <main>
      {!items.length && <Empty {...props} />}
      {shop.profile.coverId && <div className="relative"><Cover {...props} className="h-[70svh] w-full" /><h1 className="absolute inset-x-0 bottom-0 max-w-4xl p-4 text-[clamp(2.75rem,8vw,6rem)] !leading-[0.95] text-white [text-shadow:0_0_2rem_rgb(0_0_0/0.45)] md:p-8">{shop.profile.headline || shop.name}</h1></div>}
      {shown.map((p, i) => (
        <section key={p.id} className="relative flex min-h-[calc(100svh-4rem)] flex-col justify-end overflow-hidden md:grid md:grid-cols-[3fr_2fr]">
          <Picture {...props} p={p} first={i === 0} className="absolute inset-x-0 top-0 h-[calc(100%-11rem)] w-full md:relative md:h-[calc(100svh-4rem)]" />
          <span aria-hidden className="absolute right-4 top-3 font-display text-8xl leading-none text-white [text-shadow:0_0_2rem_rgb(0_0_0/0.35)] md:left-6 md:right-auto md:text-[9rem]">{two(i + 1)}</span>
          <div className="relative m-2.5 flex min-h-64 flex-col bg-black p-4 md:m-0 md:justify-end md:p-10">
            <h2 className="break-words text-4xl md:text-6xl"><a href={base + productPath(p)} className="hover:underline hover:decoration-1 hover:underline-offset-8">{p.name}</a></h2>
            <Price shop={shop} p={p} className="mt-3 text-lg" />
            {p.description && <p className="mt-4 line-clamp-4 max-w-md leading-snug text-white/80">{p.description}</p>}
            <div className="mt-auto flex items-center gap-6 pt-8 md:mt-0">
              {p.stock !== 0 ? <AddButton id={p.id} name={p.name} className="shop-btn">Add to bag</AddButton> : <span>Sold out</span>}
              <a href={base + productPath(p)} className="py-2 underline underline-offset-4">Details</a>
            </div>
          </div>
        </section>
      ))}
      {items.length > 3 && <Block title="The full collection" more={items.length > 15 ? all : undefined} base={base}><Grid {...props} items={items.slice(3, 15)} /></Block>}
      <About {...props} />
    </main>
  );
}

/** Fashion pages: one tall photograph, then the range edge to edge in portrait. */
function Atelier(props: Props) {
  const { shop, base } = props;
  const { headline, coverId } = shop.profile;
  const items = leads(shop.products);
  const pair = items.filter((p) => p.imageId).slice(0, 2);
  return (
    <main>
      <section className="relative">
        {coverId ? <Cover {...props} className="h-[78svh] w-full" /> : pair.length ? (
          <div className="grid h-[72svh] gap-0.5 md:grid-cols-2">{pair.map((p, i) => <a key={p.id} href={base + productPath(p)} className={`relative overflow-hidden ${i ? "max-md:hidden" : ""}`}><Picture {...props} p={p} first className="absolute inset-0 h-full w-full" /></a>)}</div>
        ) : <div className="h-[46svh] bg-(--shop)" />}
        <div className="px-4 pt-6 md:flex md:items-end md:justify-between md:gap-10 md:px-6 md:pt-8">
          <h1 className="max-w-4xl break-words text-[clamp(2.4rem,7vw,5.5rem)] !font-light !leading-[0.98] !tracking-[-0.045em]">{headline || shop.name}</h1>
          <a href={`${base}/shop`} className="shop-btn mt-5 shrink-0 md:mb-2">Shop all</a>
        </div>
      </section>
      {!items.length ? <Empty {...props} /> : (
        <section className="px-0.5 pt-10 md:pt-14">
          <ul className="grid grid-cols-2 gap-x-0.5 gap-y-9 md:grid-cols-3 lg:grid-cols-4">
            {items.slice(0, 16).map((p) => <li key={p.id} className="[&_h3]:px-3 [&_p]:px-3"><Card {...props} p={p} ratio="aspect-[3/4]" /></li>)}
          </ul>
          {items.length > 16 && <p className="pt-12 text-center"><a href={`${base}/shop`} className="shop-btn-quiet">See all {items.length}</a></p>}
        </section>
      )}
      <About {...props} />
    </main>
  );
}

/** A menu. Sections stay in reach at the top, and each dish has its photo, price and an add button. */
function Counter(props: Props) {
  const { shop, media, base } = props;
  const { headline, description, coverId, address, city } = shop.profile;
  const lead = leads(shop.products).find((p) => p.imageId);
  const cover = coverId ?? lead?.imageId;
  const names = sectionsOf(shop.products);
  const groups = [...names.map((name) => ({ name, items: shop.products.filter((p) => p.section === name) })), { name: names.length ? "More" : "Menu", items: shop.products.filter((p) => !p.section) }].filter((g) => g.items.length);
  const place = [address, city].filter(Boolean).join(", ");
  return (
    <main>
      <section className={`${wide} pt-3 md:pt-5`}>
        <div className="overflow-hidden rounded-[1.75rem] bg-(--shop) text-(--shop-on) md:grid md:min-h-80 md:grid-cols-[1fr_1.2fr]">
          <div className="order-1 flex flex-col justify-end p-6 md:p-9">
            <h1 className="break-words text-[clamp(2.2rem,5.5vw,3.75rem)] !font-extrabold !leading-[0.98]">{headline || shop.name}</h1>
            {description && <p className="mt-3 line-clamp-3 max-w-md leading-snug">{description}</p>}
            {place && <p className="mt-4 font-semibold">{place}</p>}
          </div>
          {cover && <div className="relative order-2 h-52 md:h-auto"><img src={src(media, cover)} alt="" className="absolute inset-0 h-full w-full object-cover" /></div>}
        </div>
      </section>
      {!shop.products.length && <Empty {...props} />}
      {groups.length > 1 && (
        <nav aria-label="Menu" className="sticky top-16 z-10 mt-4 border-b border-(--line) bg-(--page)">
          <ul className={`${wide} flex gap-2 overflow-x-auto py-2.5 [scrollbar-width:none]`}>{groups.map((g, i) => <li key={g.name}><a href={`#menu-${i}`} className="block whitespace-nowrap rounded-full bg-(--tile) px-4 py-2.5 font-semibold hover:bg-(--shop-tint)">{g.name}</a></li>)}</ul>
        </nav>
      )}
      {groups.map((g, i) => (
        <section key={g.name} id={`menu-${i}`} className={`${wide} scroll-mt-32 pt-10`}>
          <h2 className="mb-4 text-3xl">{g.name}</h2>
          <ul className="grid gap-3 md:grid-cols-2 md:gap-4">
            {g.items.map((p) => (
              <li key={p.id} className="relative flex gap-4 rounded-[1.4rem] border border-(--line) p-3 pl-4 hover:border-(--ink)">
                <div className="flex min-w-0 flex-1 flex-col py-1">
                  <h3 className="break-words text-xl !leading-tight"><a href={base + productPath(p)} className="after:absolute after:inset-0 after:rounded-[1.4rem]">{p.name}</a></h3>
                  {p.description && <p className="mt-1 line-clamp-2 text-[15px] leading-snug text-(--muted)">{p.description}</p>}
                  <Price shop={shop} p={p} className="mt-auto pt-3 font-display text-lg font-bold" />
                </div>
                <div className="relative h-32 w-32 shrink-0 overflow-hidden rounded-[1rem]">
                  <Picture {...props} p={p} className="h-full w-full" /><Flag p={p} />
                  {p.stock !== 0 && <AddButton id={p.id} name={p.name} className="absolute bottom-1.5 right-1.5 z-10 grid h-11 w-11 place-items-center rounded-full bg-white text-black hover:bg-(--shop-strong) hover:text-white" />}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}

/** A busy, well-kept store: three offers at the top, sections to tap, then a tight grid. */
function Aisle(props: Props) {
  const { shop, base } = props;
  const { headline, description, coverId } = shop.profile;
  const items = leads(shop.products);
  const [lead, ...others] = items;
  const side = others.slice(0, 2);
  const sale = items.filter((p) => p.wasPriceMinor && p.stock !== 0);
  return (
    <main>
      <section className={`${wide} grid gap-3 pt-3 md:gap-4 md:pt-5 ${side.length === 2 ? "lg:grid-cols-[2fr_1fr]" : ""}`}>
        <div className="relative flex min-h-[19rem] overflow-hidden rounded-(--card-r) bg-(--shop) text-(--shop-on) md:min-h-[26rem]">
          {coverId ? <><Cover {...props} className="absolute inset-0 h-full w-full" /><div aria-hidden className="absolute inset-0 bg-linear-to-r from-black/70 to-black/5" /></> : lead && <Picture {...props} p={lead} first className="absolute inset-y-0 right-0 h-full w-[42%] md:w-1/2" />}
          <div className={`relative flex flex-col justify-end p-5 md:p-9 ${coverId ? "max-w-xl text-white" : lead ? "w-[58%] md:w-1/2" : "max-w-xl"}`}>
            <h1 className="break-words text-[clamp(1.75rem,4.4vw,3.4rem)] !font-extrabold !leading-[1.02]">{headline || shop.name}</h1>
            {description && <p className="mt-3 line-clamp-3 leading-snug max-sm:text-[15px]">{description}</p>}
            {items.length > 0 && <a href={`${base}/shop`} className="mt-5 inline-flex min-h-12 w-fit items-center rounded-full bg-white px-6 font-semibold text-black hover:bg-white/85">Shop now</a>}
          </div>
        </div>
        {side.length === 2 && (
          <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-1">
            {side.map((p) => (
              <a key={p.id} href={base + productPath(p)} className="group relative flex min-h-48 flex-col overflow-hidden rounded-(--card-r) bg-(--tile)">
                <Picture {...props} p={p} className="absolute inset-0 h-full w-full transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none" />
                <span className="relative m-2 mt-auto w-fit max-w-[calc(100%-1rem)] rounded-[0.9rem] bg-white px-3 py-2 leading-tight text-black"><span className="line-clamp-1 font-medium">{p.name}</span><Price shop={shop} p={{ ...p, wasPriceMinor: null }} className="font-display font-bold" /></span>
              </a>
            ))}
          </div>
        )}
      </section>
      {!items.length && <Empty {...props} />}
      {sectionsOf(items).length > 1 && <section className={`${wide} pt-8 md:pt-12`}><Sections {...props} round /></section>}
      {sale.length > 1 && <Block title="Prices down" base={base} className="!pt-10 md:!pt-14"><Shelf {...props} ratio="aspect-square" items={sale.slice(0, 8)} /></Block>}
      {items.length > 0 && <Block title="Everything in store" more={items.length > 20 ? all : undefined} base={base} className="!pt-10 md:!pt-14"><Grid {...props} ratio="aspect-square" cols="grid-cols-2 sm:grid-cols-3 lg:grid-cols-5" gap="gap-x-3 gap-y-6 md:gap-x-4 md:gap-y-8" items={items.slice(0, 20)} /></Block>}
    </main>
  );
}

export const homes: Record<string, (props: Props) => JSX.Element> = { glow: Glow, lounge: Lounge, gallery: Gallery, atelier: Atelier, counter: Counter, aisle: Aisle };
