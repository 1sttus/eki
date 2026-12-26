"use client";
import { createContext, useActionState, useContext, type ComponentProps, type ReactNode } from "react";
import type { FormState } from "@/modules/stores/form-state";
import { Submit } from "./submit";
import { Field, Notice } from "./ui";

type Action = (state: FormState, form: FormData) => Promise<FormState>;
const Context = createContext<FormState>({});

/** A form that shows what the server said about it. The inputs below pick up their own errors and keep what was typed. */
export function Form({ action, children, button, busy = "Saving", look, className = "space-y-5" }: { action: Action; children?: ReactNode; button: string; busy?: string; look?: string; className?: string }) {
  const [state, run] = useActionState(action, {});
  return (
    <Context.Provider value={state}>
      <form action={run} className={className}>
        {state.error && <Notice tone="bad">{state.error}</Notice>}
        {state.ok && <Notice tone="good">{state.ok}</Notice>}
        {children}
        <Submit busy={busy} className={look}>{button}</Submit>
      </form>
    </Context.Provider>
  );
}
export function Input({ initial = "", ...rest }: Omit<ComponentProps<typeof Field>, "error" | "defaultValue"> & { initial?: string }) {
  const { values, fields } = useContext(Context);
  return <Field {...rest} defaultValue={values?.[rest.name] ?? initial} error={fields?.[rest.name]} />;
}
export function Area({ initial = "", label, name, hint, rows = 3, maxLength }: { initial?: string; label: string; name: string; hint?: string; rows?: number; maxLength?: number }) {
  const { values, fields } = useContext(Context);
  return <Field label={label} name={name} hint={hint} error={fields?.[name]}><textarea id={name} name={name} rows={rows} maxLength={maxLength} defaultValue={values?.[name] ?? initial} className="input" /></Field>;
}
export function Tick({ initial, name, children }: { initial: boolean; name: string; children: ReactNode }) {
  const { values } = useContext(Context);
  return <label className="flex min-h-12 items-center gap-3 font-medium"><input type="checkbox" name={name} defaultChecked={values ? values[name] === "on" : initial} className="h-5 w-5 shrink-0 accent-market-deep" /><span>{children}</span></label>;
}
export function Choose({ initial = "", label, name, hint, options }: { initial?: string; label: string; name: string; hint?: string; options: (readonly [value: string, text: string])[] }) {
  const { values, fields } = useContext(Context);
  return <Field label={label} name={name} hint={hint} error={fields?.[name]}><select key={values?.[name] ?? initial} id={name} name={name} defaultValue={values?.[name] ?? initial} className="input">{options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></Field>;
}
