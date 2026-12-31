import { redirect } from "next/navigation";
import { marketUrl } from "@/lib/shop-url";
import { requirePerson } from "@/modules/accounts/session";
import { listMyStores } from "@/modules/stores/service";
import { AccountView } from "./account/view";

export const metadata = { title: "Your account" };
/** Where signing in leads. Someone who runs a shop sees their shops. Everyone else came to buy, so they go to the market. */
export default async function Page() {
  const person = await requirePerson();
  const shops = await listMyStores(person.id);
  if (!shops.length) redirect(marketUrl("/market"));
  return <AccountView person={person} shops={shops} />;
}
