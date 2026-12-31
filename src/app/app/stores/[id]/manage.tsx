import { count, isNull } from "drizzle-orm";
import Link from "next/link";
import type { ReactNode } from "react";
import { Sheet } from "@/components/phone";
import { tab, TabBar, TabIcon } from "@/components/tabs";
import { Logo } from "@/components/ui";
import { asStore } from "@/db/client";
import { notices } from "@/db/schema";
import { SignOut } from "@/modules/accounts/forms";
import { worksBySlot } from "@/modules/orders/board";
import { countOpen } from "@/modules/orders/manage";
import { marketUrl } from "@/lib/shop-url";
import { SERVICES } from "@/modules/stores/kinds";
import { can } from "@/modules/stores/permissions";
import { readStore, requireStore } from "@/modules/stores/service";

/** The frame around every page for running a shop. Shows a person only what their role may open. */
export async function Manage({ id, title, active, back, aside, children }: { id: string; title: string; active: string; back?: { href: string; text: string }; aside?: ReactNode; children: ReactNode }) {
  const { role } = await requireStore(id, "store.view");
  const { name, open, unread, bySlot, service } = await asStore(id, async (tx) => ({
    name: (await readStore(tx)).store.name, open: await countOpen(tx), bySlot: await worksBySlot(tx), service: (await readStore(tx)).store.category === SERVICES, unread: (await tx.select({ n: count() }).from(notices).where(isNull(notices.readAt)))[0]!.n,
  }));
  const base = `/stores/${id}`;
  const bookings: [string, string][] = bySlot || service ? [["Bookings", `${base}/work`]] : [];
  const links: [string, string, number?][] = [
    // Four of these sit at the foot of a phone. A shop that works by appointment has its day there in place of its stock.
    ["Home", base, unread], ...bookings, ["Orders", `${base}/orders`, open], ["Products", `${base}/products`], ["Stock", `${base}/stock`],
    ...(can(role, "customers.view") ? [["Customers", `${base}/customers`] as [string, string]] : []),
    ...(can(role, "discounts.edit") ? [["Discounts", `${base}/discounts`] as [string, string]] : []),
    ...(can(role, "store.edit") ? ([["Design", `${base}/design`], ["Team", `${base}/team`], ["Settings", `${base}/settings`]] as [string, string][]) : []),
  ];
  const badge = (n?: number) => Boolean(n) && <span className="absolute left-1/2 top-1 ml-1 grid h-5 min-w-5 place-items-center rounded-full bg-sun px-1 text-xs font-bold tabular-nums text-ink"><span className="sr-only">, </span>{n! > 99 ? "99+" : n}<span className="sr-only"> new</span></span>;
  const icons = { Home: "home", Orders: "orders", Products: "tag", Stock: "stock", Bookings: "clock" } as const;
  const more = links.slice(4), look = `${tab} text-soft aria-[current]:font-semibold aria-[current]:text-market-deep`;
  return (
    <>
      <header className="app-bar sticky top-0 z-20 flex min-h-14 items-center gap-3 border-b border-line bg-white px-4 md:hidden print:hidden">
        {active === "Home" ? <Logo className="h-9" /> : <Link href={base} className="flex min-h-11 min-w-0 flex-1 items-center font-display text-lg font-bold"><span className="truncate">{name || "Unnamed shop"}</span></Link>}
      </header>
      <header className="mx-auto max-md:!hidden flex max-w-7xl items-center justify-between gap-4 px-5 pb-2 pt-5 print:hidden">
        <span className="flex min-w-0 items-center gap-4"><Logo /><Link href="/" className="truncate font-medium text-soft hover:text-ink hover:underline hover:underline-offset-4" title="All your shops">{name || "Unnamed shop"}</Link></span>
        <SignOut />
      </header>
      <div className="mx-auto max-w-7xl lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10 lg:px-5">
        <nav aria-label="Your shop" className="sticky top-0 z-10 bg-white max-md:hidden lg:static lg:pt-8 print:hidden">
          <ul className="flex gap-1 overflow-x-auto px-4 py-2 [scrollbar-width:none] lg:sticky lg:top-6 lg:flex-col lg:px-0">
            {links.map(([text, href, n]) => (
              <li key={text}>
                <Link href={href} aria-current={text === active ? "page" : undefined} className="flex min-h-11 items-center justify-between gap-2 whitespace-nowrap px-4 font-display font-medium hover:bg-sheet aria-[current=page]:bg-ink aria-[current=page]:text-white">
                  {text}{Boolean(n) && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-market px-1.5 text-sm font-semibold tabular-nums text-ink"><span className="sr-only">, </span>{n! > 99 ? "99+" : n}<span className="sr-only"> new</span></span>}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <main className="min-w-0 px-4 py-5 md:px-5 md:py-6 lg:px-0 lg:py-8">
          {back && <p className="mb-3 print:hidden"><Link className="link" href={back.href}>{back.text}</Link></p>}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 md:mb-7"><h1 className="min-w-0 break-words text-[1.75rem] md:text-4xl">{title}</h1>{aside}</div>
          {children}
        </main>
      </div>
      <TabBar label="Your shop" className="border-t border-line bg-white print:hidden">
        {links.slice(0, 4).map(([text, href, n]) => <Link key={text} href={href} aria-current={text === active ? "page" : undefined} className={look}><TabIcon name={icons[text as keyof typeof icons]} />{text}{badge(n)}</Link>)}
        <button type="button" popoverTarget="more" aria-current={more.some(([text]) => text === active) ? "page" : undefined} className={look}><TabIcon name="more" />More</button>
      </TabBar>
      <Sheet id="more" title="More">
        <ul className="-mt-2 divide-y divide-line">
          {more.map(([text, href]) => <li key={text}><Link href={href} aria-current={text === active ? "page" : undefined} className="flex min-h-13 items-center font-medium aria-[current]:text-market-deep">{text}</Link></li>)}
          <li><Link href="/" className="flex min-h-13 items-center font-medium">All your shops</Link></li>
          <li><a href={marketUrl("/market")} className="flex min-h-13 items-center font-medium">Go shopping</a></li>
        </ul>
        <div className="mt-4"><SignOut /></div>
      </Sheet>
    </>
  );
}

/** Numbered pages of a list. */
export function Pages({ page, total, size, href }: { page: number; total: number; size: number; href: (page: number) => string }) {
  const last = Math.max(1, Math.ceil(total / size));
  if (last === 1) return null;
  return (
    <nav aria-label="Pages" className="mt-6 flex items-center gap-4">
      {page > 1 && <Link className="btn-quiet" href={href(page - 1)}>Newer</Link>}
      <span className="text-soft">Page {page} of {last}</span>
      {page < last && <Link className="btn-quiet" href={href(page + 1)}>Older</Link>}
    </nav>
  );
}
export const pageOf = (value: unknown) => (typeof value === "string" && /^[1-9]\d{0,4}$/.test(value) ? Number(value) : 1);
export const one = (value: unknown, max = 80) => (typeof value === "string" ? value.trim().slice(0, max) : "");

const tones = { new: "bg-sun", accepted: "bg-sheet", preparing: "bg-sheet", ready: "bg-sheet", sent: "bg-sheet", completed: "bg-leaf-sheet text-leaf", waiting: "bg-white outline-2 -outline-offset-2 outline-line", cancelled: "bg-white text-soft outline-2 -outline-offset-2 outline-line", expired: "bg-white text-soft outline-2 -outline-offset-2 outline-line" };
export const Status = ({ status, children }: { status: keyof typeof tones; children: ReactNode }) => <span className={`inline-block whitespace-nowrap px-3 py-1 text-sm font-semibold ${tones[status]}`}>{children}</span>;

export const dateIn = (country: { locale: string; timezone: string }, date: Date, time = true) =>
  new Intl.DateTimeFormat(country.locale, { day: "numeric", month: "short", ...(time ? { hour: "2-digit", minute: "2-digit" } : { year: "numeric" }), timeZone: country.timezone }).format(date);
