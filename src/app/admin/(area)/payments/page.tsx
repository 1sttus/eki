import Link from "next/link";
import type { ReactNode } from "react";
import { Form } from "@/components/form";
import { formatDate } from "@/components/ui";
import { env } from "@/lib/env";
import { requireAdmin } from "@/modules/accounts/session";
import { sendAgain, testMail, testPayments } from "@/modules/administration/payment-actions";
import { paymentsOverview } from "@/modules/administration/payments";
import { gateway, gatewayFor } from "@/modules/payments/gateways";
import { Table } from "../parts";

export const metadata = { title: "Payments and emails" };
const states = {
  off: "Off. No key has been added, so shops cannot offer online payment.",
  test: "On with a test key. Payments are pretend, and no money moves.",
  unconfirmed: "Off. A live key is there, but it waits until you confirm whose balance pays for refunds.",
  live: "On with a live key. Real money moves.",
};
const Part = ({ title, children }: { title: string; children: ReactNode }) => <section className="border-t-2 border-line pt-6"><h2 className="mb-3 text-2xl">{title}</h2>{children}</section>;

export default async function Page() {
  await requireAdmin();
  const now = await paymentsOverview();
  const amount = (minor: number, currency: string) => new Intl.NumberFormat("en", { style: "currency", currency, currencyDisplay: "narrowSymbol" }).format(minor / 10 ** new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits!);
  const last = (at: Date | null) => (at ? formatDate(at) : "Never");
  const label = (provider: string) => gatewayFor(provider)?.label ?? provider;
  return (
    <>
      <h1 className="mb-8 text-4xl">Payments and emails</h1>
      <div className="space-y-10">
        <div className="grid gap-10 md:grid-cols-2">
          <Part title={gateway.label}>
            <p>{states[env.paystackState]}</p>
            <dl className="my-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1"><dt className="text-soft">Last message received</dt><dd>{last(now.messageAt)}</dd><dt className="text-soft">Last regular check</dt><dd>{last(now.checkedAt)}</dd></dl>
            {env.paystackKey && <Form action={testPayments} button="Test the connection" busy="Asking" look="btn-quiet" />}
          </Part>
          <Part title="Emails">
            <p>{env.resendKey ? `On. Emails come from ${env.mailFrom}.` : "Off. No key has been added, so no order emails go out."}</p>
            <dl className="my-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1"><dt className="text-soft">Sent in the last 30 days</dt><dd>{now.sent}</dd><dt className="text-soft">Last one sent</dt><dd>{last(now.sentAt)}</dd></dl>
            {env.resendKey && <Form action={testMail} button="Send me a test email" busy="Sending" look="btn-quiet" />}
          </Part>
        </div>
        <Part title="Payments to look into">
          {now.payments.length ? <Table head={["When (Lagos time)", "Shop", "Order", "Amount expected", "What is wrong"]}>
            {now.payments.map((p) => <tr key={p.id}><td className="whitespace-nowrap">{formatDate(p.at)}</td><td><Link className="link" href={`/shops/${p.storeId}`}>{p.store}</Link></td><td>{p.order}</td><td>{amount(p.amountMinor, p.currency)}</td><td>{p.problem}<span className="block break-all text-soft">{label(p.provider)}, {p.reference}</span></td></tr>)}
          </Table> : <p className="text-soft">None. Every payment matches its order.</p>}
        </Part>
        <Part title="Refunds that did not go through">
          {now.refunds.length ? <Table head={["When (Lagos time)", "Shop", "Order", "Amount", "What is wrong"]}>
            {now.refunds.map((r) => <tr key={r.id}><td className="whitespace-nowrap">{formatDate(r.at)}</td><td><Link className="link" href={`/shops/${r.storeId}`}>{r.store}</Link></td><td>{r.order}</td><td>{amount(r.amountMinor, r.currency)}</td><td>{r.status === "failed" ? "The refund failed" : "Needs the customer's bank details"}<span className="block break-all text-soft">{label(r.provider)}, {r.reference}</span></td></tr>)}
          </Table> : <p className="text-soft">None.</p>}
        </Part>
        <Part title="Emails that have not gone out">
          {now.mails.length ? <Table head={["When (Lagos time)", "To", "Subject", "What happened", ""]}>
            {now.mails.map((m) => <tr key={m.id}><td className="whitespace-nowrap">{formatDate(m.at)}</td><td className="break-all">{m.to}<span className="block text-soft">{m.store}</span></td><td>{m.subject}</td><td>{m.status === "failed" ? "Gave up" : "Will try again"} after {m.tries} {m.tries === 1 ? "try" : "tries"}<span className="block text-soft">{m.problem}</span></td><td>{env.resendKey && <Form action={sendAgain.bind(null, m.id)} button="Try now" busy="Sending" look="btn-quiet" className="space-y-2" />}</td></tr>)}
          </Table> : <p className="text-soft">None. Everything has been sent.</p>}
        </Part>
      </div>
    </>
  );
}
