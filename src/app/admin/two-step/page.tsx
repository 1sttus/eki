import { notFound, redirect } from "next/navigation";
import { AuthFrame } from "@/modules/accounts/forms";
import { isAdmin, requirePerson } from "@/modules/accounts/session";
import { TwoStepSetup } from "./setup";

export const metadata = { title: "Two-step sign-in", robots: { index: false } };
export default async function Page() {
  const person = await requirePerson();
  if (!(await isAdmin(person.id))) notFound();
  if (person.twoFactorEnabled) redirect("/");
  return <AuthFrame title="Turn on two-step sign-in"><p className="mb-6">Administrators can see every shop, so a password alone is not enough here.</p><TwoStepSetup /></AuthFrame>;
}
