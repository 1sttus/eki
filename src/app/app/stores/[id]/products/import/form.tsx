"use client";
import { useActionState } from "react";
import { Submit } from "@/components/submit";
import { Field, Notice } from "@/components/ui";
import { importProducts } from "@/modules/stores/business-actions";

export function ImportForm({ storeId }: { storeId: string }) {
  const [state, action] = useActionState(importProducts.bind(null, storeId), {} as Awaited<ReturnType<typeof importProducts>>);
  return (
    <form action={action} className="space-y-5">
      {state.error && <Notice tone="bad">{state.error}{state.problems && <ul className="mt-2 list-disc pl-5 font-normal">{state.problems.map((p) => <li key={p}>{p}</li>)}</ul>}</Notice>}
      {state.ok && <Notice tone="good">{state.ok}</Notice>}
      <Field label="Your CSV file" name="file" type="file" accept=".csv,text/csv" required />
      <Submit busy="Adding">Add these products</Submit>
    </form>
  );
}
