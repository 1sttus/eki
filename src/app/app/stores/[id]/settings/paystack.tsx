"use client";
import { useActionState, useState } from "react";
import { Submit } from "@/components/submit";
import { Field, Notice } from "@/components/ui";
import type { Bank } from "@/modules/payments/paystack";
import { connectPaystack } from "@/modules/stores/business-actions";

export function PaystackForm({ storeId, banks }: { storeId: string; banks: Bank[] }) {
  const [state, action] = useActionState(connectPaystack.bind(null, storeId), {} as Awaited<ReturnType<typeof connectPaystack>>);
  // Changing either box puts the check back to the start.
  const [bank, setBank] = useState("");
  const [number, setNumber] = useState("");
  const found = state.found && state.values?.bank === bank && state.values?.number === number ? state.found : null;
  return (
    <form action={action} className="space-y-5">
      {state.error && <Notice tone="bad">{state.error}</Notice>}
      {state.ok && <Notice tone="good">{state.ok}</Notice>}
      <Field label="Your bank" name="bank" error={state.fields?.bank}><select id="bank" name="bank" value={bank} onChange={(e) => setBank(e.target.value)} className="input"><option value="">Choose a bank</option>{banks.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}</select></Field>
      <Field label="Account number" name="number" inputMode="numeric" maxLength={20} value={number} onChange={(e) => setNumber(e.target.value)} error={state.fields?.number} />
      {found && <><input type="hidden" name="agreed" value={found} /><Notice tone="plain">This account belongs to {found}. Is that right?</Notice></>}
      <Submit busy="Checking with the bank">{found ? "Yes, pay me here" : "Check this account"}</Submit>
    </form>
  );
}
