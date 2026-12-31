import Link from "next/link";
import { Form, Input } from "@/components/form";
import { formatDate } from "@/components/ui";
import { requireAdmin } from "@/modules/accounts/session";
import { decideCourier } from "@/modules/delivery/actions";
import { findCouriers } from "@/modules/delivery/people";
import { vehicles } from "@/modules/delivery/words";

const says = { waiting: "Waiting for you", approved: "Approved", refused: "Refused" };
export default async function Page({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  await requireAdmin();
  const all = (await searchParams).show === "all";
  const rows = await findCouriers(!all);
  return (
    <>
      <h1 className="text-4xl">{all ? "Delivery people" : "Waiting to deliver"}</h1>
      <p className="mb-6 mt-3"><Link className="link" href={all ? "/riders" : "/riders?show=all"}>{all ? "Only those waiting" : "Everyone who delivers"}</Link></p>
      <p className="mb-8 max-w-prose text-soft">Call the number and check who they are before you approve them. Shops and customers rely on it.</p>
      {rows.length ? (
        <ul className="space-y-5">
          {rows.map(({ courier: c, email, done }) => (
            <li key={c.id} className="grid gap-6 bg-sheet p-5 md:grid-cols-[1fr_20rem] md:p-6">
              <div className="min-w-0 break-words">
                <h2 className="text-2xl">{c.name}</h2>
                <p className="font-medium">{says[c.status]}{c.status === "approved" && !c.available && ", taking a break"}</p>
                <p className="mt-3">{c.phone}, {email}</p>
                <p>{vehicles[c.vehicle]}{c.plate && `, ${c.plate}`}</p>
                <p>{c.region}. {c.areas}</p>
                {c.about && <p className="mt-2 text-soft">{c.about}</p>}
                {c.reason && <p className="mt-2 text-soft">Your reason: {c.reason}</p>}
                <p className="mt-3 text-[15px] text-soft">Asked {formatDate(c.askedAt)}. {done === 1 ? "1 delivery" : `${done} deliveries`} made. Accepted the policies {formatDate(c.agreedAt)}.</p>
              </div>
              <div className="space-y-5">
                {c.status !== "approved" && <Form action={decideCourier.bind(null, c.id, true)} button="Approve" />}
                {c.status !== "refused" && <Form action={decideCourier.bind(null, c.id, false)} button={c.status === "approved" ? "Stop them delivering" : "Refuse"} look="btn-quiet"><Input label="Reason" name="reason" maxLength={300} hint="They will see it." /></Form>}
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="text-lg">{all ? "Nobody has signed up to deliver yet." : "Nobody is waiting."}</p>}
    </>
  );
}
