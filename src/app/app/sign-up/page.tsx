import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignUpForm } from "@/modules/accounts/forms";
import { afterSignIn } from "@/modules/accounts/join";
import { getPerson } from "@/modules/accounts/session";

export const metadata: Metadata = { title: "Create your account" };
export default async function Page({ searchParams }: { searchParams: Promise<{ shop?: string; join?: string }> }) {
  const { shop, join } = await searchParams;
  const next = afterSignIn(join);
  if (await getPerson()) redirect(next ?? "/");
  return <SignUpForm shop={typeof shop === "string" ? shop.trim().slice(0, 60) : ""} join={next} />;
}
