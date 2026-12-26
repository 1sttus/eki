import Link from "next/link";
import { requireAdmin } from "@/modules/accounts/session";
import { readTrades } from "@/modules/administration/designs";
import { DesignForm } from "../form";

export default async function Page() {
  await requireAdmin();
  return (
    <>
      <p className="mb-3"><Link className="link" href="/designs">Design vault</Link></p>
      <h1 className="text-4xl">Add a design</h1>
      <DesignForm id={null} trades={await readTrades()} initial={{ name: "", about: "", layout: "market", trades: [], fresh: true, published: false, sort: 5, style: {} }} />
    </>
  );
}
