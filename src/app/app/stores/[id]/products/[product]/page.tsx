import { notFound, redirect } from "next/navigation";
import { asStore } from "@/db/client";
import { deleteProduct } from "@/modules/stores/actions";
import { namedKinds } from "@/modules/marketplace/service";
import { isJob } from "@/modules/orders/ways";
import { listKinds } from "@/modules/stores/kinds";
import { listPhotos, MAX_PHOTOS } from "@/modules/stores/photos";
import { sectionsOf } from "@/modules/storefront/parts";
import { listProducts, readStore, requireStore } from "@/modules/stores/service";
import { Submit } from "@/components/submit";
import { Manage } from "../../manage";
import { ProductForm } from "../form";
import { Photos } from "./photos";

export const metadata = { title: "Edit product" };
export default async function Page({ params }: { params: Promise<{ id: string; product: string }> }) {
  const { id, product } = await params;
  await requireStore(id, "products.edit");
  const { current, products, aisles } = await asStore(id, async (tx) => { const current = await readStore(tx); return { current, products: await listProducts(tx), aisles: await listKinds(tx, current.store.category) }; });
  const item = products.find((p) => p.id === product);
  if (!item) notFound();
  const { currencyDecimals: d } = current.country;
  const photos = await asStore(id, (tx) => listPhotos(tx, item.id));
  const plain = (minor: number) => (minor / 10 ** d).toFixed(d).replace(/\.0+$/, "");
  const back = current.store.publishedAt || current.store.setupStep >= 7 ? `/stores/${id}/products` : `/stores/${id}/setup/6`;
  async function remove() {
    "use server";
    await deleteProduct(id, product);
    redirect(back);
  }
  return (
    <Manage id={id} title={item.name} active="Products" back={{ href: back, text: "Back to products" }}>
      <div className="max-w-3xl">
      <Photos storeId={id} productId={item.id} name={item.name} most={MAX_PHOTOS} photos={photos.map((p) => ({ id: p.id, assetId: p.assetId, scene: p.scene }))} />
      <h2 className="mb-5 text-2xl">Details</h2>
      <ProductForm storeId={id} currency={current.store.currency} sections={sectionsOf(products)} aisles={aisles} named={await namedKinds()} trade={current.store.category} initial={{ style: item.style ?? "", minutes: item.minutes?.toString() ?? "", questions: item.questions.join("\n"), packs: isJob(item.style) ? item.variants.map((v) => ({ name: v.choices[0]!, price: plain(v.priceMinor ?? item.priceMinor), days: v.days?.toString() ?? "", revisions: v.revisions?.toString() ?? "any", photos: v.photos?.toString() ?? "", minutes: (v.minutes ?? item.minutes)?.toString() ?? "", includes: v.includes.join("\n") })) : [], id: item.id, name: item.name, description: item.description, price: plain(item.priceMinor), was: item.wasPriceMinor ? plain(item.wasPriceMinor) : "", section: item.section, kind: item.ownKind ? "own" : item.kind ?? "", ownKind: item.ownKind, what: item.serviceAt ? "service" : "goods", serviceAt: item.serviceAt ?? "either", featured: item.featured ? "on" : "", stock: item.variants.length ? "" : item.stock?.toString() ?? "", hidden: item.hidden ? "on" : "", tags: item.tags.join(", "), options: isJob(item.style) ? [] : item.options, rows: isJob(item.style) ? [] : item.variants.map((v) => ({ choices: v.choices, price: v.priceMinor === null ? "" : plain(v.priceMinor), stock: v.stock?.toString() ?? "", minutes: v.minutes?.toString() ?? "" })) }} />
      <details className="mt-10 border-t-2 border-line pt-5">
        <summary className="link cursor-pointer">Delete this product</summary>
        <p className="my-4">It leaves your shop straight away.</p>
        <form action={remove}><Submit className="btn-danger" busy="Deleting">Delete {item.name}</Submit></form>
      </details>
      </div>
    </Manage>
  );
}
