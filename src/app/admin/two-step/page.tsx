import { redirect } from "next/navigation";
import { AuthFrame, SignOut } from "@/modules/accounts/forms";
import { requireAdminAccount } from "@/modules/accounts/session";
import { hasPass, isSetUp } from "@/modules/accounts/two-step";
import { CodeForm, TwoStepSetup } from "./setup";

export const metadata = { title: "Two-step sign-in", robots: { index: false } };
export default async function Page() {
  const person = await requireAdminAccount();
  if (await hasPass(person.sessionId, person.id)) redirect("/");
  if (await isSetUp(person.id)) return <AuthFrame title="Enter your code"><CodeForm /></AuthFrame>;
  return (
    <AuthFrame title="Turn on two-step sign-in">
      <p className="mb-6">Administrators can see every shop, so a password alone is not enough here.</p>
      {person.justSignedIn ? <TwoStepSetup /> : <><p className="mb-6">Sign in again first, so we know it is you.</p><SignOut /></>}
    </AuthFrame>
  );
}
