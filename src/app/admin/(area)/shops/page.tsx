import Link from "next/link";
import { formatDate } from "@/components/ui";
import { requireAdmin } from "@/modules/accounts/session";
import { findStores } from "@/modules/administration/service";
import { place, Search, status, Table } from "../parts";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; show?: string }> }) {
  await requireAdmin();
  const query = await searchParams;
  const q = String(query.q ?? "").trim().slice(0, 100), asking = query.show === "waiting";
  const rows = await findStores(q, asking);
  return (
    <>
      <h1 className="text-4xl">{asking ? "Waiting for the market" : "Shops"}</h1>
      <p className="mt-3">{asking ? <Link className="link" href="/shops">All shops</Link> : <Link className="link" href="/shops?show=waiting">Shops waiting to join the market</Link>}</p>
      <Search q={q} label="Shop name, address or owner's email" />
      {rows.length ? (
        <Table head={["Shop", "Address", "Owner", "Status", "Market", "Started"]}>
          {rows.map((s) => <tr key={s.id}><td><Link className="link" href={`/shops/${s.id}`}>{s.name || "Unnamed shop"}</Link></td><td>{s.slug ?? "None"}</td><td>{s.owner}<span className="block text-soft">{s.ownerEmail}</span></td><td>{status(s)}</td><td>{place(s)}</td><td className="whitespace-nowrap">{formatDate(s.createdAt)}</td></tr>)}
        </Table>
      ) : <p className="text-soft">{asking && !q ? "No shop is waiting." : q ? "No shop matches that search." : "No one has started a shop yet."}</p>}
      {rows.length === 50 && <p className="mt-4 text-soft">Showing the newest 50. Search to find others.</p>}
    </>
  );
}
