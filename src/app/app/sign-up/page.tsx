import type { Metadata } from "next";
import { AuthFrame, SignUpForm } from "@/modules/accounts/forms";

export const metadata: Metadata = { title: "Create your account" };
export default async function Page({ searchParams }: { searchParams: Promise<{ shop?: string }> }) {
  const { shop } = await searchParams;
  return <AuthFrame title="Create your account"><SignUpForm shop={typeof shop === "string" ? shop.trim().slice(0, 60) : ""} /></AuthFrame>;
}
