"use client";
import { useActionState } from "react";
import { Submit } from "@/components/submit";
import { Field, Notice } from "@/components/ui";
import { approveForMarket, refuseForMarket } from "@/modules/administration/actions";
import type { FormState } from "@/modules/stores/actions";

/** Decides whether a shop's products show on the market, and up to which day. */
export function MarketForms({ id, listed, until, note }: { id: string; listed: boolean; until: string; note: string }) {
  const [yes, approve] = useActionState<FormState, FormData>(approveForMarket.bind(null, id), {});
  const [no, refuse] = useActionState<FormState, FormData>(refuseForMarket.bind(null, id), {});
  return (
    <div className="grid max-w-4xl gap-8 md:grid-cols-2">
      <form action={approve} className="space-y-4">
        {(yes.ok || yes.error) && <Notice tone={yes.ok ? "good" : "bad"}>{yes.ok ?? yes.error}</Notice>}
        <Field label="Subscription paid until" name="until" type="date" defaultValue={yes.values?.until ?? until} key={`u${until}`} error={yes.fields?.until} required hint="The shop leaves the market after this day." />
        <Field label="How it was paid" name="note" defaultValue={yes.values?.note ?? note} key={`n${note}`} error={yes.fields?.note} required maxLength={200} hint="Only administrators see this." />
        <Submit busy="Saving">{listed ? "Save subscription" : "Approve for the market"}</Submit>
      </form>
      <form action={refuse} className="space-y-4">
        {(no.ok || no.error) && <Notice tone={no.ok ? "good" : "bad"}>{no.ok ?? no.error}</Notice>}
        <Field label={listed ? "Why are you taking it off the market?" : "Why are you refusing it?"} name="why" error={no.fields?.why} maxLength={300} hint="The owner will see this. Their shop stays open at its own address." />
        <Submit className="btn-danger" busy="Saving">{listed ? "Take off the market" : "Refuse"}</Submit>
      </form>
    </div>
  );
}
