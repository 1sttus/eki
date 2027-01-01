import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { asStore } from "@/db/client";
import { addressParts, marketUrl, shopLabel } from "@/lib/shop-url";
import { readKnown, listProducts, missingForPublish, readStore, requireStore } from "@/modules/stores/service";
import { finishProducts } from "@/modules/stores/actions";
import { namedKinds } from "@/modules/marketplace/service";
import { listKinds, OTHER, SERVICES } from "@/modules/stores/kinds";
import type { Known } from "@/modules/stores/trades";
import { inOrder } from "@/modules/storefront/catalogue";
import { listDesigns } from "@/modules/storefront/designs";
import { captionsFor } from "@/modules/storefront/captions";
import { sectionsOf } from "@/modules/storefront/parts";
import { Submit } from "@/components/submit";
import { ProductForm } from "../../products/form";
import { ProductList } from "../../products/list";
import { AddressForm, BusinessForm, CategoryForm, LookForm, PublishForm, TemplateForm, type Said } from "./forms";
import { SetupFrame } from "./frame";

const saidBefore = (known: Known, s: { category: string; mainKind: string | null; ownTrade: string; mainStyle: string | null }): Said => ({
  sells: s.category === SERVICES ? "service" : "goods", style: s.mainStyle ?? "",
  trade: s.ownTrade || known.kinds.find((k) => k.key === s.mainKind)?.name || (s.category === SERVICES || s.category === OTHER ? "" : known.categories.find((c) => c.key === s.category)?.name ?? ""),
});
export const metadata = { title: "Set up your shop" };
export default async function Page({ params }: { params: Promise<{ id: string; step: string }> }) {
  const { id, step: raw } = await params;
  await requireStore(id, "store.edit");
  const step = /^[1-7]$/.test(raw) ? Number(raw) : notFound();
  const { current, known, products, aisles, designs } = await asStore(id, async (tx) => {
    const current = await readStore(tx);
    return {
      current,
      known: step === 1 ? await readKnown(tx) : null,
      designs: step === 4 ? await listDesigns(tx, current.store.template) : [],
      products: step === 6 ? await listProducts(tx) : [],
      aisles: step === 6 ? await listKinds(tx, current.store.category) : [],
    };
  });
  const { store, profile, slug, country } = current;
  const done = Boolean(store.publishedAt);
  if (done && step >= 6) redirect(`/stores/${id}`);
  if (step > store.setupStep) redirect(`/stores/${id}/setup/${store.setupStep}`);
  const cta = done ? "Save changes" : "Continue";
  const frame = { step, storeId: id, done, color: profile.color };

  switch (step) {
    case 1:
      return <SetupFrame {...frame} title="What is your shop for?" lead="Customers will find you under this on the èki market."><CategoryForm id={id} known={known!} saved={saidBefore(known!, store)} cta={cta} /></SetupFrame>;
    case 2:
      return (
        <SetupFrame {...frame} title="Tell customers who you are" lead="Your name and one way to reach you are enough to start.">
          <BusinessForm id={id} cta={cta} regionLabel={country.regionLabel} dialCode={country.dialCode} initial={{ name: store.name, description: profile.description, phone: profile.phone, email: profile.email, address: profile.address, city: profile.city, region: profile.region }} />
        </SetupFrame>
      );
    case 3:
      return <SetupFrame {...frame} title="Claim your address" lead="Put it on your WhatsApp, your receipts and your shop sign."><AddressForm id={id} around={addressParts()} shopName={store.name} current={slug} open={done} cta={cta} /></SetupFrame>;
    case 4:
      return <SetupFrame {...frame} title="Choose a design" lead="Switch any time. Your products and details stay as they are. The pictures show sample goods."><TemplateForm id={id} category={store.category} designs={inOrder(designs, store.category)} chosen={store.template} cta={cta} /></SetupFrame>;
    case 5:
      return <SetupFrame {...frame} title="Make it yours" lead="Upload your logo and we will suggest a colour from it. Add a picture of your store if you have one."><LookForm id={id} captions={captionsFor(store.category)} initial={profile} logoId={profile.logoId} coverId={profile.coverId} shopName={store.name} cta={cta} /></SetupFrame>;
    case 6:
      return (
        <SetupFrame {...frame} title={store.category === SERVICES ? "Add your first service" : "Add your first products"} lead={store.category === SERVICES ? "Say what you do and what it costs. Add one now, or skip this and do it later." : "Goods or services. Add one now, or skip this and do it later."}>
          <ProductList storeId={id} products={products} country={country} />
          <ProductForm storeId={id} currency={store.currency} sections={sectionsOf(products)} aisles={aisles} named={await namedKinds()} trade={store.category} main={store.mainKind} mainStyle={store.mainStyle} />
          <form action={finishProducts.bind(null, id)} className="mt-8 border-t-2 border-line pt-6">
            <Submit className={products.length ? "btn" : "btn-quiet"} busy="One moment">{products.length ? "Continue" : "Skip for now"}</Submit>
          </form>
        </SetupFrame>
      );
    default: {
      const missing = missingForPublish(current);
      return (
        <SetupFrame {...frame} title={missing.length ? "Almost ready" : "Ready to open"} lead={missing.length ? "Finish these first." : `${store.name} will be live at ${shopLabel(slug!)}. You can close it again at any time.`}>
          {missing.length ? (
            <ul className="space-y-3">{missing.map((m) => <li key={m.text}><Link className="link" href={`/stores/${id}/setup/${m.step}`}>{m.text}</Link></li>)}</ul>
          ) : (
            <><div className="mb-7 border-l-4 border-market bg-mint p-5"><p className="font-semibold">Goods must be paid for before you hand them to a customer, in person or online.</p><p className="mt-1.5">See the money in your own account first. By opening your shop you accept the <a className="link" href={marketUrl("/policies#sellers")} target="_blank">èki policies</a>.</p></div><div className="flex flex-wrap items-start gap-3"><PublishForm id={id} open label="Open my shop" /><a className="btn-quiet" href={`/stores/${id}/preview`} target="_blank">Preview it first</a></div></>
          )}
        </SetupFrame>
      );
    }
  }
}
