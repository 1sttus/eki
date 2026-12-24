import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignUpForm } from "@/modules/accounts/forms";
import { getPerson } from "@/modules/accounts/session";

export const metadata: Metadata = { title: "Create your account" };
export default async function Page({ searchParams }: { searchParams: Promise<{ shop?: string }> }) {
  if (await getPerson()) redirect("/");
  const { shop } = await searchParams;
  return <SignUpForm shop={typeof shop === "string" ? shop.trim().slice(0, 60) : ""} />;
}
