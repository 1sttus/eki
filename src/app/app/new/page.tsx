import { asPublic } from "@/db/client";
import { requirePerson } from "@/modules/accounts/session";
import { listCountries, readKnown } from "@/modules/stores/service";
import { StartForm } from "../stores/[id]/setup/[step]/forms";
import { SetupFrame } from "../stores/[id]/setup/[step]/frame";

export const metadata = { title: "Start your shop" };
export default async function Page({ searchParams }: { searchParams: Promise<{ shop?: string }> }) {
  const { shop } = await searchParams;
  const person = await requirePerson();
  const { known, countries } = await asPublic(async (tx) => ({ known: await readKnown(tx), countries: await listCountries(tx) }));
  return (
    <SetupFrame step={1} title="Start your shop" lead={`Welcome, ${person.name.split(" ")[0]}. Whatever you sell or do, it starts here. You can change this later.`}>
      <StartForm known={known} countries={countries} name={typeof shop === "string" ? shop : ""} />
    </SetupFrame>
  );
}
