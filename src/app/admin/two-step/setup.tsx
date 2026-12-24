"use client";
import { useState } from "react";
import QRCode from "qrcode";
import { Field, Notice } from "@/components/ui";
import { authClient } from "@/modules/accounts/client";

export function TwoStepSetup() {
  const [setup, setSetup] = useState<{ qr: string; key: string; codes: string[] } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    if (!setup) {
      const { data, error } = await authClient.twoFactor.enable({ password: String(form.get("password")) });
      if (error || !data || !("totpURI" in data)) setError(error?.message ?? "That did not work. Try again.");
      else setSetup({ qr: await QRCode.toDataURL(data.totpURI, { margin: 1, width: 220 }), key: new URL(data.totpURI).searchParams.get("secret") ?? "", codes: data.backupCodes });
    } else {
      const { error } = await authClient.twoFactor.verifyTotp({ code: String(form.get("code")).replace(/\s/g, "") });
      if (!error) return window.location.assign("/");
      setError("That code is not right. Wait for the next one and try again.");
    }
    setBusy(false);
  };
  return (
    <form key={setup ? "code" : "password"} method="post" onSubmit={send} className="space-y-5">
      {error && <Notice tone="bad">{error}</Notice>}
      {!setup ? (
        <Field label="Your password" name="password" type="password" autoComplete="current-password" required />
      ) : (
        <>
          <p>Scan this with an authenticator app such as Google Authenticator.</p>
          <img src={setup.qr} alt="Setup code to scan" width={220} height={220} />
          <p className="break-all">Or type this key: <strong data-testid="totp-key">{setup.key}</strong></p>
          <div className="rounded-md bg-sheet p-4"><p className="font-semibold">Backup codes. Save these now, because they are shown once.</p><ul className="mt-2 grid grid-cols-2 gap-1">{setup.codes.map((c) => <li key={c}>{c}</li>)}</ul></div>
          <Field label="Code from the app" name="code" inputMode="numeric" autoComplete="one-time-code" required />
        </>
      )}
      <button className="btn w-full" disabled={busy}>{busy ? "Checking" : setup ? "Turn on" : "Continue"}</button>
    </form>
  );
}
