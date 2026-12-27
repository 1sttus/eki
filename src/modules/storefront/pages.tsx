import type { ReactNode } from "react";
import { lasts } from "@/modules/orders/diary";
import { daysText, isJob } from "@/modules/orders/ways";
import { Buy } from "./bag";
import { Photos, Sort } from "./browse";
import { Check, LiveLine, PackagePicker, type Pack } from "./services";
import { Block, Grid, Icon, off, pick, Price, price, range, reach, sectionPath, sectionsOf, Shelf, src, wide, type Product, type Props } from "./parts";

export function Listing({ q, section, sort, ...props }: Props & { q: string; section: string; sort: string }) {
  const { shop, base } = props;
  const names = sectionsOf(shop.products);
  const items = pick([...shop.products], { q, section, sort });
  const chip = "block whitespace-nowrap rounded-full border border-(--line) px-4 py-2.5 font-medium hover:border-(--ink) aria-[current=page]:border-(--ink) aria-[current=page]:bg-(--ink) aria-[current=page]:text-(--page)";
  return (
    <main className={`${wide} pt-4 md:pt-10`}>
      <h1 className="break-words text-[clamp(1.75rem,6vw,3.5rem)]">{q ? `“${q}”` : section || "Shop all"}</h1>
      <form action={`${base}/shop`} role="search" className="mt-5 flex flex-wrap gap-2.5">
        {section && <input type="hidden" name="section" value={section} />}
        <input type="search" name="q" defaultValue={q} maxLength={60} placeholder="Search this shop" aria-label="Search this shop" className="min-h-11 min-w-0 flex-1 basis-52 max-md:hidden rounded-full border border-(--line) bg-transparent px-5 placeholder:text-(--muted)" />
        <Sort value={sort} />
        <button className="sr-only">Search</button>
      </form>
      {names.length > 1 && (
        <nav aria-label="Sections"><ul className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
          <li><a href={`${base}/shop`} aria-current={section ? undefined : "page"} className={chip}>All</a></li>
          {names.map((name) => <li key={name}><a href={base + sectionPath(name)} aria-current={section === name ? "page" : undefined} className={chip}>{name}</a></li>)}
        </ul></nav>
      )}
      <p className="mb-5 mt-6 text-(--muted)" role="status">{items.length === 1 ? "1 product" : `${items.length} products`}</p>
      {items.length ? <Grid {...props} items={items} /> : <p className="py-10 text-lg">Nothing matches. Try a shorter word, or <a href={`${base}/shop`} className="underline underline-offset-4">see everything</a>.</p>}
    </main>
  );
}

const doneText = { shop: "Done at the shop.", customer: "Done at your place.", either: "Done at the shop or at your place.", online: "Done online. Nothing has to be delivered." };

/** Packages side by side, for people who like to see everything at once. */
function Compare({ packs, shoot }: { packs: Pack[]; shoot: boolean }) {
  // "1 idea" and "3 ideas" are one line with two numbers, not two lines.
  const read = (x: string) => { const [, n, what] = /^(\d{1,3}) (.+)$/.exec(x) ?? []; return what ? { n: n!, what: what.replace(/s$/, "") } : { n: "", what: x }; };
  const every = [...new Map(packs.flatMap((p) => p.includes).map((x) => [read(x).what.toLowerCase(), read(x)])).values()];
  const has = (p: Pack, what: string) => p.includes.map(read).find((x) => x.what.toLowerCase() === what.toLowerCase());
  const rows: [string, (p: Pack) => ReactNode][] = [
    ...(shoot ? [["Session", (p: Pack) => p.minutes && lasts(p.minutes)], ["Finished pictures", (p: Pack) => p.photos]] as [string, (p: Pack) => ReactNode][] : []),
    [shoot ? "Ready after the session" : "Ready in", (p) => p.days && daysText(p.days)], ["Changes", (p) => (p.revisions === null ? "As needed" : p.revisions === 0 ? "None" : p.revisions)],
    ...every.map(({ n, what }): [string, (p: Pack) => ReactNode] => [n ? `${what[0]!.toUpperCase()}${what.slice(1)}s` : what, (p) => (has(p, what)?.n ? has(p, what)!.n : has(p, what) ? <><Check className="mx-auto h-5 w-5" /><span className="sr-only">Yes</span></> : <span className="text-(--muted)" aria-label="No">–</span>)]),
  ];
  const cell = "border-t border-(--line) px-1.5 py-3 text-center tabular-nums md:px-3";
  return (
    <section className="mx-auto w-full max-w-7xl px-4 pt-14 md:px-6 md:pt-20">
      <h2 className="mb-5 text-[clamp(1.6rem,4.5vw,2.5rem)]">Compare packages</h2>
      <div tabIndex={0} role="region" aria-label="Compare packages" className="relative overflow-x-auto rounded-(--card-r) border border-(--line)">
        <table className="w-full table-fixed max-md:text-[15px]">
          <thead><tr><td className="w-[32%]" />{packs.map((p) => <th key={p.id} scope="col" className="px-1 py-4 font-display font-semibold md:px-3 md:text-lg">{p.name}<span className="block font-medium tabular-nums max-md:text-[13px] md:text-base">{p.price}</span></th>)}</tr></thead>
          <tbody>{rows.map(([name, read]) => <tr key={name}><th scope="row" className="border-t border-(--line) px-3 py-3 text-left font-medium md:px-4">{name}</th>{packs.map((p) => <td key={p.id} className={cell}>{read(p)}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}

export function ProductPage({ product: p, photos, checkout, ...props }: Props & { product: Product; photos: string[]; checkout: string | null }) {
  const { shop, media, base } = props;
  const { delivery, returns } = shop.profile;
  const { chat } = reach(shop);
  const pictures = photos.length ? photos : p.imageId ? [p.imageId] : [];
  const others = shop.products.filter((o) => o.id !== p.id && o.stock !== 0);
  const near = [...others.filter((o) => p.section && o.section === p.section), ...others.filter((o) => !p.section || o.section !== p.section)].slice(0, 4);
  const [low, high] = range(p);
  const now = price(shop, low, p.currency);
  const job = isJob(p.style), shoot = p.style === "shoot";
  const packs: Pack[] = job ? p.variants.map((v) => ({ id: v.id, name: v.choices[0] ?? "", price: price(shop, v.priceMinor ?? p.priceMinor, p.currency), minutes: v.minutes ?? p.minutes, days: v.days, revisions: v.revisions, photos: v.photos, includes: v.includes })) : [];
  const longs = p.variants.map((v) => v.minutes ?? p.minutes ?? 0), long = p.minutes ? [Math.min(p.minutes, ...longs), Math.max(...(longs.length ? longs : [p.minutes]))] as const : null;
  const detail = "border-t border-(--line) py-4 [&>summary]:cursor-pointer [&>summary]:font-display [&>summary]:text-lg [&>summary]:font-semibold";
  return (
    <main className={p.stock === 0 || job ? "" : "max-md:[&~footer]:pb-28"}>
      <div className="mx-auto max-w-7xl md:grid md:grid-cols-[1.15fr_1fr] md:gap-12 md:px-6 md:pt-6">
        {pictures.length ? <Photos photos={pictures.map((id) => src(media, id))} name={p.name} /> : <div className="grid aspect-square place-items-center bg-(--shop) text-(--shop-on) md:rounded-(--card-r)"><span aria-hidden className="font-display text-[8rem] font-semibold">{p.name[0]!.toUpperCase()}</span></div>}
        <div className="px-4 pt-5 md:sticky md:top-24 md:self-start md:px-0 md:pt-2">
          {p.section && <a href={base + sectionPath(p.section)} className="text-(--muted) underline underline-offset-4 hover:text-(--ink)">{p.section}</a>}
          <h1 className="mt-1.5 break-words text-[clamp(1.9rem,4.5vw,3.1rem)]">{p.name}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Price shop={shop} p={p} className="font-display text-2xl font-semibold" />
            {p.wasPriceMinor && low === high && <span className="rounded-full bg-(--shop) px-2.5 py-1 text-[15px] font-semibold leading-none text-(--shop-on)">{off(p)}% off</span>}
          </div>
          {!p.variants.length && p.stock !== null && p.stock > 0 && p.stock <= 5 && <p className="mt-2 font-medium">Only {p.stock} left</p>}
          {p.stock === 0 ? <p className="mt-6 rounded-[min(var(--card-r),1rem)] bg-(--tile) px-4 py-3 font-semibold">Sold out</p> : job ? <PackagePicker product={p.id} packs={packs} checkout={checkout} shoot={shoot} /> : <Buy service={Boolean(p.serviceAt)} chat={Boolean(chat)} id={p.id} stock={p.stock} price={low === high ? now : `From ${now}`} options={p.variants.length ? p.options : []} choices={p.variants.map((v) => ({ id: v.id, choices: v.choices, stock: v.stock, price: price(shop, v.priceMinor ?? p.priceMinor, p.currency) }))} />}
          {p.serviceAt && <p className="mt-5 font-medium">{p.style === "visit" && p.serviceAt === "online" ? "Done on a call, wherever you are." : doneText[p.serviceAt]}{p.style === "visit" && long ? ` Takes about ${long[0] < long[1] ? `${lasts(long[0])} to ${lasts(long[1])}` : lasts(long[1])}.` : !p.style && p.serviceAt !== "online" ? " You pick a day when you book." : ""}</p>}
          {p.style === "visit" && p.minutes && (p.serviceAt === "shop" || p.serviceAt === "either") && <LiveLine storeId={shop.id} minutes={p.minutes} className="mt-4" />}
          {chat && p.stock === 0 && <a href={`${chat}?text=${encodeURIComponent(`Hello ${shop.name}, I have a question about ${p.name} (${now}).`)}`} rel="noreferrer" className="shop-btn-quiet mt-5 w-full md:mt-3"><Icon name="chat" className="mr-2 h-5 w-5" />Ask about this on WhatsApp</a>}
          {p.description && <p className="mt-7 max-w-prose whitespace-pre-line leading-relaxed">{p.description}</p>}
          <div className="mt-7">
            {delivery && <details open className={detail}><summary>{p.serviceAt ? "Good to know" : "Delivery"}</summary><p className="mt-2 whitespace-pre-line text-(--muted)">{delivery}</p></details>}
            {returns && <details className={detail}><summary>Returns</summary><p className="mt-2 whitespace-pre-line text-(--muted)">{returns}</p></details>}
          </div>
        </div>
      </div>
      {packs.length > 1 && <Compare packs={packs} shoot={shoot} />}
      {near.length > 0 && <Block title="You may also like" more={{ href: "/shop", text: "Shop all" }} base={base}><Shelf {...props} items={near} /></Block>}
    </main>
  );
}
