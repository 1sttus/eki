/**
 * Shop fronts made for one trade each. The layouts are adapted from free templates by 8B (https://8b.com), used under the
 * MIT licence. The notice is in docs/third-party.md. Everything shown comes from the seller's own shop.
 */
import type { CSSProperties, ReactNode } from "react";
import { Add, Block, Flag, Grid, Picture, Price, productPath, sectionPath, sectionsOf, wide, type Product, type Props } from "./parts";
import { all, Cover, Empty, leads, newest, Shelves } from "./shelves";

const Arrow = ({ className = "h-5 w-5" }: { className?: string }) => <svg viewBox="0 0 24 24" aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
/** The cover photo, or else the first product, linked to its page. */
function Star(props: Props & { p: Product | undefined; className: string }) {
  const { shop, p, className, base } = props;
  if (shop.profile.coverId) return <Cover {...props} className={className} />;
  return p ? <a href={base + productPath(p)} className="contents"><Picture {...props} p={p} first className={className} /></a> : null;
}
/** A caption's size: large when it is short, and small enough for its longest word to fit a phone. */
const sized = (text: string, rem: number): CSSProperties => {
  const longest = Math.max(...text.split(/\s+/).map((w) => w.length), 5);
  const top = Math.min(rem, (rem * 34) / Math.max(text.length, 30));
  return { fontSize: `clamp(2rem, ${Math.min(15, 120 / longest).toFixed(1)}vw, ${top.toFixed(2)}rem)` };
};
const groupsOf = (items: Product[]) => {
  const names = sectionsOf(items);
  return [...names.map((name) => ({ name, items: items.filter((p) => p.section === name) })), { name: names.length ? "More" : "", items: items.filter((p) => !p.section) }].filter((g) => g.items.length);
};
const AddRound = ({ p, base, className = "" }: { p: Product; base: string; className?: string }) =>
  p.stock === 0 ? null : <Add p={p} base={base} className={`z-10 grid h-11 w-11 shrink-0 place-items-center rounded-full bg-(--ink) text-(--page) hover:bg-(--shop-strong) hover:text-white ${className}`} />;

/** Fashion. The caption runs across the page and over the photo in front of it. */
export function Runway(props: Props) {
  const { shop, base } = props;
  const { headline, description } = shop.profile;
  const items = leads(shop.products);
  const [lead, second] = items;
  const names = sectionsOf(items);
  // A long caption set across a photo cannot be read, so it goes underneath.
  const across = headline.length <= 44;
  return (
    <main>
      <section className="relative isolate overflow-hidden border-y border-(--line)">
        <div aria-hidden className="absolute inset-0 -z-10 mx-auto grid max-w-7xl grid-cols-4 max-md:hidden">{[0, 1, 2, 3].map((i) => <i key={i} className={i ? "border-l border-(--line)" : ""} />)}</div>
        <div className="relative mx-auto flex max-w-7xl flex-col px-4 pb-8 pt-5 md:min-h-[min(47rem,calc(100svh-5rem))] md:px-6 md:pb-10 md:pt-6">
          <div className="flex items-start justify-between gap-6 max-md:hidden">
            {second ? <a href={base + productPath(second)} className="flex w-52 items-center gap-3 font-medium leading-tight hover:underline"><Picture {...props} p={second} className="h-16 w-16 shrink-0 rounded-[0.8rem]" />{second.name}</a> : <span />}
            {description && <p className="line-clamp-4 w-60 leading-snug text-(--muted)">{description}</p>}
          </div>
          <div className={`mx-auto aspect-[4/5] w-[78%] overflow-hidden bg-(--shop) md:absolute md:inset-y-0 md:left-[33%] md:my-6 md:aspect-auto md:w-[34%] ${across ? "md:h-[calc(100%-8.5rem)]" : "md:h-[calc(100%-20rem)]"}`}><Star {...props} p={lead} className="h-full w-full object-cover" /></div>
          {/* The same words twice: solid on the page, and hollow where they cross the photo. */}
          <div className={`pointer-events-none relative text-center font-display font-black uppercase leading-[0.86] tracking-[-0.04em] [word-spacing:0.06em] md:-mx-6 md:mt-auto md:pb-2 ${across ? "-mt-[24vw]" : "mt-6"}`} style={sized(headline, 8.5)}>
            <h1 className="![font-size:inherit] !font-black !leading-[inherit] !tracking-[inherit]">{headline}</h1>
            {across && <p aria-hidden className="absolute inset-0 text-balance text-white [-webkit-text-stroke:0.1em_#111] md:[-webkit-text-stroke:0.045em_#111] [clip-path:inset(-20%_11%_-20%_11%)] [paint-order:stroke_fill] md:[clip-path:inset(-20%_33%_-20%_33%)]">{headline}</p>}
          </div>
          <div className="relative mt-8 flex justify-center"><a href={`${base}/shop`} className="shop-btn">Shop all</a></div>
        </div>
      </section>
      {!items.length ? <Empty {...props} /> : (
        <>
          {names.length > 1 && (
            <nav aria-label="Browse" className={`${wide} pt-12 md:pt-20`}>
              <ul className="flex flex-wrap gap-x-6 gap-y-1 font-display text-[clamp(2.1rem,7vw,5rem)] font-black leading-[1.02] tracking-[-0.045em]">
                {names.map((name) => <li key={name} className="min-w-0"><a href={base + sectionPath(name)} className="break-words text-(--muted) hover:text-(--ink)">{name}<sup className="ml-1 font-sans text-base font-medium tracking-normal">{items.filter((p) => p.section === name).length}</sup></a></li>)}
              </ul>
            </nav>
          )}
          <Block title="New in" more={items.length > 12 ? all : undefined} base={base}><Grid {...props} ratio="aspect-[3/4]" cols="grid-cols-2 lg:grid-cols-4" items={newest(items).slice(0, 12)} /></Block>
        </>
      )}
      {description && <section className="mt-16 bg-(--shop) text-(--shop-on) md:mt-24"><p className={`${wide} max-w-5xl whitespace-pre-line py-14 font-display text-[clamp(1.6rem,4.4vw,3.2rem)] font-extrabold !leading-[1.08] tracking-[-0.03em] md:py-24`}>{description}</p></section>}
    </main>
  );
}

const icing = ["#ffd24a", "#a58bf0", "#ffb3dc", "#79dfe3", "#f9a220", "#b9e07a"];
const tilts = ["-rotate-3", "rotate-2", "-rotate-2", "rotate-3", "-rotate-1", "rotate-2"];
/** Cakes and bakery. A white box lid with the caption, and a tray of iced cards sliding out from under it. */
export function Oven(props: Props) {
  const { shop, base } = props;
  const { headline, description } = shop.profile;
  const items = leads(shop.products);
  const tray = items.slice(0, 6);
  const rest = items.length > 6 ? groupsOf(items) : [];
  return (
    <main className="overflow-x-clip">
      <section className="m-2.5 mt-0 overflow-hidden rounded-[1.75rem] bg-(--shop-tint) px-3 pt-3 md:m-4 md:mt-0 md:rounded-[2.25rem] md:pt-8">
        <div className="relative mx-auto max-w-4xl rounded-t-[1.75rem] bg-white bg-[radial-gradient(var(--shop-strong)_1.4px,transparent_1.8px)] bg-[length:14px_14px] px-3 pb-24 pt-8 text-center md:rounded-t-[2.5rem] md:pb-36 md:pt-14">
          <div className="mx-auto max-w-2xl rounded-[2rem] bg-white px-3 py-5 shadow-[0_0_2.5rem_2rem_#fff]">
            <h1 className="break-words !font-extrabold !leading-[0.98] !tracking-[-0.045em]" style={sized(headline, 4.9)}>{headline}</h1>
            {description && <p className="mx-auto mt-4 line-clamp-4 max-w-md text-lg leading-snug">{description}</p>}
            <a href={`${base}/shop`} className="mt-6 inline-flex gap-1 font-display font-bold"><span className="flex min-h-12 items-center rounded-xl bg-(--shop) px-6 text-(--shop-on)">See what is baking</span><span className="grid w-12 place-items-center rounded-xl bg-(--ink) text-white"><Arrow /></span></a>
          </div>
        </div>
        {shop.profile.coverId && <Cover {...props} className="relative mx-auto -mt-16 mb-24 block aspect-[16/9] w-full max-w-4xl rounded-[1.75rem] md:-mt-24 md:mb-32" />}
        {tray.length > 0 && (
          <ul className="relative -mx-3 -mt-16 flex snap-x gap-2.5 overflow-x-auto px-5 pb-8 pt-4 [scrollbar-width:none] md:-mt-24 md:pb-12 xl:justify-center">
            {tray.map((p, i) => (
              <li key={p.id} className={`relative flex w-[13.5rem] shrink-0 snap-center flex-col rounded-[1.5rem] p-2.5 text-(--ink) transition-transform hover:rotate-0 motion-reduce:transition-none ${tilts[i]}`} style={{ background: icing[i] }}>
                <div className="relative overflow-hidden rounded-[1.1rem] bg-white"><Picture {...props} p={p} first={i < 3} className="aspect-[5/6] w-full" /><Flag p={p} /></div>
                <h2 className="mt-3 line-clamp-2 px-1 text-[1.45rem] !font-extrabold !leading-[1.02]"><a href={base + productPath(p)} className="after:absolute after:inset-0">{p.name}</a></h2>
                <div className="mt-auto flex items-end justify-between px-1 pb-0.5 pt-3"><Price shop={shop} p={p} className="min-w-0 text-lg font-bold" /><AddRound p={p} base={base} className="relative" /></div>
              </li>
            ))}
          </ul>
        )}
      </section>
      {!items.length && <Empty {...props} />}
      {rest.map((g, i) => (
        <section key={g.name} className="mx-2.5 mt-2.5 rounded-[1.75rem] px-4 py-8 md:mx-4 md:mt-4 md:rounded-[2.25rem] md:px-8 md:py-12" style={{ background: `color-mix(in srgb, ${icing[i % 6]} 38%, #fff)` }}>
          <h2 className="mx-auto mb-5 max-w-7xl text-[clamp(2rem,6vw,3.5rem)] !font-extrabold">{g.name || "Everything we bake"}</h2>
          <div className="mx-auto max-w-7xl"><Grid {...props} ratio="aspect-square" items={g.items.slice(0, 8)} /></div>
        </section>
      ))}
    </main>
  );
}

/** Restaurants and street food. Half photo, half caption, then a chequerboard menu. */
export function Grill(props: Props) {
  const { shop, base } = props;
  const { headline, description, address, city } = shop.profile;
  const items = leads(shop.products);
  const board = items.slice(0, 6);
  const rest = items.slice(6);
  const place = [address, city].filter(Boolean).join(", ");
  const names = sectionsOf(items).slice(0, 5);
  return (
    <main>
      <section className="bg-(--night) text-(--glow) md:grid md:min-h-[min(44rem,calc(100svh-4rem))] md:grid-cols-2">
        <div className="relative aspect-square overflow-hidden bg-white md:aspect-auto"><Star {...props} p={items[0]} className="absolute inset-0 h-full w-full object-cover" /></div>
        <div className="flex flex-col justify-center px-5 py-10 md:px-12 lg:px-16">
          <h1 className="break-words !font-extrabold !leading-[0.9] !tracking-[-0.035em] [font-stretch:78%]" style={sized(headline, 6.6)}>{headline}</h1>
          {description && <p className="mt-6 line-clamp-5 max-w-md text-lg leading-snug text-white">{description}</p>}
          {names.length > 1 && <ul className="mt-6 space-y-1.5 text-white">{names.map((name) => <li key={name} className="flex items-center gap-3"><i aria-hidden className="h-2.5 w-2.5 rotate-45 bg-(--glow)" /><a href={base + sectionPath(name)} className="underline-offset-4 hover:underline">{name}</a></li>)}</ul>}
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3"><a href="#menu" className="flex min-h-13 items-center gap-3 rounded-full bg-(--glow) py-1.5 pl-6 pr-2 font-display text-lg font-bold text-(--night) hover:bg-white">See the menu<span className="grid h-10 w-10 place-items-center rounded-full border-2 border-current"><Arrow className="h-5 w-5 rotate-90" /></span></a>{place && <span className="text-white">{place}</span>}</div>
        </div>
      </section>
      {!items.length && <Empty {...props} />}
      {board.length > 0 && (
        <section id="menu" className="scroll-mt-16">
          <h2 className="px-5 py-8 text-center text-[clamp(2.4rem,8vw,5rem)] !font-extrabold !leading-[0.92] [font-stretch:78%] md:py-12">The menu</h2>
          <ul className="grid lg:grid-cols-2">
            {board.map((p, i) => (
              <li key={p.id} className="relative grid min-h-56 grid-cols-2 md:min-h-80">
                <div className={`flex min-w-0 flex-col p-4 md:p-8 ${i % 2 ? "bg-(--night) text-(--glow)" : "bg-(--glow) text-(--night)"} ${i % 4 > 1 ? "lg:order-2" : ""} ${i % 2 ? "max-lg:order-2" : ""}`}>
                  <h3 className="break-words text-2xl !font-extrabold !leading-[0.95] [font-stretch:82%] md:text-4xl"><a href={base + productPath(p)} className="after:absolute after:inset-0">{p.name}</a></h3>
                  {p.description && <p className="mt-3 line-clamp-3 leading-snug max-md:text-[15px]">{p.description}</p>}
                  <div className="mt-auto flex items-end justify-between gap-2 pt-4 [&_s]:text-inherit"><Price shop={shop} p={p} className="font-display text-xl font-bold md:text-2xl" />{p.stock !== 0 && <Add p={p} base={base} className="relative z-10 grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-current hover:bg-white hover:text-black" />}</div>
                </div>
                <div className="relative overflow-hidden bg-white"><Picture {...props} p={p} className="absolute inset-0 h-full w-full" /><Flag p={p} /></div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {rest.length > 0 && groupsOf(rest).map((g) => <Block key={g.name} title={g.name && g.name !== "More" ? g.name : "Also on the menu"} base={base}><Grid {...props} ratio="aspect-square" items={g.items} /></Block>)}
    </main>
  );
}

/** Groceries. The caption stands in the open over a wide photo, with one square note in the shop's colour. */
export function Harvest(props: Props) {
  const { shop, base } = props;
  const { headline, description, coverId } = shop.profile;
  const items = leads(shop.products);
  const crates = items.filter((p) => p.imageId).slice(0, 4);
  const groups = groupsOf(items);
  return (
    <main>
      <section className="relative overflow-hidden bg-(--shop-tint)">
        {coverId && <Cover {...props} className="absolute inset-0 h-full w-full" />}
        <div className={`relative flex flex-col ${coverId ? "min-h-[min(46rem,calc(100svh-4rem))] justify-between bg-linear-to-b from-black/70 via-transparent text-white" : "md:min-h-[min(44rem,calc(100svh-4rem))]"}`}>
          <h1 className="max-w-5xl break-words px-4 pb-8 pt-8 !font-normal !leading-[1.02] !tracking-[-0.045em] md:px-6 md:pt-10" style={sized(headline, 5.6)}>{headline}</h1>
          {!coverId && crates.length > 0 && (
            <ul className="grid flex-1 grid-cols-2 md:grid-cols-4">{crates.map((p, i) => <li key={p.id} className={`group relative overflow-hidden ${i > 1 ? "max-md:hidden" : ""}`}><Picture {...props} p={p} first className="aspect-square h-full w-full transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none" /><a href={base + productPath(p)} className="absolute left-3 top-3 max-w-[calc(100%-1.5rem)] truncate bg-white px-3 py-1.5 font-medium text-black after:absolute">{p.name}</a></li>)}</ul>
          )}
          <div className={`relative bg-(--shop) p-5 text-(--shop-on) md:m-6 md:max-w-sm md:p-6 ${coverId ? "m-4 self-stretch md:self-end" : "md:absolute md:bottom-0 md:right-0"}`}>
            {description && <p className="mb-5 line-clamp-4 text-lg leading-snug">{description}</p>}
            <a href={`${base}/shop`} className="inline-flex min-h-12 items-center gap-2.5 rounded-full bg-(--ink) px-6 font-semibold text-white hover:bg-black">Start shopping<Arrow /></a>
          </div>
        </div>
      </section>
      {!items.length && <Empty {...props} />}
      {groups.length > 1 && (
        <nav aria-label="Aisles" className="sticky top-16 z-10 border-b border-(--line) bg-(--page)"><ul className={`${wide} flex gap-7 overflow-x-auto [scrollbar-width:none]`}>{groups.map((g, i) => <li key={g.name}><a href={`#aisle-${i}`} className="block whitespace-nowrap py-4 text-lg font-medium underline-offset-8 hover:underline">{g.name}</a></li>)}</ul></nav>
      )}
      {groups.map((g, i) => (
        <section key={g.name} id={`aisle-${i}`} className={`${wide} scroll-mt-32 pt-10 md:pt-16 lg:grid lg:grid-cols-[14rem_1fr] lg:gap-8`}>
          <h2 className="mb-5 break-words text-[clamp(1.9rem,5vw,2.75rem)] !font-normal lg:sticky lg:top-36 lg:self-start">{g.name || "Everything today"}</h2>
          <ul className="border-t border-(--line)">
            {g.items.map((p) => (
              <li key={p.id} className="relative flex items-center gap-4 border-b border-(--line) py-3 hover:bg-(--shop-tint) md:gap-6">
                <div className="relative h-24 w-24 shrink-0 overflow-hidden bg-(--tile) md:h-28 md:w-36"><Picture {...props} p={p} className="h-full w-full" /></div>
                <div className="min-w-0 flex-1 md:grid md:grid-cols-[1fr_auto] md:items-center md:gap-8">
                  <div className="min-w-0"><h3 className="break-words text-xl !font-medium !leading-tight md:text-2xl"><a href={base + productPath(p)} className="after:absolute after:inset-0">{p.name}</a></h3>{p.description && <p className="mt-1 line-clamp-1 text-(--muted)">{p.description}</p>}</div>
                  <Price shop={shop} p={p} className="mt-1 text-lg font-medium md:mt-0 md:text-xl" />
                </div>
                {p.stock === 0 ? <span className="pr-3 text-(--muted)">Sold out</span> : <AddRound p={p} base={base} className="relative mr-1 md:mr-3" />}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}

/** Electronics. The lead product stands in front of a white panel, with its details in the corner. */
export function Signal(props: Props) {
  const { shop, base } = props;
  const { headline, description, coverId } = shop.profile;
  const items = leads(shop.products);
  const [lead, second, ...others] = items;
  const bench = [second, ...others].filter((p) => p !== undefined);
  return (
    <main className={`${wide} !max-w-[88rem]`}>
      <section className="relative pt-3 md:min-h-[min(46rem,calc(100svh-5rem))] md:pt-6">
        <h1 className="relative z-10 max-w-3xl break-words !font-medium !leading-none !tracking-[-0.045em] md:w-3/5" style={sized(headline, 5.2)}>{headline}</h1>
        {coverId ? <Cover {...props} className="mt-6 aspect-[4/3] w-full rounded-[2rem] md:aspect-[2/1]" /> : lead ? (
          <div className="relative mt-6 rounded-[2rem] bg-white md:absolute md:inset-x-0 md:bottom-0 md:top-44 md:mt-0">
            <Picture {...props} p={lead} first className="mx-auto aspect-square w-[88%] rounded-[1.5rem] mix-blend-multiply md:absolute md:bottom-4 md:left-[52%] md:h-[118%] md:w-auto md:-translate-x-1/2" />
            <div className="relative max-w-xs p-6 pt-2 md:absolute md:bottom-0 md:left-0 md:rounded-tr-[2rem] md:bg-(--page) md:pb-0 md:pl-0 md:pt-8">
              <h2 className="break-words text-3xl !font-medium !leading-none md:text-4xl"><a href={base + productPath(lead)} className="hover:underline hover:decoration-2 hover:underline-offset-8">{lead.name}</a></h2>
              {lead.description && <p className="mt-3 line-clamp-3 leading-snug text-(--muted)">{lead.description}</p>}
              <Price shop={shop} p={lead} className="mt-4 text-2xl font-medium" />
              <div className="mt-5 flex items-center gap-2.5">{lead.stock !== 0 && <Add p={lead} base={base} className="shop-btn">Add to bag</Add>}<a href={`${base}/shop`} aria-label="Shop all" className="grid h-12 w-12 place-items-center rounded-full bg-(--shop) text-(--shop-on) hover:bg-(--ink) hover:text-white"><Arrow className="h-5 w-5 -rotate-45" /></a></div>
            </div>
            {second && <a href={base + productPath(second)} className="absolute bottom-4 right-4 hidden w-64 items-center gap-3 rounded-[1.4rem] bg-(--page) p-2.5 hover:outline-2 hover:outline-(--ink) lg:flex"><Picture {...props} p={second} className="h-20 w-20 shrink-0 rounded-[1rem]" /><span className="min-w-0 leading-tight"><span className="line-clamp-2 font-medium">{second.name}</span><Price shop={shop} p={{ ...second, wasPriceMinor: null }} className="mt-1 text-(--muted)" /></span></a>}
          </div>
        ) : <Empty {...props} />}
      </section>
      {sectionsOf(items).length > 1 && <nav aria-label="Browse" className="pt-10 md:pt-14"><ul className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">{sectionsOf(items).map((name) => <li key={name}><a href={base + sectionPath(name)} className="block whitespace-nowrap rounded-full bg-white px-6 py-3 text-lg font-medium hover:bg-(--ink) hover:text-white">{name}</a></li>)}</ul></nav>}
      {bench.length > 0 && (
        <section className="pt-10 md:pt-14">
          <h2 className="mb-5 text-[clamp(1.9rem,5vw,3rem)] !font-medium md:mb-7">On the shelf</h2>
          <ul className="grid grid-cols-2 gap-2.5 md:auto-rows-fr md:gap-4 lg:grid-cols-4">
            {bench.slice(0, 14).map((p, i) => (
              <li key={p.id} className={`group relative flex flex-col rounded-[1.5rem] bg-white p-3 md:rounded-[2rem] md:p-5 ${i % 7 === 0 ? "col-span-2" : ""}`}>
                <div className="relative min-h-0 flex-1"><Picture {...props} p={p} className={`mx-auto w-full rounded-[1rem] !object-contain mix-blend-multiply transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none ${i % 7 === 0 ? "h-60 md:h-72" : "aspect-square md:h-72"}`} /><Flag p={p} /></div>
                <div className="flex items-end justify-between gap-2 pt-3"><div className="min-w-0"><h3 className="line-clamp-2 !font-medium !leading-snug !tracking-normal md:text-lg"><a href={base + productPath(p)} className="after:absolute after:inset-0">{p.name}</a></h3><Price shop={shop} p={p} className="mt-0.5 text-(--muted) md:text-lg" /></div><AddRound p={p} base={base} className="relative" /></div>
              </li>
            ))}
          </ul>
          {bench.length > 14 && <p className="pt-8 text-center"><a href={`${base}/shop`} className="shop-btn-quiet">Shop all</a></p>}
        </section>
      )}
      {description && <p className="max-w-4xl whitespace-pre-line pt-16 font-display text-[clamp(1.5rem,3.6vw,2.6rem)] leading-tight tracking-[-0.025em] md:pt-24">{description}</p>}
    </main>
  );
}

const folders = ["#d4e3f3", "#f6d4dc", "#d1e8d9", "#fbefc4", "#e3dcf4"];
/** Health and pharmacy. Each section is a folder with a coloured tab, so people find the right one fast. */
export function Remedy(props: Props) {
  const { shop, base } = props;
  const { headline, description } = shop.profile;
  const items = leads(shop.products);
  const groups = groupsOf(items);
  const tabs = groups.slice(0, 5);
  const quick = items.slice(0, 6);
  const Folder = ({ i, tab, children }: { i: number; tab: ReactNode; children: ReactNode }) => (
    <div className="mx-auto w-full max-w-6xl px-2.5 md:px-4">
      <div className="w-fit max-w-[80%] rounded-t-xl px-6 pb-1 pt-3 [clip-path:polygon(0_0,calc(100%-1.1rem)_0,100%_100%,0_100%)]" style={{ background: folders[i % 5] }}>{tab}</div>
      <div className="p-2 pt-2.5 md:p-3" style={{ background: folders[i % 5] }}><div className="border-t-4 border-(--ink) bg-white p-4 md:p-9">{children}</div></div>
    </div>
  );
  return (
    <main className="pt-3 md:pt-5">
      <div className="mx-auto max-w-6xl px-2.5 md:px-4">
        {tabs.length > 1 && <nav aria-label="Browse"><ul className="flex gap-1 overflow-x-auto [scrollbar-width:none]">{tabs.map((g, i) => <li key={g.name} className="shrink-0 md:flex-1"><a href={items.length > 6 ? `#folder-${i}` : base + sectionPath(g.name)} className="block truncate rounded-t-xl px-5 py-3 text-center font-display text-lg font-semibold hover:underline" style={{ background: folders[(i + 1) % 5] }}>{g.name}</a></li>)}</ul></nav>}
        <section className="p-2 md:p-3" style={{ background: folders[0] }}>
          <div className="grid gap-8 border-t-4 border-(--ink) bg-white p-4 pt-7 md:grid-cols-[1fr_1.25fr] md:gap-12 md:p-10">
            <div className="flex flex-col items-start">
              <h1 className="break-words !font-bold !leading-none" style={sized(headline, 4.3)}>{headline}</h1>
              {description && <p className="mt-5 line-clamp-5 text-lg leading-snug">{description}</p>}
              <a href={`${base}/shop`} className="mt-7 inline-flex min-h-13 items-center bg-(--ink) pl-6 pr-9 font-display text-lg font-semibold text-white [clip-path:polygon(0_0,calc(100%-1rem)_0,100%_100%,0_100%)] hover:bg-(--shop-strong)">Shop all</a>
              {shop.profile.coverId && <Cover {...props} className="mt-8 aspect-[4/3] w-full" />}
            </div>
            {quick.length > 0 && (
              <ul className="grid grid-cols-2 content-start gap-1.5 sm:grid-cols-3">
                {quick.map((p, i) => (
                  <li key={p.id} className="relative flex flex-col p-2" style={{ background: folders[(i + 1) % 5] }}>
                    <div className="relative"><Picture {...props} p={p} first className="aspect-square w-full bg-white" /></div>
                    <h2 className="mt-2 line-clamp-2 text-base !font-semibold !leading-tight !tracking-normal"><a href={base + productPath(p)} className="after:absolute after:inset-0">{p.name}</a></h2>
                    <div className="mt-auto flex items-end justify-between pt-1"><Price shop={shop} p={{ ...p, wasPriceMinor: null }} className="font-display text-lg font-bold" />{p.stock === 0 ? <span className="text-[15px]">Sold out</span> : <AddRound p={p} base={base} className="relative" />}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
      {!items.length && <Empty {...props} />}
      {items.length > 6 && groups.map((g, i) => <section key={g.name} id={`folder-${i}`} className="scroll-mt-20 pt-8 md:pt-12"><Folder i={i + 1} tab={<h2 className="truncate text-2xl">{g.name || "Everything"}</h2>}><Grid {...props} ratio="aspect-square" items={g.items} /></Folder></section>)}
    </main>
  );
}

/** Crafts, jewellery and gifts. One panel in the shop's colour with a round window, then each piece in an arch. */
export function Locket(props: Props) {
  const { shop, base } = props;
  const { headline, description } = shop.profile;
  const items = leads(shop.products);
  const [lead] = items;
  const names = sectionsOf(items).slice(0, 6);
  return (
    <main>
      <section className="mx-2.5 rounded-[1.75rem] bg-(--shop) text-(--shop-on) md:mx-4 md:rounded-[2.5rem]">
        <div className="mx-auto grid max-w-7xl items-center gap-9 px-5 py-9 md:min-h-[min(43rem,calc(100svh-6rem))] md:grid-cols-[1.1fr_1fr] md:px-12 md:py-12">
          <div className="min-w-0">
            <h1 className="break-words !font-normal !leading-[1.02] !tracking-[-0.03em]" style={sized(headline, 5.2)}>{headline}</h1>
            {description && <p className="mt-5 line-clamp-5 max-w-md text-lg leading-snug">{description}</p>}
            {names.length > 1 && <ul className="mt-6 flex max-w-lg flex-wrap gap-2">{names.map((name) => <li key={name}><a href={base + sectionPath(name)} className="block rounded-full border border-current px-5 py-2.5 font-medium hover:bg-(--ink) hover:text-white">{name}</a></li>)}</ul>}
            <a href={`${base}/shop`} className="mt-7 inline-flex min-h-13 items-center gap-3 rounded-full bg-(--ink) px-7 font-display text-lg text-white hover:bg-black">See every piece<Arrow /></a>
          </div>
          {(lead || shop.profile.coverId) && (
            <div className="relative mx-auto w-full max-w-[33rem]">
              <div className="aspect-square overflow-hidden rounded-full bg-white"><Star {...props} p={lead} className="h-full w-full object-cover" /></div>
              {lead && !shop.profile.coverId && <a href={base + productPath(lead)} className="absolute bottom-[7%] left-0 flex max-w-[85%] items-center gap-3 rounded-full bg-(--ink) py-3 pl-5 pr-6 text-white hover:bg-black"><span className="truncate font-medium">{lead.name}</span><Price shop={shop} p={{ ...lead, wasPriceMinor: null }} className="shrink-0" /></a>}
            </div>
          )}
        </div>
      </section>
      {!items.length ? <Empty {...props} /> : (
        <section className={`${wide} pt-14 md:pt-24`}>
          <h2 className="mb-7 text-center text-[clamp(2.1rem,6vw,3.75rem)] !font-normal md:mb-11">{items.length > 4 ? "The collection" : "The pieces"}</h2>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-10 md:gap-x-6 md:gap-y-14 lg:grid-cols-4">
            {items.slice(0, 16).map((p, i) => (
              <li key={p.id} className="group relative text-center">
                <div className={`relative overflow-hidden bg-white ${i % 2 ? "rounded-full" : "rounded-t-full rounded-b-[1.5rem]"}`}><Picture {...props} p={p} className="aspect-[4/5] w-full transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transition-none" /></div>
                <h3 className="mt-4 line-clamp-2 text-xl !font-normal !leading-snug md:text-2xl"><a href={base + productPath(p)} className="after:absolute after:inset-0">{p.name}</a></h3>
                <Price shop={shop} p={p} className="justify-center text-(--muted)" />
                {p.stock === 0 ? <p className="mt-1">Sold out</p> : <AddRound p={p} base={base} className="relative mx-auto mt-3" />}
              </li>
            ))}
          </ul>
          {items.length > 16 && <p className="pt-12 text-center"><a href={`${base}/shop`} className="shop-btn-quiet">Shop all</a></p>}
        </section>
      )}
    </main>
  );
}

const spots = ["left-[3%] top-[8%] w-28 lg:w-40", "right-[4%] top-[6%] w-32 lg:w-44", "left-[21%] top-[3%] w-20 lg:w-28", "right-[23%] top-[5%] w-20 lg:w-24", "left-[6%] bottom-[9%] w-32 lg:w-48", "right-[6%] bottom-[10%] w-28 lg:w-40", "left-[27%] bottom-[4%] w-24 lg:w-32", "right-[26%] bottom-[5%] w-24 lg:w-32"];
/** Shops that sell a bit of everything. The caption sits among the goods, then every section opens like a department. */
export function Depot(props: Props) {
  const { shop, base } = props;
  const { headline, description, coverId } = shop.profile;
  const items = leads(shop.products);
  const loose = items.filter((p) => p.imageId).slice(0, 8);
  const groups = groupsOf(items).filter((g) => g.name && g.name !== "More");
  const Tile = ({ p, className }: { p: Product; className: string }) => <a href={base + productPath(p)} aria-label={p.name} className={`block overflow-hidden bg-white hover:outline-3 hover:outline-(--ink) ${className}`}><Picture {...props} p={p} first className="aspect-square w-full" /></a>;
  return (
    <main>
      <section className="relative flex flex-col items-center justify-center overflow-hidden bg-(--shop-tint) py-6 text-center md:min-h-[min(45rem,calc(100svh-4rem))]">
        {coverId ? <><Cover {...props} className="absolute inset-0 h-full w-full" /><div aria-hidden className="absolute inset-0 bg-black/50" /></> : (
          <><ul className="max-md:hidden">{loose.map((p, i) => <li key={p.id} className={`absolute ${spots[i]}`}><Tile p={p} className="" /></li>)}</ul>
          <ul className="flex w-full items-end justify-center gap-2 px-4 md:hidden">{loose.slice(0, 3).map((p, i) => <li key={p.id} className={["w-[27%]", "w-[36%]", "w-[24%]"][i]}><Tile p={p} className="" /></li>)}</ul></>
        )}
        <div className={`relative max-w-3xl px-5 py-9 md:py-16 ${coverId ? "text-white" : ""}`}>
          <h1 className="break-words !font-medium !leading-[1.02] !tracking-[-0.045em]" style={sized(headline, 5.2)}>{headline}</h1>
          {description && <p className="mx-auto mt-4 line-clamp-3 max-w-md text-lg leading-snug">{description}</p>}
          <a href={`${base}/shop`} className="mt-7 inline-flex min-h-13 items-center gap-3 rounded-full bg-(--shop) px-7 text-lg font-semibold text-(--shop-on) hover:bg-(--ink) hover:text-white">Look around<Arrow /></a>
        </div>
        {!coverId && loose.length > 3 && <ul className="flex w-full items-start justify-center gap-2 px-4 md:hidden">{loose.slice(3, 6).map((p, i) => <li key={p.id} className={["w-[24%]", "w-[27%]", "w-[36%]"][i]}><Tile p={p} className="" /></li>)}</ul>}
      </section>
      {!items.length && <Empty {...props} />}
      {groups.length > 1 && (
        <section className="bg-(--ink) text-white">
          <ul className={`${wide} py-6 md:py-10`}>
            {groups.map((g) => (
              <li key={g.name} className="group relative flex items-center gap-4 border-b border-white/25 py-4 last:border-0 md:gap-8 md:py-5">
                <h2 className="min-w-0 flex-1 break-words text-[clamp(1.7rem,5.5vw,3.5rem)] !font-medium !leading-none"><a href={base + sectionPath(g.name)} className="underline-offset-8 after:absolute after:inset-0 group-hover:underline group-hover:decoration-2">{g.name}</a></h2>
                <span className="flex gap-2">{g.items.slice(0, 3).map((p, i) => <Picture key={p.id} {...props} p={p} className={`h-16 w-16 md:h-24 md:w-24 ${i ? "max-md:hidden" : ""}`} />)}</span>
                <Arrow className="h-7 w-7 shrink-0" />
              </li>
            ))}
          </ul>
        </section>
      )}
      {items.length > 0 && <Shelves {...props} sections="none" ratio="aspect-square" />}
    </main>
  );
}
