import { redirect } from "next/navigation";
import { carry } from "@/modules/accounts/join";
import { getPerson } from "@/modules/accounts/session";
import { listMyStores } from "@/modules/stores/service";
import { AccountView } from "./view";

export const metadata = { title: "Your account" };
/** Orders and shops, for anyone who asks for them. */
export default async function Page() {
  const person = (await getPerson()) ?? redirect(`/sign-in${carry("/account")}`);
  return <AccountView person={person} shops={await listMyStores(person.id)} />;
}
