import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { asStore } from "@/db/client";
import { products as productTable, productVariants, stockMoves, storeSettings } from "@/db/schema";
import { can } from "@/modules/stores/permissions";
import { listProducts, readStore, requireStore } from "@/modules/stores/service";
import { listTeam } from "@/modules/stores/team";
import { dateIn, Manage, one } from "../manage";
import { StockForm } from "./form";

export const metadata = { title: "Stock" };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const query = await searchParams;
  const { role } = await requireStore(id, "store.view");
  const { products, low, moves, country, team } = await asStore(id, async (tx) => ({
    products: await listProducts(tx), low: (await tx.select().from(storeSettings))[0]!.lowStock, country: (await readStore(tx)).country, team: await listTeam(tx),
    moves: await tx.select({ id: stockMoves.id, at: stockMoves.at, why: stockMoves.why, change: stockMoves.change, after: stockMoves.after, actorId: stockMoves.actorId, orderId: stockMoves.orderId, name: productTable.name, choices: productVariants.choices })
      .from(stockMoves).innerJoin(productTable, eq(productTable.id, stockMoves.productId)).leftJoin(productVariants, eq(productVariants.id, stockMoves.variantId)).orderBy(desc(stockMoves.id)).limit(30),
  }));
  const q = one(query.q).toLowerCase();
  const onlyLow = query.show === "low";
  const rows = products.filter((p) => !p.serviceAt).flatMap((p) => (p.variants.length ? p.variants.map((v) => ({ key: `${p.id}.${v.id}`, name: p.name, choices: v.choices.join(", "), stock: v.stock })) : [{ key: p.id, name: p.name, choices: "", stock: p.stock }]))
    .filter((r) => (!onlyLow || (r.stock !== null && r.stock <= low)) && `${r.name} ${r.choices}`.toLowerCase().includes(q));
  const why = { order: "Ordered", returned: "Put back", set: "Changed by hand" };
  return (
    <Manage id={id} title="Stock" active="Stock">
      <form className="flex max-w-xl gap-2.5" role="search">{onlyLow && <input type="hidden" name="show" value="low" />}<input type="search" name="q" defaultValue={q} aria-label="Find a product" placeholder="Find a product" className="input min-w-0 flex-1" /><button className="btn-quiet">Find</button></form>
      <nav aria-label="Which products"><ul className="mt-4 flex gap-1">{([["All", ""], [`Low, ${low} or fewer`, "?show=low"]] as const).map(([text, to]) => <li key={text}><Link href={`/stores/${id}/stock${to}`} aria-current={onlyLow === Boolean(to) ? "page" : undefined} className="block px-4 py-2.5 font-medium hover:bg-sheet aria-[current=page]:bg-sheet aria-[current=page]:font-semibold">{text}</Link></li>)}</ul></nav>
      {rows.length ? <StockForm storeId={id} rows={rows.slice(0, 200)} edit={can(role, "products.edit")} low={low} /> : <p className="mt-8 text-lg text-soft">{q ? "No product matches that." : onlyLow ? "Nothing is running low." : "Add products first, then count them here."}</p>}
      {rows.length > 200 && <p className="mt-3 text-soft">Showing the first 200. Search to find the rest.</p>}
      {moves.length > 0 && (
        <section className="mt-12"><h2 className="mb-3 text-2xl">Latest changes</h2>
          <ul className="divide-y divide-line border-y border-line">{moves.map((m) => <li key={m.id} className="flex flex-wrap justify-between gap-x-5 px-1 py-3"><span className="min-w-0"><span className="font-medium">{m.name}{m.choices && `, ${m.choices.join(", ")}`}</span><span className="block text-[15px] text-soft">{m.orderId ? <Link className="underline underline-offset-4" href={`/stores/${id}/orders/${m.orderId}`}>{why[m.why]}</Link> : why[m.why]}{team.find((t) => t.user_id === m.actorId) && ` by ${team.find((t) => t.user_id === m.actorId)!.name}`}, {dateIn(country, m.at)}</span></span><span className="tabular-nums"><strong>{m.change > 0 ? `+${m.change}` : m.change}</strong>, now {m.after}</span></li>)}</ul>
        </section>
      )}
    </Manage>
  );
}
