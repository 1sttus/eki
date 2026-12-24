import { count, isNull } from "drizzle-orm";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/ui";
import { asStore } from "@/db/client";
import { notices } from "@/db/schema";
import { SignOut } from "@/modules/accounts/forms";
import { countOpen } from "@/modules/orders/manage";
import { can } from "@/modules/stores/permissions";
import { readStore, requireStore } from "@/modules/stores/service";

/** The frame around every page for running a shop. Shows a person only what their role may open. */
export async function Manage({ id, title, active, back, aside, children }: { id: string; title: string; active: string; back?: { href: string; text: string }; aside?: ReactNode; children: ReactNode }) {
  const { role } = await requireStore(id, "store.view");
  const { name, open, unread } = await asStore(id, async (tx) => ({
    name: (await readStore(tx)).store.name, open: await countOpen(tx), unread: (await tx.select({ n: count() }).from(notices).where(isNull(notices.readAt)))[0]!.n,
  }));
  const base = `/stores/${id}`;
  const links: [string, string, number?][] = [
    ["Home", base, unread], ["Orders", `${base}/orders`, open], ["Products", `${base}/products`], ["Stock", `${base}/stock`],
    ...(can(role, "customers.view") ? [["Customers", `${base}/customers`] as [string, string]] : []),
    ...(can(role, "discounts.edit") ? [["Discounts", `${base}/discounts`] as [string, string]] : []),
    ...(can(role, "store.edit") ? ([["Design", `${base}/design`], ["Team", `${base}/team`], ["Settings", `${base}/settings`]] as [string, string][]) : []),
  ];
  return (
    <>
      <header className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 pb-2 pt-5 print:hidden">
        <span className="flex min-w-0 items-center gap-4"><Logo /><Link href="/" className="truncate font-medium text-soft hover:text-ink hover:underline hover:underline-offset-4" title="All your shops">{name || "Unnamed shop"}</Link></span>
        <SignOut />
      </header>
      <div className="mx-auto max-w-7xl lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10 lg:px-5">
        <nav aria-label="Your shop" className="sticky top-0 z-10 bg-white lg:static lg:pt-8 print:hidden">
          <ul className="flex gap-1 overflow-x-auto px-4 py-2 [scrollbar-width:none] lg:sticky lg:top-6 lg:flex-col lg:px-0">
            {links.map(([text, href, n]) => (
              <li key={text}>
                <Link href={href} aria-current={text === active ? "page" : undefined} className="flex min-h-11 items-center justify-between gap-2 whitespace-nowrap rounded-full px-4 font-display font-medium hover:bg-sheet aria-[current=page]:bg-ink aria-[current=page]:text-white">
                  {text}{Boolean(n) && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-coral px-1.5 text-sm font-semibold tabular-nums text-ink"><span className="sr-only">, </span>{n! > 99 ? "99+" : n}<span className="sr-only"> new</span></span>}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <main className="min-w-0 px-5 py-6 lg:px-0 lg:py-8">
          {back && <p className="mb-3 print:hidden"><Link className="link" href={back.href}>{back.text}</Link></p>}
          <div className="mb-7 flex flex-wrap items-center justify-between gap-4"><h1 className="min-w-0 break-words text-4xl">{title}</h1>{aside}</div>
          {children}
        </main>
      </div>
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

const tones = { new: "bg-mango", accepted: "bg-sheet", preparing: "bg-sheet", ready: "bg-sheet", sent: "bg-sheet", completed: "bg-leaf-sheet text-leaf", waiting: "bg-white outline-2 -outline-offset-2 outline-line", cancelled: "bg-white text-soft outline-2 -outline-offset-2 outline-line", expired: "bg-white text-soft outline-2 -outline-offset-2 outline-line" };
export const Status = ({ status, children }: { status: keyof typeof tones; children: ReactNode }) => <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold ${tones[status]}`}>{children}</span>;

export const dateIn = (country: { locale: string; timezone: string }, date: Date, time = true) =>
  new Intl.DateTimeFormat(country.locale, { day: "numeric", month: "short", ...(time ? { hour: "2-digit", minute: "2-digit" } : { year: "numeric" }), timeZone: country.timezone }).format(date);
