import Link from "next/link";
import { Notice } from "@/components/ui";
import { AuthFrame, ResetForm } from "@/modules/accounts/forms";

export const metadata = { title: "Choose a new password", referrer: "no-referrer" };
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthFrame title="Choose a new password">
      {typeof token === "string" ? <ResetForm token={token} /> : <><Notice tone="bad">This link has expired or was already used.</Notice><p className="mt-5"><Link className="link" href="/forgot-password">Send a new link</Link></p></>}
    </AuthFrame>
  );
}
