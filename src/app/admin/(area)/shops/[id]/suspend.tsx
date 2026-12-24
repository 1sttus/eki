"use client";
import { useActionState } from "react";
import { Submit } from "@/components/submit";
import { Field, Notice } from "@/components/ui";
import { setSuspended } from "@/modules/administration/actions";
import type { FormState } from "@/modules/stores/actions";

export function SuspendForm({ id, suspended }: { id: string; suspended: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(setSuspended.bind(null, id, !suspended), {});
  return (
    <form action={action} className="max-w-xl space-y-4">
      {state.ok && <Notice tone="good">{state.ok}</Notice>}
      <Field label={suspended ? "Why are you reinstating it?" : "Why are you suspending it?"} name="reason" error={state.fields?.reason} maxLength={300} hint={suspended ? undefined : "The owner will see this. Customers will not."} />
      <Submit className={suspended ? "btn" : "btn-danger"} busy="Saving">{suspended ? "Reinstate shop" : "Suspend shop"}</Submit>
    </form>
  );
}
