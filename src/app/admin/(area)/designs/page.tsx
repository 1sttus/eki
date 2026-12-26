import Link from "next/link";
import { requireAdmin } from "@/modules/accounts/session";
import { readTrades, readVault } from "@/modules/administration/designs";
import { layouts } from "@/modules/storefront/catalogue";
import { New, Shot } from "@/modules/storefront/vault";
import { lookOf } from "./look";

export default async function Page() {
  await requireAdmin();
  const [vault, trades] = await Promise.all([readVault(), readTrades()]);
  const names = new Map(trades.map((t) => [t.key, t.name]));
  const groups = [["Published", vault.filter((d) => d.published)], ["Not published", vault.filter((d) => !d.published)]] as const;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-4xl">Design vault</h1><p className="mt-3 max-w-2xl">What sellers choose their shop&apos;s look from. Add a design, say which shops it suits, and publish it when it is ready.</p></div>
        <Link href="/designs/new" className="btn">Add a design</Link>
      </div>
      {groups.map(([title, list]) => list.length > 0 && (
        <section key={title} className="mt-10">
          <h2 className="text-2xl">{title}</h2>
          <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 lg:grid-cols-5">
            {list.map((d) => (
              <li key={d.key} className="group relative">
                <Shot design={d} live={lookOf(d)} className="border border-line group-hover:outline-3 group-hover:outline-market-deep" />
                <h3 className="mt-3 flex flex-wrap items-center gap-2 text-xl"><Link href={`/designs/${d.key}`} className="after:absolute after:inset-0">{d.name}</Link>{d.fresh && <New />}</h3>
                <p className="mt-1 text-[15px] leading-snug text-soft">{d.trades.length ? d.trades.map((t) => names.get(t) ?? t).join(", ") : "Any shop"}</p>
                <p className="text-[15px] leading-snug text-soft">{d.worn === 0 ? "No shop uses it yet" : d.worn === 1 ? "1 shop uses it" : `${d.worn} shops use it`}{layouts[d.layout] !== d.name && `. ${layouts[d.layout]} layout`}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
