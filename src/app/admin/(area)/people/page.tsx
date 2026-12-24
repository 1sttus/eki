import { formatDate } from "@/components/ui";
import { requireAdmin } from "@/modules/accounts/session";
import { findPeople } from "@/modules/administration/service";
import { Search, Table } from "../parts";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const q = String((await searchParams).q ?? "").trim().slice(0, 100);
  const rows = await findPeople(q);
  return (
    <>
      <h1 className="text-4xl">People</h1>
      <Search q={q} label="Name or email" />
      {rows.length ? <Table head={["Name", "Email", "Phone", "Joined"]}>{rows.map((p) => <tr key={p.id}><td>{p.name}</td><td>{p.email}{!p.emailVerified && <span className="block text-soft">Not confirmed</span>}</td><td>{p.phone ?? "None"}</td><td className="whitespace-nowrap">{formatDate(p.createdAt)}</td></tr>)}</Table> : <p className="text-soft">No one matches that search.</p>}
      {rows.length === 50 && <p className="mt-4 text-soft">Showing the newest 50. Search to find others.</p>}
    </>
  );
}
