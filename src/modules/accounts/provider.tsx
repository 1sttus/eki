import { ClerkProvider } from "@clerk/nextjs";
import { headers } from "next/headers";
import type { ReactNode } from "react";

/** Wraps the two surfaces that have sign-in. èki draws its own forms, so Clerk's are not downloaded. */
export async function SignInProvider({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider nonce={(await headers()).get("x-nonce") ?? undefined} prefetchUI={false} telemetry={false} signInUrl="/sign-in" signUpUrl="/sign-up">
      {children}
    </ClerkProvider>
  );
}
