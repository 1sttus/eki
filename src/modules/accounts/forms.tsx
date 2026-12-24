"use client";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { Field, Logo, Notice, Weave } from "@/components/ui";
import { authClient } from "./client";

export function AuthFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,34rem)]">
      <Weave scale={1.6} className="h-20 md:order-2 md:h-auto" />
      <main className="mx-auto w-full max-w-md px-5 py-8 md:py-16">
        <Logo />
        <h1 className="mb-6 mt-10 text-4xl">{title}</h1>
        {children}
      </main>
    </div>
  );
}

type Result = { error: { message?: string; status?: number; code?: string } | null };

function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (work: () => Promise<Result>, done: () => void) => {
    setBusy(true);
    setError("");
    try {
      const { error } = await work();
      if (!error) return done();
      setError(
        error.status === 429 ? "Too many tries. Wait a minute, then try again."
        : error.code === "EMAIL_NOT_VERIFIED" ? "Confirm your email first. We have sent you a new link."
        : error.code === "INVALID_EMAIL_OR_PASSWORD" ? "That email and password do not match an account."
        : error.message || "That did not work. Try again.",
      );
    } catch {
      setError("No connection. Check your internet and try again.");
    }
    setBusy(false);
  };
  return { busy, error, setError, run };
}
const read = (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  return (name: string) => String(form.get(name) ?? "").trim();
};

export function SignUpForm({ shop }: { shop: string }) {
  const { busy, error, run } = useSubmit();
  return (
    <form
      method="post"
      className="space-y-5"
      onSubmit={(event) => {
        const v = read(event);
        const password = String(new FormData(event.currentTarget).get("password"));
        void run(
          () => authClient.signUp.email({ name: v("name"), email: v("email"), phone: v("phone"), password, callbackURL: shop ? `/new?shop=${encodeURIComponent(shop)}` : "/new" }),
          () => window.location.assign(`/check-email`),
        );
      }}
    >
      {error && <Notice tone="bad">{error}</Notice>}
      <Field label="Your name" name="name" autoComplete="name" required maxLength={80} />
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <Field label="Phone number" name="phone" type="tel" autoComplete="tel" required minLength={7} maxLength={20} />
      <Field label="Password" name="password" type="password" autoComplete="new-password" required minLength={10} maxLength={128} hint="At least 10 characters. A short sentence works well." />
      <button className="btn w-full" disabled={busy}>{busy ? "Creating account" : "Create account"}</button>
      <p>Already have one? <Link className="link" href="/sign-in">Sign in</Link></p>
    </form>
  );
}

export function SignInForm({ signUp }: { signUp: boolean }) {
  const { busy, error, run } = useSubmit();
  const [code, setCode] = useState(false);
  const home = () => window.location.assign("/");
  if (code)
    return (
      <form
        method="post"
        className="space-y-5"
        onSubmit={(event) => {
          const v = read(event);
          const value = v("code").replace(/\s/g, "");
          void run(() => (/^\d{6}$/.test(value) ? authClient.twoFactor.verifyTotp({ code: value }) : authClient.twoFactor.verifyBackupCode({ code: value })), home);
        }}
      >
        {error && <Notice tone="bad">{error}</Notice>}
        <Field label="Code from your authenticator app" name="code" autoComplete="one-time-code" required autoFocus hint="Lost your phone? Enter one of your backup codes instead." />
        <button className="btn w-full" disabled={busy}>{busy ? "Checking" : "Continue"}</button>
      </form>
    );
  return (
    <form
      method="post"
      className="space-y-5"
      onSubmit={(event) => {
        const v = read(event);
        const password = String(new FormData(event.currentTarget).get("password"));
        let second = false;
        void run(
          async () => {
            const result = await authClient.signIn.email({ email: v("email"), password, callbackURL: "/" });
            second = Boolean(result.data && "twoFactorRedirect" in result.data);
            return result;
          },
          () => (second ? setCode(true) : home()),
        ).then(() => undefined);
      }}
    >
      {error && <Notice tone="bad">{error}</Notice>}
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required />
      <button className="btn w-full" disabled={busy}>{busy ? "Signing in" : "Sign in"}</button>
      {signUp && (
        <div className="flex flex-wrap justify-between gap-3">
          <Link className="link" href="/sign-up">Create an account</Link>
          <Link className="link" href="/forgot-password">Forgot password</Link>
        </div>
      )}
    </form>
  );
}

export function ForgotForm() {
  const { busy, error, run } = useSubmit();
  const [sent, setSent] = useState(false);
  if (sent) return <Notice tone="good">If an account uses that email, a reset link is on its way. It works for one hour.</Notice>;
  return (
    <form method="post" className="space-y-5" onSubmit={(event) => {
      const v = read(event);
      void run(() => authClient.requestPasswordReset({ email: v("email"), redirectTo: "/reset-password" }), () => setSent(true));
    }}>
      {error && <Notice tone="bad">{error}</Notice>}
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <button className="btn w-full" disabled={busy}>{busy ? "Sending link" : "Send reset link"}</button>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const { busy, error, run } = useSubmit();
  return (
    <form method="post" className="space-y-5" onSubmit={(event) => {
      event.preventDefault();
      const newPassword = String(new FormData(event.currentTarget).get("password"));
      void run(() => authClient.resetPassword({ newPassword, token }), () => window.location.assign("/sign-in?reset=1"));
    }}>
      {error && <Notice tone="bad">{error}</Notice>}
      <Field label="New password" name="password" type="password" autoComplete="new-password" required minLength={10} maxLength={128} hint="At least 10 characters. This signs you out everywhere else." />
      <button className="btn w-full" disabled={busy}>{busy ? "Saving password" : "Save password"}</button>
    </form>
  );
}

export function SignOut() {
  return <button className="link" onClick={() => void authClient.signOut().finally(() => window.location.assign("/sign-in"))}>Sign out</button>;
}
