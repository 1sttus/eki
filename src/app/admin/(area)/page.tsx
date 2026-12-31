import Link from "next/link";
import { requireAdmin } from "@/modules/accounts/session";
import { activity, overview } from "@/modules/administration/service";
import { countWaiting } from "@/modules/delivery/people";
import { ActivityTable } from "./parts";

export default async function Page() {
  await requireAdmin();
  const [totals, rows, riders] = await Promise.all([overview(), activity(), countWaiting()]);
  return (
    <>
      <h1 className="text-4xl">Today on èki</h1>
      <p className="mt-3 max-w-prose text-xl">{totals.people} {totals.people === 1 ? "person has" : "people have"} an account. {totals.shops} {totals.shops === 1 ? "shop has" : "shops have"} been started, {totals.open} {totals.open === 1 ? "is" : "are"} open and {totals.suspended} {totals.suspended === 1 ? "is" : "are"} suspended.</p>
      {totals.waiting > 0 && <p className="mt-5"><Link className="btn" href="/shops?show=waiting">{totals.waiting === 1 ? "1 shop is" : `${totals.waiting} shops are`} waiting to join the market</Link></p>}
      {riders > 0 && <p className="mt-5"><Link className="btn" href="/riders">{riders === 1 ? "1 delivery person is" : `${riders} delivery people are`} waiting for approval</Link></p>}
      <h2 className="mb-4 mt-10 text-2xl">Latest activity</h2>
      <ActivityTable rows={rows.slice(0, 15)} />
    </>
  );
}
