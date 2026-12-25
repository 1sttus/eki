import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Notice } from "@/components/ui";
import { AuthFrame, SignInForm } from "@/modules/accounts/forms";
import { afterSignIn } from "@/modules/accounts/join";
import { getPerson } from "@/modules/accounts/session";

export const metadata: Metadata = { title: "Sign in" };
export default async function Page({ searchParams }: { searchParams: Promise<{ reset?: string; join?: string; next?: string }> }) {
  const query = await searchParams;
  const next = afterSignIn(query);
  if (await getPerson()) redirect(next ?? "/");
  const buying = next?.startsWith("/buy/");
  return (
    <AuthFrame title={buying ? "Sign in to order" : "Sign in"}>
      {query.reset && <div className="mb-5"><Notice tone="good">Password saved. Sign in with the new one.</Notice></div>}
      {next?.startsWith("/join/") && <div className="mb-5"><Notice tone="plain">Sign in with the email your invitation went to. If you are new to EKI, create an account with it first.</Notice></div>}
      {buying && <div className="mb-5"><Notice tone="plain">Your bag is kept. One EKI account works in every shop here. If you are new, create one below.</Notice></div>}
      <SignInForm signUp join={next} />
    </AuthFrame>
  );
}
