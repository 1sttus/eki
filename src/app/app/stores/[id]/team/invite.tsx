"use client";
import { useActionState, useState } from "react";
import { Submit } from "@/components/submit";
import { Field, Notice } from "@/components/ui";
import { invitePerson } from "@/modules/stores/business-actions";

export function InviteForm({ storeId, roles }: { storeId: string; roles: [string, string][] }) {
  const [state, action] = useActionState(invitePerson.bind(null, storeId), {} as Awaited<ReturnType<typeof invitePerson>>);
  const [copied, setCopied] = useState("");
  return (
    <form action={action} className="space-y-5">
      {state.error && <Notice tone="bad">{state.error}</Notice>}
      {state.link && <Notice tone="good">{state.ok}<span className="mt-2 flex gap-2"><input readOnly value={state.link} aria-label="Invitation link" onFocus={(e) => e.target.select()} className="input min-w-0 flex-1 font-normal" /><button type="button" className="btn-quiet" onClick={() => void navigator.clipboard.writeText(state.link!).then(() => setCopied(state.link!), () => {})}>{copied === state.link ? "Copied" : "Copy"}</button></span></Notice>}
      <Field label="Their email" name="email" type="email" defaultValue={state.values?.email ?? ""} error={state.fields?.email} required />
      <Field label="Role" name="role" error={state.fields?.role}><select id="role" name="role" defaultValue={state.values?.role ?? "order_manager"} className="input">{roles.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></Field>
      <Submit busy="Making the link">Invite</Submit>
    </form>
  );
}
