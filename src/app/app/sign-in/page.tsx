import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Notice } from "@/components/ui";
import { AuthFrame, SignInForm } from "@/modules/accounts/forms";
import { afterSignIn } from "@/modules/accounts/join";
import { getPerson } from "@/modules/accounts/session";

export const metadata: Metadata = { title: "Sign in" };
export default async function Page({ searchParams }: { searchParams: Promise<{ reset?: string; join?: string }> }) {
  const { reset, join } = await searchParams;
  const next = afterSignIn(join);
  if (await getPerson()) redirect(next ?? "/");
  return (
    <AuthFrame title="Sign in">
      {reset && <div className="mb-5"><Notice tone="good">Password saved. Sign in with the new one.</Notice></div>}
      {next && <div className="mb-5"><Notice tone="plain">Sign in with the email your invitation went to. If you are new to EKI, create an account with it first.</Notice></div>}
      <SignInForm signUp join={next} />
    </AuthFrame>
  );
}
