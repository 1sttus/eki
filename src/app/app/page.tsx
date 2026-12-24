import Link from "next/link";
import { redirect } from "next/navigation";
import { Tile } from "@/components/ui";
import { env } from "@/lib/env";
import { requirePerson } from "@/modules/accounts/session";
import { listMyStores, MAX_STORES_PER_PERSON } from "@/modules/stores/service";
import { Shell } from "./shell";

export const metadata = { title: "Your shops" };
export default async function Page() {
  const person = await requirePerson();
  const shops = await listMyStores(person.id);
  if (!shops.length) redirect("/new");
  const base = env.baseDomain.replace(/:\d+$/, "");
  return (
    <Shell>
      <h1 className="text-4xl">Your shops</h1>
      <ul className="mt-8 space-y-4">
        {shops.map((s) => (
          <li key={s.id}>
            <Link href={s.publishedAt || s.setupStep >= 7 ? `/stores/${s.id}` : `/stores/${s.id}/setup/${s.setupStep}`} className="flex overflow-hidden rounded-lg bg-sheet hover:outline-2 hover:outline-ink">
              <Tile color={s.color} name={s.name} className="w-24 shrink-0 md:w-32" />
              <span className="min-w-0 p-4 md:p-5">
                <span className="block truncate font-display text-2xl font-bold">{s.name || "Unnamed shop"}</span>
                <span className="block truncate text-soft">{s.slug ? `${s.slug}.${base}` : "No address yet"}</span>
                <span className="mt-1 block font-medium">{s.suspendedAt ? "Suspended by EKI" : s.publishedAt ? "Open" : "Not open yet"}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {shops.filter((s) => s.role === "owner").length < MAX_STORES_PER_PERSON && <Link href="/new" className="btn-quiet mt-8">Start another shop</Link>}
    </Shell>
  );
}
