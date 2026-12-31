"use client";
import { carry } from "./join";
import { useClerk, useSignIn, useSignUp } from "@clerk/nextjs";
import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Field, Logo, Notice, Symbol } from "@/components/ui";

export function AuthFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-2 md:p-3">
      <div aria-hidden className="relative hidden overflow-hidden bg-market md:order-2 md:block"><Symbol className="absolute left-1/2 top-1/2 h-[62%] -translate-x-1/2 -translate-y-1/2" /></div>
      <main className="mx-auto w-full max-w-md px-5 py-6 md:self-center md:py-12">
        <Logo />
        <h1 className="mb-6 mt-10 text-4xl">{title}</h1>
        {children}
      </main>
    </div>
  );
}

type Problem = { code?: string; message?: string; longMessage?: string; errors?: Problem[] };
const codeOf = (error: Problem | null) => error?.errors?.[0]?.code ?? error?.code ?? "";
const MESSAGES: Record<string, string> = {
  form_identifier_exists: "That email already has an account. Sign in, or reset your password.",
  form_identifier_not_found: "That email and password do not match an account.",
  form_password_incorrect: "That email and password do not match an account.",
  form_password_pwned: "That password has appeared in a data breach elsewhere, so it is not safe. Choose another.",
  form_password_compromised: "That password has appeared in a data breach elsewhere. Choose Forgot password to set a new one.",
  form_code_incorrect: "That code is not right. Check the newest email and try again.",
  verification_expired: "That code has expired. Send a new one.",
  verification_failed: "Too many wrong codes. Send a new one.",
  too_many_requests: "Too many tries. Wait a minute, then try again.",
  user_locked: "Too many tries. This account is locked for an hour.",
};
const say = (error: Problem) => {
  const first = error.errors?.[0] ?? error;
  return MESSAGES[first.code ?? ""] ?? first.longMessage ?? first.message ?? "That did not work. Try again.";
};

type Step = () => Promise<{ error: Problem | null }>;

/** Runs steps in order and stops at the first problem. */
function useSubmit() {
  const clerk = useClerk();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const listen = (status: string) => {
      if (status === "ready" || status === "degraded") setReady(true);
      if (status === "error") setError("Sign-in could not load. Check your internet, then refresh this page.");
    };
    clerk.on("status", listen as never, { notify: true });
    return () => clerk.off("status", listen as never);
  }, [clerk]);
  const run = async (steps: Step[], done: () => void) => {
    setBusy(true);
    setError("");
    try {
      for (const step of steps) {
        const { error } = await step();
        if (error) {
          setError(say(error));
          return setBusy(false);
        }
      }
      done();
    } catch {
      setError("No connection. Check your internet and try again.");
      setBusy(false);
    }
  };
  return { off: busy || !ready, busy, setBusy, error, setError, run };
}

const read = (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  // A password is taken exactly as typed.
  return (name: string) => (name === "password" ? String(form.get(name) ?? "") : String(form.get(name) ?? "").trim());
};

/** A full page load, so the server sees the new session. */
const goTo = (path: string) => ({
  navigate: ({ decorateUrl }: { decorateUrl: (url: string) => string }) => window.location.assign(decorateUrl(path)),
});

function CodeField() {
  return <Field label="Code from the email" name="code" inputMode="numeric" autoComplete="one-time-code" required maxLength={10} />;
}

function SendAgain({ send, disabled }: { send: Step; disabled: boolean }) {
  const [note, setNote] = useState("");
  const again = async () => {
    const { error } = await send().catch(() => ({ error: { message: "No connection. Check your internet and try again." } as Problem }));
    setNote(error ? say(error) : "We sent a new code.");
  };
  return <p><button type="button" className="link" disabled={disabled} onClick={() => void again()}>Send a new code</button> {note && <span role="status">{note}</span>}</p>;
}

export function SignUpForm({ shop, join, buying, policies }: { policies: string; shop: string; join: string | null; buying: boolean }) {
  const { signUp } = useSignUp();
  const { off, busy, setBusy, error, run } = useSubmit();
  // Spaces as "+", the way Clerk's test mode writes them. It rewrites any other form while loading, which cancels a save in progress.
  const next = join ?? (shop ? `/new?${new URLSearchParams({ shop })}` : "/");

  // Clerk remembers a half-finished sign-up, so a refresh comes back to the code.
  if (signUp.status === "missing_requirements" && signUp.emailAddress && signUp.unverifiedFields.includes("email_address") && !signUp.missingFields.length)
    return (
      <AuthFrame title="Check your email">
        <form method="post" className="space-y-5" onSubmit={(event) => {
          const v = read(event);
          void run([() => signUp.verifications.verifyEmailCode({ code: v("code").replace(/\s/g, "") }), () => signUp.finalize(goTo(next))], () => {});
        }}>
          <p>We sent a code to <strong className="break-all">{signUp.emailAddress}</strong>. Enter it to confirm your email.</p>
          {error && <Notice tone="bad">{error}</Notice>}
          <CodeField />
          <button className="btn w-full" disabled={off}>{busy ? "Checking" : "Confirm email"}</button>
          <SendAgain disabled={off} send={() => signUp.verifications.sendEmailCode()} />
          <p><button type="button" className="link" disabled={off} onClick={() => void signUp.reset()}>Use a different email</button></p>
        </form>
      </AuthFrame>
    );

  return (
    <AuthFrame title={buying ? "Create your free account to order" : "Create your account"}>
      {buying && <p className="-mt-3 mb-5 text-lg">Your cart is kept. One account works in every shop on èki. <Link className="link" href={`/sign-in${carry(join)}`}>I already have one</Link></p>}
      <form method="post" className="space-y-5" onSubmit={(event) => {
        const v = read(event);
        const [firstName, ...rest] = v("name").split(/\s+/);
        void run(
          [
            () => signUp.password({ emailAddress: v("email"), password: v("password"), firstName, lastName: rest.join(" "), unsafeMetadata: { phone: v("phone") } }),
            () => signUp.verifications.sendEmailCode(),
          ],
          () => setBusy(false),
        );
      }}>
        {error && <Notice tone="bad">{error}</Notice>}
        <Field label="Your name" name="name" autoComplete="name" required maxLength={80} />
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <Field label="Phone number" name="phone" type="tel" autoComplete="tel" required minLength={7} maxLength={20} />
        <Field label="Password" name="password" type="password" autoComplete="new-password" required minLength={10} maxLength={72} hint="At least 10 characters. A short sentence works well." />
        {/* Clerk draws its bot check here when it needs one. */}
        <div id="clerk-captcha" />
        <button className="btn w-full" disabled={off}>{busy ? "Creating account" : "Create account"}</button>
        <p className="text-[15px] text-soft">By creating an account you accept the <a className="link" href={policies} target="_blank">èki policies</a>.</p>
        {!buying && <p>Already have one? <Link className="link" href={`/sign-in${carry(join)}`}>Sign in</Link></p>}
      </form>
    </AuthFrame>
  );
}

export function SignInForm({ signUp, join = null }: { signUp: boolean; join?: string | null }) {
  const { signIn } = useSignIn();
  const { off, busy, setBusy, error, setError, run } = useSubmit();
  const [code, setCode] = useState(false);
  const finish = () => signIn.finalize(goTo(join ?? "/"));

  if (code)
    return (
      <form method="post" className="space-y-5" onSubmit={(event) => {
        const v = read(event);
        void run([() => signIn.mfa.verifyEmailCode({ code: v("code").replace(/\s/g, "") }), finish], () => {});
      }}>
        <p>This device is new to us, so we emailed you a code. Enter it to finish signing in.</p>
        {error && <Notice tone="bad">{error}</Notice>}
        <CodeField />
        <button className="btn w-full" disabled={off}>{busy ? "Checking" : "Continue"}</button>
        <SendAgain disabled={off} send={() => signIn.mfa.sendEmailCode()} />
      </form>
    );
  return (
    <form method="post" className="space-y-5" onSubmit={(event) => {
      const v = read(event);
      void run([() => signIn.password({ identifier: v("email"), password: v("password") })], () => {
        if (signIn.status === "complete") return void run([finish], () => {});
        if (signIn.supportedSecondFactors.some((f) => f.strategy === "email_code"))
          return void run([() => signIn.mfa.sendEmailCode()], () => { setCode(true); setBusy(false); });
        setError("This account needs a step we cannot show here. Reset your password to continue.");
        setBusy(false);
      });
    }}>
      {error && <Notice tone="bad">{error}</Notice>}
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required />
      <button className="btn w-full" disabled={off}>{busy ? "Signing in" : "Sign in"}</button>
      {signUp && (
        <div className="flex flex-wrap justify-between gap-3">
          <Link className="link" href={`/sign-up${carry(join)}`}>Create an account</Link>
          <Link className="link" href="/forgot-password">Forgot password</Link>
        </div>
      )}
    </form>
  );
}

export function ForgotForm() {
  const { signIn } = useSignIn();
  const { off, busy, setBusy, error, run } = useSubmit();
  const [sent, setSent] = useState(false);

  if (sent)
    return (
      <form method="post" className="space-y-5" onSubmit={(event) => {
        const v = read(event);
        void run(
          [
            // A refused password leaves the code already accepted.
            async () => (signIn.status === "needs_new_password" ? { error: null } : signIn.resetPasswordEmailCode.verifyCode({ code: v("code").replace(/\s/g, "") })),
            () => signIn.resetPasswordEmailCode.submitPassword({ password: v("password"), signOutOfOtherSessions: true }),
          ],
          () => (signIn.status === "complete" ? void run([() => signIn.finalize(goTo("/"))], () => {}) : window.location.assign("/sign-in?reset=1")),
        );
      }}>
        <Notice tone="good">If an account uses that email, a code is on its way.</Notice>
        {error && <Notice tone="bad">{error}</Notice>}
        <CodeField />
        <Field label="New password" name="password" type="password" autoComplete="new-password" required minLength={10} maxLength={72} hint="At least 10 characters. This signs you out everywhere else." />
        <button className="btn w-full" disabled={off}>{busy ? "Saving password" : "Save password"}</button>
        <p><button type="button" className="link" disabled={off} onClick={() => setSent(false)}>Start again</button></p>
      </form>
    );
  return (
    <form method="post" className="space-y-5" onSubmit={(event) => {
      const v = read(event);
      void run(
        [
          async () => {
            const { error } = await signIn.create({ identifier: v("email") });
            // Say the same thing whether or not the account exists.
            if (codeOf(error) === "form_identifier_not_found") return { error: null };
            return error ? { error } : signIn.resetPasswordEmailCode.sendCode();
          },
        ],
        () => { setSent(true); setBusy(false); },
      );
    }}>
      {error && <Notice tone="bad">{error}</Notice>}
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <button className="btn w-full" disabled={off}>{busy ? "Sending code" : "Send reset code"}</button>
    </form>
  );
}

export function SignOut() {
  const clerk = useClerk();
  return <button type="button" className="link" onClick={() => void clerk.signOut({ redirectUrl: "/sign-in" })}>Sign out</button>;
}
