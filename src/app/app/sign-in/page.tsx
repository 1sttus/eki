import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Notice } from "@/components/ui";
import { AuthFrame, SignInForm } from "@/modules/accounts/forms";
import { getPerson } from "@/modules/accounts/session";

export const metadata: Metadata = { title: "Sign in" };
export default async function Page({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  if (await getPerson()) redirect("/");
  return (
    <AuthFrame title="Sign in">
      {(await searchParams).reset && <div className="mb-5"><Notice tone="good">Password saved. Sign in with the new one.</Notice></div>}
      <SignInForm signUp />
    </AuthFrame>
  );
}
