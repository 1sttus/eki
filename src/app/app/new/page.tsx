import { asPerson, asPublic } from "@/db/client";
import { requirePerson } from "@/modules/accounts/session";
import { listKinds, SERVICES } from "@/modules/stores/kinds";
import { listCategories, listCountries } from "@/modules/stores/service";
import { StartForm } from "../stores/[id]/setup/[step]/forms";
import { SetupFrame } from "../stores/[id]/setup/[step]/frame";

export const metadata = { title: "Start your shop" };
export default async function Page({ searchParams }: { searchParams: Promise<{ shop?: string }> }) {
  const { shop } = await searchParams;
  const person = await requirePerson();
  const { categories, countries } = await asPerson(person.id, async (tx) => ({ categories: await listCategories(tx), countries: await listCountries(tx) }));
  const services = (await asPublic((tx) => listKinds(tx, SERVICES)))[0]!.kinds;
  return (
    <SetupFrame step={1} title="Start your shop" lead={`Welcome, ${person.name.split(" ")[0]}. Selling goods or offering a service, it starts here. You can change this later.`}>
      <StartForm categories={categories} services={services} countries={countries} name={typeof shop === "string" ? shop : ""} />
    </SetupFrame>
  );
}
