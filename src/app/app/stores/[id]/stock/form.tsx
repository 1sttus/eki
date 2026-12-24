"use client";
import { useActionState } from "react";
import { Submit } from "@/components/submit";
import { Notice } from "@/components/ui";
import { saveStock } from "@/modules/stores/business-actions";
import type { FormState } from "@/modules/stores/form-state";

export function StockForm({ storeId, rows, edit, low }: { storeId: string; rows: { key: string; name: string; choices: string; stock: number | null }[]; edit: boolean; low: number }) {
  const [state, action] = useActionState<FormState, FormData>(saveStock.bind(null, storeId), {});
  return (
    <form action={action} className="mt-4">
      {state.error && <div className="mb-4"><Notice tone="bad">{state.error}</Notice></div>}
      {state.ok && <div className="mb-4"><Notice tone="good">{state.ok}</Notice></div>}
      <ul className="divide-y divide-line border-y border-line">
        {rows.map((r) => {
          const was = r.stock?.toString() ?? "";
          const name = r.choices ? `${r.name}, ${r.choices}` : r.name;
          return (
            <li key={r.key} className="flex items-center justify-between gap-4 px-1 py-2.5">
              <span className="min-w-0"><span className="block truncate font-medium">{r.name}</span>{r.choices && <span className="block text-soft">{r.choices}</span>}</span>
              <span className="flex shrink-0 items-center gap-3">
                {r.stock !== null && r.stock <= low && <span className={`text-[15px] font-semibold ${r.stock ? "" : "text-red"}`}>{r.stock ? "Low" : "Sold out"}</span>}
                {edit ? <><input type="hidden" key={`from:${was}`} name={`from:${r.key}`} value={was} /><input key={`to:${was}`} name={`to:${r.key}`} defaultValue={state.values?.[`to:${r.key}`] ?? was} inputMode="numeric" maxLength={7} aria-label={`Stock of ${name}`} placeholder="To order" className="input !w-28 text-right tabular-nums" /></> : <span className="tabular-nums">{r.stock ?? "Made to order"}</span>}
              </span>
            </li>
          );
        })}
      </ul>
      {edit && <div className="sticky bottom-0 mt-4 flex flex-wrap items-center gap-4 bg-white py-3"><Submit busy="Saving">Save stock</Submit><span className="text-[15px] text-soft">Leave a box empty if you make it to order.</span></div>}
    </form>
  );
}
