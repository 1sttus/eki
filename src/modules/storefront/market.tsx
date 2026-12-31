/** The design every shop starts with. It is laid out like the èki market, in the shop's own colour and with only its own goods. */
import type { CSSProperties } from "react";
import { Sort } from "./browse";
import { BagButton } from "./bag";
import { Add, Icon, Mark, off, pick, Picture, Price, productPath, range, reach, sectionPath, sectionsOf, type Product, type Props } from "./parts";
import { Cover, Empty, leads, newest, Sections } from "./shelves";

const page = "mx-auto w-full max-w-[90rem] px-4 md:px-6";
const h2 = "text-[clamp(1.9rem,3.8vw,3.1rem)]";
/** As many as fit on one page before "See all" takes over. */
const SHOWN = 40;

export function MarketHeader(props: Props) {
  const { shop, base } = props;
  const names = sectionsOf(shop.products);
  const { chat } = reach(shop);
  const link = "flex min-h-11 items-center whitespace-nowrap px-3 font-medium hover:text-(--shop-strong) hover:underline hover:underline-offset-8";
  return (
    <header className="app-bar sticky z-20 border-b border-(--line) bg-white text-(--ink) max-md:-top-14 md:top-0">
      <div className={`${page} flex flex-wrap items-center gap-x-3 gap-y-1 py-2 md:gap-y-2.5 md:py-3 md:gap-x-8`}>
        <a href={base || "/"} className="flex min-w-0 items-center gap-3 max-md:min-h-12 max-md:flex-1">
          <Mark {...props} className="h-10 w-10 md:h-11 md:w-11" />
          <span className="truncate font-display text-[1.9rem] font-medium leading-tight tracking-[-0.02em] md:max-w-80">{shop.name}</span>
        </a>
        <form action={`${base}/shop`} role="search" className="order-last flex w-full border-2 border-(--shop-strong) focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-(--shop-strong) md:order-none md:w-auto md:flex-1">
          {names.length > 1 && <select name="section" aria-label="Section" className="max-w-44 border-r border-(--line) bg-white px-3 text-[15px] max-lg:hidden"><option value="">All sections</option>{names.map((n) => <option key={n}>{n}</option>)}</select>}
          <input type="search" name="q" maxLength={60} aria-label="Search this shop" placeholder={`Search ${shop.name}`} className="min-h-11 w-full min-w-0 flex-1 bg-white px-4 placeholder:text-(--muted) focus:outline-none" />
          <button className="flex items-center gap-2 bg-(--shop-strong) px-4 font-medium text-white hover:bg-(--ink) md:px-6"><Icon name="search" /><span className="max-md:sr-only">Search</span></button>
        </form>
        <div className="ml-auto flex shrink-0 items-center max-md:hidden">
          {chat && <a href={chat} rel="noreferrer" className={`${link} gap-2 max-md:px-2`}><Icon name="chat" /><span className="max-xl:sr-only">Ask the shop</span></a>}
          <BagButton badge="left-5 top-0" className="flex min-h-11 items-center gap-2 px-2 font-medium hover:text-(--shop-strong)"><Icon name="bag" /><span className="max-md:sr-only">Cart</span></BagButton>
        </div>
      </div>
      {names.length > 0 && (
        <nav aria-label="Sections" className={`${page} pb-1.5`}>
          <ul className="-mx-3 flex overflow-x-auto [scrollbar-width:none]">
            <li><a href={`${base}/shop`} className={link}>Everything</a></li>
            {names.map((n) => <li key={n}><a href={base + sectionPath(n)} className={link}>{n}</a></li>)}
            {shop.products.length > 8 && <li><a href={`${base}/shop?sort=new`} className={link}>New in</a></li>}
          </ul>
        </nav>
      )}
    </header>
  );
}

/** One product: photo, name, price, and a button that puts it straight in the bag. */
export function GoodsTag(props: Props & { p: Product; first?: boolean }) {
  const { shop, base, p } = props;
  const out = p.stock === 0, cut = p.wasPriceMinor && range(p)[0] === range(p)[1] ? off(p) : 0;
  return (
    <article className="group relative flex h-full flex-col text-(--ink)">
      <div className="relative aspect-square overflow-hidden bg-(--tile)">
        <Picture {...props} className={`h-full w-full transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transition-none ${out ? "opacity-50" : ""}`} />
        {cut > 0 && <span className="absolute left-0 top-0 bg-[#c8232b] px-2 py-1 text-sm font-semibold leading-none text-white">{cut}% off</span>}
      </div>
      <div className="flex flex-1 flex-col pt-3">
        <h3 className="line-clamp-2 break-words font-sans text-[15px] !font-normal !leading-snug !tracking-normal group-hover:underline md:text-base"><a href={base + productPath(p)} className="after:absolute after:inset-0">{p.name}</a></h3>
        {(out || (p.stock !== null && p.stock <= 5 && !p.variants.length)) && <p className="mt-0.5 text-[15px] font-medium text-[#c8232b]">{out ? "Sold out" : `Only ${p.stock} left`}</p>}
        <div className="mt-auto flex items-end justify-between gap-2 pt-1.5">
          <Price shop={shop} p={p} className="min-w-0 text-lg font-semibold leading-tight md:text-xl" />
          {!out && <Add p={p} base={base} className="relative z-10 -mb-0.5 -mr-0.5 grid h-11 w-11 shrink-0 place-items-center rounded-full bg-(--shop-tint) text-(--shop-strong) hover:bg-(--shop-strong) hover:text-white" />}
        </div>
      </div>
    </article>
  );
}
const Goods = ({ items, cols = "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5", ...props }: Props & { items: Product[]; cols?: string }) => (
  <ul className={`grid gap-x-3 gap-y-8 md:gap-x-5 md:gap-y-10 ${cols}`}>{items.map((p, i) => <li key={p.id} className="min-w-0"><GoodsTag {...props} p={p} first={i < 6} /></li>)}</ul>
);

/** A row to swipe on a phone, one full line on a wide screen. */
const Row = ({ items, ...props }: Props & { items: Product[] }) => (
  <ul className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:gap-5 md:px-0 lg:overflow-visible">
    {items.map((p) => <li key={p.id} className="w-[44%] shrink-0 snap-start sm:w-[30%] lg:w-[calc((100%-5rem)/5)]"><GoodsTag {...props} p={p} /></li>)}
  </ul>
);
const Head = ({ id, title, more, base }: { id: string; title: string; more?: { href: string; text: string }; base: string }) => (
  <div className="mb-5 flex items-baseline justify-between gap-5 md:mb-8"><h2 id={id} className={`min-w-0 break-words ${h2}`}>{title}</h2>{more && <a href={base + more.href} className="shrink-0 py-1.5 font-medium underline decoration-1 underline-offset-4 hover:decoration-2">{more.text}</a>}</div>
);

export function MarketHome(props: Props) {
  const { shop, base } = props;
  const { headline, description, coverId } = shop.profile;
  const items = leads(shop.products);
  const names = sectionsOf(shop.products);
  const pictured = items.filter((p) => p.imageId && p.stock !== 0);
  const front = pictured[0];
  const beside = pictured.slice(coverId ? 0 : 1, coverId ? 2 : 3);
  const sale = items.filter((p) => p.wasPriceMinor && p.stock !== 0 && range(p)[0] === range(p)[1]);
  // A row for each section that can fill one. Below that everything is already in sight.
  const rows = items.length > 10 ? names.map((name) => ({ name, items: items.filter((p) => p.section === name) })).filter((r) => r.items.length > 2).slice(0, 6) : [];
  const [feature] = pictured.filter((p) => p !== front && !beside.includes(p) && p.description.length > 40);
  const part = `${page} pt-14 md:pt-24`;
  return (
    <main className="flex-1">
      <section className="bg-(--shop-tint)">
        <span aria-hidden className="awning relative z-10 h-12 md:h-16" style={{ "--awning": "var(--shop)", "--awning-pale": "white" } as CSSProperties} />
        <div className={`${page} -mt-5 grid ${front || coverId ? "md:grid-cols-2 md:gap-10" : ""}`}>
          <div className="flex min-w-0 flex-col justify-center pb-9 pt-6 md:py-20">
            <h1 className="max-w-[13ch] break-words text-[clamp(2.7rem,6.2vw,5.6rem)] !leading-[0.95]">{headline}</h1>
            {description && <p className="mt-4 line-clamp-3 max-w-md text-lg leading-snug md:mt-6 md:text-xl">{description}</p>}
            {items.length > 0 && <p className="mt-6 flex flex-wrap gap-3 md:mt-8"><a href={`${base}/shop`} className="shop-btn">Shop everything</a>{names.length > 1 && <a href="#sections" className="shop-btn-quiet max-md:hidden">Browse sections</a>}</p>}
          </div>
          {(front || coverId) && (
            <div className="relative -mx-4 min-h-[17rem] overflow-hidden max-md:order-first md:mx-0 md:-mr-6 md:min-h-[clamp(26rem,64vh,38rem)]">
              {coverId ? <Cover {...props} className="absolute inset-0 h-full w-full" /> : <><Picture {...props} p={front!} first className="absolute inset-0 h-full w-full" />
                <a href={base + productPath(front!)} className="absolute bottom-4 left-4 flex max-w-[80%] flex-col bg-white px-4 py-2.5 text-(--ink) hover:underline"><span className="truncate font-medium">{front!.name}</span><Price shop={shop} p={front!} className="font-semibold" /></a></>}
            </div>
          )}
        </div>
      </section>

      {!items.length && <Empty {...props} />}

      {names.length > 1 && <section id="sections" aria-label="Shop by section" className={`${page} scroll-mt-36 pt-10 md:pt-16`}><Sections {...props} round={names.length > 3} /></section>}

      {items.length > 10 && <section aria-labelledby="new" className={part}><Head id="new" title="New in" more={{ href: "/shop?sort=new", text: "See all new" }} base={base} /><Row {...props} items={newest(items).slice(0, 5)} /></section>}

      {beside.length === 2 && items.length > 4 && (names.length > 3 || names.length < 2) && (
        <section aria-label="Picked by the shop" className={`${page} grid gap-3 pt-14 md:grid-cols-2 md:gap-5 md:pt-24`}>
          {beside.map((p) => (
            <a key={p.id} href={base + productPath(p)} className="group relative block overflow-hidden bg-(--shop-tint)">
              <Picture {...props} p={p} className="aspect-[4/3] w-full transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none" />
              <span className="relative flex items-end justify-between gap-5 bg-(--shop-tint) p-4 text-black md:p-6"><span className="min-w-0"><span className="block break-words font-display text-[1.7rem] leading-[1.05] md:text-[2.2rem]">{p.name}</span><Price shop={shop} p={p} className="mt-1.5 font-semibold" /></span><span className="shrink-0 font-medium underline underline-offset-4">See it</span></span>
            </a>
          ))}
        </section>
      )}

      {sale.length > 2 && items.length > 8 && <section aria-labelledby="sale" className={part}><Head id="sale" title="Prices cut now" base={base} /><Row {...props} items={sale.slice(0, 5)} /></section>}

      {rows.map((r, i) => <section key={r.name} aria-labelledby={`row-${i}`} className={part}><Head id={`row-${i}`} title={r.name} more={r.items.length > 5 ? { href: sectionPath(r.name), text: `All ${r.items.length}` } : undefined} base={base} /><Row {...props} items={r.items.slice(0, 5)} /></section>)}

      {feature && items.length > 8 && (
        <section aria-labelledby="feature" className="mt-14 bg-(--shop) text-(--shop-on) md:mt-24">
          <div className={`${page} grid md:grid-cols-2 md:gap-10`}>
            <Picture {...props} p={feature} className="aspect-square w-full max-md:-mx-4 max-md:w-[calc(100%+2rem)] md:aspect-auto md:h-full md:max-h-[36rem]" />
            <div className="flex flex-col items-start justify-center py-9 md:py-20"><h2 id="feature" className="break-words text-[clamp(2.3rem,4.8vw,4.2rem)]">{feature.name}</h2><p className="mt-4 line-clamp-5 max-w-md text-lg leading-snug">{feature.description}</p><Price shop={shop} p={feature} className="mt-5 text-2xl font-semibold [&_s]:!text-current" /><a href={base + productPath(feature)} className="mt-6 inline-flex min-h-12 items-center bg-white px-6 font-semibold text-black hover:bg-black hover:text-white">See it</a></div>
          </div>
        </section>
      )}

      {items.length > 0 && (
        <section aria-labelledby="everything" className={part}>
          <div className="mb-5 flex items-baseline justify-between gap-4 md:mb-8"><h2 id="everything" className={h2}>Everything we sell</h2><span className="shrink-0 text-(--muted)">{items.length === 1 ? "1 item" : `${items.length} items`}</span></div>
          <Goods {...props} items={items.slice(0, SHOWN)} cols={items.length < 5 ? "grid-cols-2 lg:grid-cols-4" : undefined} />
          {items.length > SHOWN && <p className="mt-10 text-center"><a href={`${base}/shop`} className="shop-btn">See all {items.length} items</a></p>}
        </section>
      )}
    </main>
  );
}

/** Everything, one section, or what a search found, with the sections down the side. */
export function MarketListing({ q, section, sort, ...props }: Props & { q: string; section: string; sort: string }) {
  const { shop, base } = props;
  const names = sectionsOf(shop.products);
  const items = pick([...shop.products], { q, section, sort });
  const side = names.length > 1;
  return (
    <main className={`${page} flex-1 pt-4 md:pt-8`}>
      <div className={side ? "lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-6" : ""}>
        {side && (
          <nav aria-label="Sections" className="max-lg:hidden">
            <ul>{["", ...names].map((n) => <li key={n}><a href={base + (n ? sectionPath(n) : "/shop")} aria-current={section === n ? "page" : undefined} className="flex min-h-11 items-center px-4 py-1.5 font-medium leading-tight hover:bg-(--shop-tint) aria-[current=page]:bg-(--shop-strong) aria-[current=page]:text-white">{n || "Everything"}</a></li>)}</ul>
          </nav>
        )}
        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div className="min-w-0"><h1 className="break-words text-[clamp(2.1rem,5vw,3.8rem)]">{q ? `“${q}”` : section || "Shop all"}</h1><p className="mt-1 text-(--muted)" role="status">{items.length === 1 ? "1 product" : `${items.length} products`}</p></div>
            <form action={`${base}/shop`}>{q && <input type="hidden" name="q" value={q} />}{section && <input type="hidden" name="section" value={section} />}<Sort value={sort} /><button className="sr-only">Sort</button></form>
          </div>
          {items.length ? <Goods {...props} items={items} cols={side ? "grid-cols-2 sm:grid-cols-3 xl:grid-cols-4" : undefined} /> : <p className="bg-white px-5 py-10 text-lg">Nothing matches. Try a shorter word, or <a href={`${base}/shop`} className="underline underline-offset-4">see everything</a>.</p>}
        </div>
      </div>
    </main>
  );
}
