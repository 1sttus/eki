import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MarketTabs } from "@/app/site/tabs";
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
    <>
    <AuthFrame title={buying ? "Sign in to order" : "Sign in"}>
      {query.reset && <div className="mb-5"><Notice tone="good">Password saved. Sign in with the new one.</Notice></div>}
      {next?.startsWith("/join/") && <div className="mb-5"><Notice tone="plain">Sign in with the email your invitation went to. If you are new to èki, create an account with it first.</Notice></div>}
      {buying && <div className="mb-5"><Notice tone="plain">Your cart is kept. New here? Create an account below.</Notice></div>}
      <SignInForm signUp join={next} />
    </AuthFrame>
    {!next && <MarketTabs active="account" away signedOut />}
    </>
  );
}
