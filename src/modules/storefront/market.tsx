/** The design every shop starts with. It is laid out like the èki homepage, in the shop's own colour and with only its own goods. */
import { Sort } from "./browse";
import { BagButton } from "./bag";
import { Add, Icon, Mark, off, pick, Picture, Price, productPath, range, reach, sectionPath, sectionsOf, type Product, type Props } from "./parts";
import { Cover, Empty, leads, Sections } from "./shelves";
import { Stage } from "./stage";

const page = "mx-auto w-full max-w-[96rem] px-3 md:px-6";
const h2 = "text-2xl md:text-[1.9rem]";
const Next = () => <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m9 5 7 7-7 7" /></svg>;
const Pin = () => <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s7-6.1 7-11.5A7 7 0 0 0 5 9.500C5 14.900 12 21 12 21ZM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z" /></svg>;
/** As many as fit on one page before "See all" takes over. */
const SHOWN = 60;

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
          <span className="truncate font-display text-2xl font-extrabold leading-tight tracking-[-0.035em] md:max-w-72">{shop.name}</span>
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
    <article className="group relative flex h-full flex-col bg-white text-(--ink) hover:outline-2 hover:outline-(--shop-strong)">
      <div className="relative aspect-square overflow-hidden">
        <Picture {...props} className={`h-full w-full transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transition-none ${out ? "opacity-50" : ""}`} />
        {cut > 0 && <span className="absolute left-0 top-0 bg-[#c8232b] px-2 py-1 text-sm font-semibold leading-none text-white">{cut}% off</span>}
      </div>
      <div className="flex flex-1 flex-col px-2.5 pb-2.5 pt-2.5 md:px-3 md:pb-3">
        <h3 className="line-clamp-2 break-words text-[15px] !font-normal !leading-snug !tracking-normal group-hover:underline md:text-base"><a href={base + productPath(p)} className="after:absolute after:inset-0">{p.name}</a></h3>
        {(out || (p.stock !== null && p.stock <= 5 && !p.variants.length)) && <p className="mt-0.5 text-[15px] font-medium text-[#c8232b]">{out ? "Sold out" : `Only ${p.stock} left`}</p>}
        <div className="mt-auto flex items-end justify-between gap-2 pt-1.5">
          <Price shop={shop} p={p} className="min-w-0 text-lg font-semibold leading-tight md:text-xl" />
          {!out && <Add p={p} base={base} className="relative z-10 -mb-0.5 -mr-0.5 grid h-11 w-11 shrink-0 place-items-center bg-(--shop-tint) text-(--shop-strong) hover:bg-(--shop-strong) hover:text-white" />}
        </div>
      </div>
    </article>
  );
}
/** Beside its photo, so that a few price cuts still fill the row. */
const SaleTag = (props: Props & { p: Product }) => {
  const { shop, base, p } = props;
  return (
    <article className="group relative flex h-full bg-white text-(--ink)">
      <span className="relative w-36 shrink-0 overflow-hidden md:w-44"><Picture {...props} className="aspect-square h-full w-full" /><span className="absolute left-0 top-0 bg-[#c8232b] px-2 py-1 text-sm font-semibold leading-none text-white">{off(p)}% off</span></span>
      <div className="flex min-w-0 flex-1 flex-col p-3 md:p-4">
        <h3 className="line-clamp-2 break-words !font-normal !leading-snug !tracking-normal group-hover:underline"><a href={base + productPath(p)} className="after:absolute after:inset-0">{p.name}</a></h3>
        <div className="mt-auto flex items-end justify-between gap-2 pt-2"><Price shop={shop} p={p} className="text-xl font-semibold leading-tight" /><Add p={p} base={base} className="relative z-10 grid h-11 w-11 shrink-0 place-items-center bg-(--shop-tint) text-(--shop-strong) hover:bg-(--shop-strong) hover:text-white" /></div>
      </div>
    </article>
  );
};
const Goods = ({ items, cols = "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6", ...props }: Props & { items: Product[]; cols?: string }) => (
  <ul className={`grid gap-2 md:gap-3 ${cols}`}>{items.map((p, i) => <li key={p.id} className="min-w-0"><GoodsTag {...props} p={p} first={i < 6} /></li>)}</ul>
);

export function MarketHome(props: Props) {
  const { shop, base } = props;
  const { headline, description, coverId, delivery, city, region } = shop.profile;
  const place = [...new Set([city, region])].filter(Boolean).join(", ");
  const items = leads(shop.products);
  const names = sectionsOf(shop.products);
  const pictured = items.filter((p) => p.imageId && p.stock !== 0);
  const front = pictured[0];
  const beside = pictured.length > 5 ? pictured.slice(1, 3) : [];
  const shown = pictured.slice(beside.length ? 3 : 1, beside.length ? 7 : 5);
  const sale = items.filter((p) => p.wasPriceMinor && p.stock !== 0 && range(p)[0] === range(p)[1]);
  const words = "relative z-10 flex min-w-0 flex-col justify-center p-5 pb-12 md:p-9 md:pb-24";
  const big = "break-words font-display text-[clamp(1.6rem,3.3vw,3rem)] font-extrabold leading-[1.06] tracking-[-0.03em]";
  const go = "mt-5 inline-flex min-h-12 w-fit items-center whitespace-nowrap bg-(--shop-strong) px-4 md:px-6 font-display font-semibold text-white hover:bg-black";
  const picture = coverId || front;
  const slides = [
    <div key="shop" className={`grid ${picture ? "grid-cols-2" : ""}`}>
      <div className={words}><h1 className={`${big} !text-[clamp(1.6rem,3.3vw,3rem)]`}>{headline}</h1>{shop.products.length > 0 && <a href={`${base}/shop`} className={go}>Shop everything</a>}</div>
      {picture && <div className="relative">{coverId ? <Cover {...props} className="absolute inset-0 h-full w-full" /> : <Picture {...props} p={front!} first className="absolute inset-0 h-full w-full" />}</div>}
    </div>,
    ...shown.map((p) => (
      <a key={p.id} href={base + productPath(p)} className="grid grid-cols-2">
        <span className={words}>{p.section && <span className="truncate">{p.section}</span>}<span className={`mt-1 ${big}`}>{p.name}</span><Price shop={shop} p={p} className="mt-3 text-xl font-semibold md:text-2xl" /><span className={`${go} max-md:hidden`}>See it</span></span>
        <span className="relative"><Picture {...props} p={p} className="absolute inset-0 h-full w-full" /></span>
      </a>
    )),
  ];
  const side = names.length > 1;
  return (
    <main className="flex-1 md:pt-4">
      <div className={`${page} grid gap-3 ${side ? "lg:grid-cols-[15rem_minmax(0,1fr)]" : ""} ${beside.length ? (side ? "xl:grid-cols-[16rem_minmax(0,1fr)_17rem]" : "xl:grid-cols-[minmax(0,1fr)_17rem]") : ""}`}>
        {side && (
          <nav aria-label="Browse by section" className="bg-white py-2 max-lg:hidden">
            <ul>{names.slice(0, 9).map((n) => <li key={n}><a href={base + sectionPath(n)} className="flex min-h-12 items-center justify-between gap-2 px-4 font-medium leading-tight hover:bg-(--shop-tint) hover:text-(--shop-strong)"><span className="min-w-0 break-words">{n}</span><Next /></a></li>)}</ul>
            {names.length < 7 && (
              <div className="mt-2 border-t border-(--line) px-4 pt-4 text-[15px] leading-snug">
                {description && <p className="line-clamp-4">{description}</p>}
                {place && <p className="mt-3 flex gap-2.5"><Pin />{place}</p>}
                {delivery && <p className="mt-3 flex gap-2.5"><Icon name="truck" className="h-5 w-5 shrink-0" /><span className="line-clamp-3">{delivery}</span></p>}
                <a href="#contact" className="mt-3 inline-block py-1.5 font-medium underline underline-offset-4 hover:text-(--shop-strong)">Contact and returns</a>
              </div>
            )}
          </nav>
        )}
        <div className="grid min-w-0 max-md:-mx-3"><Stage slides={slides} names={[shop.name, ...shown.map((p) => p.name)]} /></div>
        {beside.length > 0 && <div className={`grid grid-cols-2 gap-3 xl:col-span-1 xl:grid-cols-1 ${side ? "lg:col-span-2" : ""}`}>{beside.map((p) => (
          <a key={p.id} href={base + productPath(p)} className="group flex gap-3 bg-white p-3 hover:outline-2 hover:outline-(--shop-strong) max-sm:flex-col sm:items-center xl:flex-col xl:items-stretch">
            <Picture {...props} p={p} className="aspect-square w-full sm:w-32 xl:aspect-[5/3] xl:w-full" />
            <span className="min-w-0"><span className="line-clamp-1 font-medium group-hover:underline">{p.name}</span><Price shop={shop} p={p} className="font-semibold" /></span>
          </a>
        ))}</div>}
      </div>

      {names.length > 3 && <section aria-labelledby="sections" className={`${page} pt-3`}><div className="bg-white px-4 py-5 md:px-6"><h2 id="sections" className={`${h2} mb-4`}>Shop by section</h2><Sections {...props} round /></div></section>}

      {sale.length > 1 && (
        <section aria-labelledby="sale" className={`${page} pt-3`}>
          <div className="bg-(--shop) p-3 md:p-5">
            <h2 id="sale" className={`${h2} px-1 text-(--shop-on)`}>Prices cut now</h2>
            {sale.length < 5 ? <ul className={`mt-3 grid gap-2 md:gap-3 ${["", "", "md:grid-cols-2", "md:grid-cols-3", "md:grid-cols-2 xl:grid-cols-4"][sale.length]}`}>{sale.map((p) => <li key={p.id}><SaleTag {...props} p={p} /></li>)}</ul> :
            <ul className="-mx-3 mt-3 flex snap-x gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:thin] md:mx-0 md:gap-3 md:px-0">{sale.slice(0, 12).map((p) => <li key={p.id} className="w-40 shrink-0 snap-start md:w-52"><GoodsTag {...props} p={p} /></li>)}</ul>}
          </div>
        </section>
      )}

      {items.length ? (
        <section aria-labelledby="everything" className={`${page} pt-10`}>
          <div className="mb-4 flex items-baseline justify-between gap-4"><h2 id="everything" className={h2}>Everything we sell</h2><span className="shrink-0 text-(--muted)">{items.length === 1 ? "1 item" : `${items.length} items`}</span></div>
          <Goods {...props} items={items.slice(0, SHOWN)} />
          {items.length > SHOWN && <p className="mt-7 text-center"><a href={`${base}/shop`} className="shop-btn">See all {items.length} items</a></p>}
        </section>
      ) : <Empty {...props} />}

      {description && <section aria-labelledby="about" className={`${page} pt-12`}><div className="bg-white p-5 md:p-9"><h2 id="about" className={h2}>About {shop.name}</h2><p className="mt-3 max-w-3xl whitespace-pre-line text-lg">{description}</p></div></section>}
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
            <ul className="bg-white py-2">{["", ...names].map((n) => <li key={n}><a href={base + (n ? sectionPath(n) : "/shop")} aria-current={section === n ? "page" : undefined} className="flex min-h-11 items-center px-4 py-1.5 font-medium leading-tight hover:bg-(--shop-tint) aria-[current=page]:bg-(--shop-strong) aria-[current=page]:text-white">{n || "Everything"}</a></li>)}</ul>
          </nav>
        )}
        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div className="min-w-0"><h1 className="break-words text-2xl md:text-4xl">{q ? `“${q}”` : section || "Shop all"}</h1><p className="mt-1 text-(--muted)" role="status">{items.length === 1 ? "1 product" : `${items.length} products`}</p></div>
            <form action={`${base}/shop`}>{q && <input type="hidden" name="q" value={q} />}{section && <input type="hidden" name="section" value={section} />}<Sort value={sort} /><button className="sr-only">Sort</button></form>
          </div>
          {items.length ? <Goods {...props} items={items} cols={side ? "grid-cols-2 sm:grid-cols-3 xl:grid-cols-5" : undefined} /> : <p className="bg-white px-5 py-10 text-lg">Nothing matches. Try a shorter word, or <a href={`${base}/shop`} className="underline underline-offset-4">see everything</a>.</p>}
        </div>
      </div>
    </main>
  );
}
