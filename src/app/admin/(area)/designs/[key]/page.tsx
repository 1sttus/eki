import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice } from "@/components/ui";
import { requireAdmin } from "@/modules/accounts/session";
import { readOne, readTrades } from "@/modules/administration/designs";
import { DesignForm } from "../form";

export default async function Page({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: Promise<{ added?: string }> }) {
  await requireAdmin();
  const [design, trades] = await Promise.all([readOne((await params).key), readTrades()]);
  if (!design) notFound();
  const { key, ...initial } = design;
  return (
    <>
      <p className="mb-3"><Link className="link" href="/designs">Design vault</Link></p>
      <h1 className="text-4xl">{design.name}</h1>
      {(await searchParams).added && <div className="mt-5"><Notice tone="good">{design.published ? "Added. Sellers can choose it now." : "Added. Sellers cannot see it until you publish it."}</Notice></div>}
      <DesignForm id={key} trades={trades} initial={initial} />
    </>
  );
}
