import { asPerson } from "@/db/client";
import { requirePerson } from "@/modules/accounts/session";
import { listCategories, listCountries } from "@/modules/stores/service";
import { StartForm } from "../stores/[id]/setup/[step]/forms";
import { SetupFrame } from "../stores/[id]/setup/[step]/frame";

export const metadata = { title: "What do you sell?" };
export default async function Page({ searchParams }: { searchParams: Promise<{ shop?: string }> }) {
  const { shop } = await searchParams;
  const person = await requirePerson();
  const { categories, countries } = await asPerson(person.id, async (tx) => ({ categories: await listCategories(tx), countries: await listCountries(tx) }));
  return (
    <SetupFrame step={1} title="What do you sell?" lead={`Welcome, ${person.name.split(" ")[0]}. This picks a starting design. You can change it later.`}>
      <StartForm categories={categories} countries={countries} name={typeof shop === "string" ? shop : ""} />
    </SetupFrame>
  );
}
