"use client";
import { useActionState, useState } from "react";
import { Field, Notice } from "@/components/ui";
import { SignOut } from "@/modules/accounts/forms";
import { enterCode, startTwoStep } from "@/modules/accounts/two-step-actions";

export function CodeForm({ first = false }: { first?: boolean }) {
  const [error, action, busy] = useActionState(enterCode, "");
  return (
    <form action={action} className="space-y-5">
      {error && <Notice tone="bad">{error}</Notice>}
      <Field label="Code from your authenticator app" name="code" autoComplete="one-time-code" required maxLength={20} hint={first ? undefined : "Lost your phone? Enter one of your backup codes instead."} />
      <button className="btn w-full" disabled={busy}>{busy ? "Checking" : first ? "Turn on" : "Continue"}</button>
      {!first && <SignOut />}
    </form>
  );
}

export function TwoStepSetup() {
  const [setup, setSetup] = useState<Awaited<ReturnType<typeof startTwoStep>>>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const start = async () => {
    setBusy(true);
    const made = await startTwoStep().catch(() => null);
    if (made) setSetup(made);
    else setError("That did not work. Sign out, sign in again and retry.");
    setBusy(false);
  };
  if (!setup)
    return (
      <div className="space-y-5">
        {error && <Notice tone="bad">{error}</Notice>}
        <button className="btn w-full" disabled={busy} onClick={() => void start()}>{busy ? "Making your code" : "Set up my phone"}</button>
        <SignOut />
      </div>
    );
  return (
    <div className="space-y-5">
      <p>Scan this with an authenticator app such as Google Authenticator.</p>
      <img src={setup.qr} alt="Setup code to scan" width={220} height={220} />
      <p className="break-all">Or type this key: <strong data-testid="totp-key">{setup.key}</strong></p>
      <div className="rounded-md bg-sheet p-4"><p className="font-semibold">Backup codes. Save these now, because they are shown once.</p><ul className="mt-2 grid grid-cols-2 gap-1" data-testid="backup-codes">{setup.codes.map((c) => <li key={c}>{c}</li>)}</ul></div>
      <CodeForm first />
    </div>
  );
}
