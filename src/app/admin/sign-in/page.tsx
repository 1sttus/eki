import { redirect } from "next/navigation";
import { AuthFrame, SignInForm } from "@/modules/accounts/forms";
import { getPerson } from "@/modules/accounts/session";

export const metadata = { title: "Administration", robots: { index: false } };
export default async function Page() {
  if (await getPerson()) redirect("/");
  return <AuthFrame title="Administration"><SignInForm signUp={false} /></AuthFrame>;
}
