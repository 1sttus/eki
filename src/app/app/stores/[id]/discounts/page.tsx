import { desc } from "drizzle-orm";
import { Choose, Form, Input } from "@/components/form";
import { Submit } from "@/components/submit";
import { asStore } from "@/db/client";
import { discounts } from "@/db/schema";
import { moneyIn } from "@/modules/orders/checkout";
import { addDiscount, switchDiscount } from "@/modules/stores/business-actions";
import { readStore, requireStore } from "@/modules/stores/service";
import { dateIn, Manage } from "../manage";

export const metadata = { title: "Discounts" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireStore(id, "discounts.edit");
  const { current: { country, store }, rows } = await asStore(id, async (tx) => ({ current: await readStore(tx), rows: await tx.select().from(discounts).orderBy(desc(discounts.createdAt)).limit(200) }));
  const money = (minor: number) => moneyIn(country, minor, store.currency);
  return (
    <Manage id={id} title="Discounts" active="Discounts">
      {rows.length > 0 && (
        <ul className="mb-10 divide-y divide-line border-y border-line">
          {rows.map((d) => {
            const over = d.endsAt && +d.endsAt <= Date.now(), used = d.maxUses !== null && d.uses >= d.maxUses;
            return (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-1 py-3.5">
                <span><strong className="font-display text-lg">{d.code}</strong><span className="block text-soft">{d.kind === "percent" ? `${d.value}% off` : `${money(d.value)} off`}{d.minMinor > 0 && ` orders of ${money(d.minMinor)} or more`}{d.endsAt && `, until ${dateIn(country, new Date(+d.endsAt - 1), false)}`}. Used {d.uses}{d.maxUses !== null && ` of ${d.maxUses}`} {d.uses === 1 && d.maxUses === null ? "time" : "times"}.</span></span>
                {over ? <span className="text-soft">Ended</span> : used ? <span className="text-soft">Used up</span> : <form action={switchDiscount.bind(null, id, d.id, !d.active)} className="flex items-center gap-4"><span className={d.active ? "font-semibold text-leaf" : "text-soft"}>{d.active ? "On" : "Off"}</span><Submit busy="Saving" className="link">{d.active ? "Turn off" : "Turn on"}</Submit></form>}
              </li>
            );
          })}
        </ul>
      )}
      <section className="max-w-2xl">
        <h2 className="mb-5 text-2xl">Make a code</h2>
        <Form action={addDiscount.bind(null, id)} button="Make this code">
          <Input label="Code" name="code" maxLength={20} autoCapitalize="characters" hint="What customers type at checkout, like XMAS10." />
          <div className="grid gap-5 sm:grid-cols-2">
            <Choose label="Takes off" name="kind" initial="percent" options={[["percent", "A percentage"], ["amount", `An amount (${store.currency})`]]} />
            <Input label="How much?" name="value" inputMode="decimal" hint="10 means 10% if you chose a percentage." />
            <Input label={`Smallest order (${store.currency}, optional)`} name="min" inputMode="decimal" />
            <Input label="How many times can it be used? (optional)" name="uses" inputMode="numeric" />
            <Input label="Last day (optional)" name="until" type="date" />
          </div>
          <p className="text-soft">A code takes money off the goods, not the delivery.</p>
        </Form>
      </section>
    </Manage>
  );
}
