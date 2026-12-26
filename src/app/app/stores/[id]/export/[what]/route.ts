import { bookedText, doneAtName } from "@/modules/orders/ways";
import { desc, inArray } from "drizzle-orm";
import { notFound } from "next/navigation";
import { asStore } from "@/db/client";
import { orderLines, orders } from "@/db/schema";
import { writeCsv } from "@/lib/csv";
import { paymentName, statusName } from "@/modules/orders/workflow";
import { listCustomers } from "@/modules/stores/figures";
import { listProducts, readStore, record, requireStore } from "@/modules/stores/service";

const needs = { orders: "customers.view", customers: "customers.view", products: "products.edit" } as const;
const MOST = 10_000;

/** The shop's own records as a spreadsheet. Each download is written in the activity log. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string; what: string }> }) {
  const { id, what } = await params;
  if (!Object.hasOwn(needs, what)) notFound();
  const kind = what as keyof typeof needs;
  const { person } = await requireStore(id, needs[kind]);
  const { rows, name } = await asStore(id, async (tx) => {
    const { country, slug } = await readStore(tx);
    const money = (minor: number | null) => (minor === null ? "" : (minor / 10 ** country.currencyDecimals).toFixed(country.currencyDecimals));
    const when = (date: Date) => new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeStyle: "short", timeZone: country.timezone }).format(date);
    await record(tx, id, person.id, "data.downloaded", { what: kind });
    const rows: (string | number | null)[][] = [];
    if (kind === "orders") {
      const newest = [desc(orders.placedAt), desc(orders.number)];
      const all = await tx.select().from(orders).orderBy(...newest).limit(MOST);
      const lines = Map.groupBy(await tx.select().from(orderLines).where(inArray(orderLines.orderId, tx.select({ id: orders.id }).from(orders).orderBy(...newest).limit(MOST))), (l) => l.orderId);
      rows.push(["Number", "Placed", "Status", "Payment", "Name", "Phone", "Email", "Area", "Address", "Items", "Currency", "Goods", "Discount", "Delivery", "Total", "Refunded"]);
      for (const o of all) rows.push([o.number, when(o.placedAt), statusName(o), paymentName(o), o.name, o.phone, o.email, o.doneAt ? [doneAtName[o.doneAt], bookedText(o, "en-GB")].filter(Boolean).join(", ") : o.pickup ? "Collecting" : o.area, o.address, (lines.get(o.id) ?? []).map((l) => `${l.quantity} x ${l.name}${l.choices ? ` (${l.choices})` : ""}`).join("; "), o.currency, money(o.subtotalMinor), money(o.discountMinor), money(o.deliveryMinor), money(o.totalMinor), money(o.refundedMinor)]);
    } else if (kind === "customers") {
      rows.push(["Name", "Phone", "Email", "Orders", "Spent", "Last order"]);
      for (const c of (await listCustomers(tx, "", 1, MOST)).rows) rows.push([c.name, c.phone, c.email, c.orders, money(c.spent), c.last ? when(c.last) : ""]);
    } else {
      rows.push(["Name", "Price", "Old price", "Section", "Stock", "Description", "Tags"]);
      for (const p of await listProducts(tx)) rows.push([p.name, money(p.priceMinor), money(p.wasPriceMinor), p.section, p.stock, p.description, p.tags.join(", ")]);
    }
    return { rows, name: `${slug ?? "shop"}-${kind}` };
  });
  return new Response(writeCsv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}.csv"`, "Cache-Control": "private, no-store" } });
}
