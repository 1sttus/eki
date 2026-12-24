import Link from "next/link";
import { asStore } from "@/db/client";
import { Notice } from "@/components/ui";
import { shopColors } from "@/lib/color";
import { env } from "@/lib/env";
import { urlFor } from "@/lib/hosts";
import { can } from "@/modules/stores/permissions";
import { listProducts, missingForPublish, readStore, requireStore } from "@/modules/stores/service";
import { templates } from "@/modules/storefront/catalogue";
import { Shell } from "../../shell";
import { PublishForm } from "./setup/[step]/forms";

export const metadata = { title: "Your shop" };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; opened?: string }> }) {
  const { id } = await params;
  const { saved, opened } = await searchParams;
  const { role } = await requireStore(id, "store.view");
  const { current, products } = await asStore(id, async (tx) => ({ current: await readStore(tx), products: await listProducts(tx) }));
  const { store, profile, slug } = current;
  const edit = can(role, "store.edit");
  const missing = missingForPublish(current);
  const live = store.publishedAt && !store.suspendedAt;
  const address = slug && urlFor(env.baseDomain, slug, "");
  const rows: [string, string, string][] = [
    ["Products", products.length ? `${products.length} in your shop` : "None yet", `/stores/${id}/products`],
    ...(edit
      ? ([
          ["Design your shop", `${templates.find((t) => t.key === store.template)?.name ?? store.template}. Colour, cover photo and words`, `/stores/${id}/design`],
          ["Business details", [profile.phone, profile.email].filter(Boolean).join(", ") || "No contact details yet", `/stores/${id}/setup/2`],
          ["Address", slug ? address!.replace(/^https?:\/\//, "") : "Not chosen yet", `/stores/${id}/setup/3`],
          ["Logo", profile.logoId ? "Logo added" : "No logo yet", `/stores/${id}/setup/5`],
          ["Category", "What customers find you under", `/stores/${id}/setup/1`],
        ] as [string, string, string][])
      : []),
  ];
  return (
    <Shell>
      <Link className="link" href="/">All shops</Link>
      {(saved || (opened && live)) && <div className="mt-5"><Notice tone="good">{opened ? "Your shop is open. Share the address below." : "Saved"}</Notice></div>}
      {store.suspendedAt && <div className="mt-5"><Notice tone="bad">EKI has suspended this shop, so customers cannot see it. Reason: {store.suspendedReason}</Notice></div>}
      <section className="mt-5 overflow-hidden rounded-lg bg-sheet">
        <h1 className="break-words px-5 pb-5 pt-16 text-[clamp(2.25rem,9vw,4rem)] leading-none md:px-7 md:pt-24" style={{ background: profile.color, color: shopColors(profile.color).onColor }}>{store.name || "Unnamed shop"}</h1>
        <div className="p-5 md:p-7">
          {live ? <a className="link inline-block break-all text-lg" href={address!}>{address!.replace(/^https?:\/\//, "")}</a> : <p className="text-lg text-soft">{store.suspendedAt ? "Suspended" : "Not open to customers yet"}</p>}
          {!live && !store.suspendedAt && (
            <div className="mt-5 flex flex-wrap items-start gap-3">
              {missing.length ? <Link className="btn" href={`/stores/${id}/setup/${missing[0]!.step}`}>{missing[0]!.text}</Link> : can(role, "store.publish") && <PublishForm id={id} open label="Open my shop" />}
              <a className="btn-quiet" href={`/stores/${id}/preview`} target="_blank">Preview</a>
            </div>
          )}
        </div>
      </section>
      <ul className="mt-6 divide-y divide-line">
        {rows.map(([title, detail, href]) => (
          <li key={title}>
            <Link href={href} className="flex min-h-16 flex-col justify-center rounded-md px-3 py-3 hover:bg-sheet sm:flex-row sm:items-center sm:justify-between sm:gap-6">
              <span className="font-display text-lg font-medium">{title}</span><span className="min-w-0 break-words text-soft">{detail}</span>
            </Link>
          </li>
        ))}
      </ul>
      {live && can(role, "store.publish") && (
        <details className="mt-8">
          <summary className="link cursor-pointer">Close this shop</summary>
          <p className="my-4 max-w-prose">Customers will no longer see it. Everything you have added stays here, and you can open it again when you want.</p>
          <PublishForm id={id} open={false} label="Close my shop" className="btn-danger" />
        </details>
      )}
    </Shell>
  );
}
