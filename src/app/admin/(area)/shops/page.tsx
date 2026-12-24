import Link from "next/link";
import { formatDate } from "@/components/ui";
import { requireAdmin } from "@/modules/accounts/session";
import { findStores } from "@/modules/administration/service";
import { Search, status, Table } from "../parts";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const q = String((await searchParams).q ?? "").trim().slice(0, 100);
  const rows = await findStores(q);
  return (
    <>
      <h1 className="text-4xl">Shops</h1>
      <Search q={q} label="Shop name, address or owner's email" />
      {rows.length ? (
        <Table head={["Shop", "Address", "Owner", "Status", "Started"]}>
          {rows.map((s) => <tr key={s.id}><td><Link className="link" href={`/shops/${s.id}`}>{s.name || "Unnamed shop"}</Link></td><td>{s.slug ?? "None"}</td><td>{s.owner}<span className="block text-soft">{s.ownerEmail}</span></td><td>{status(s)}</td><td className="whitespace-nowrap">{formatDate(s.createdAt)}</td></tr>)}
        </Table>
      ) : <p className="text-soft">{q ? "No shop matches that search." : "No one has started a shop yet."}</p>}
      {rows.length === 50 && <p className="mt-4 text-soft">Showing the newest 50. Search to find others.</p>}
    </>
  );
}
