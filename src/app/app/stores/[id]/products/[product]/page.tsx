import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { asStore } from "@/db/client";
import { deleteProduct } from "@/modules/stores/actions";
import { listPhotos, MAX_PHOTOS } from "@/modules/stores/photos";
import { sectionsOf } from "@/modules/storefront/parts";
import { listProducts, readStore, requireStore } from "@/modules/stores/service";
import { Submit } from "@/components/submit";
import { Shell } from "../../../../shell";
import { ProductForm } from "../form";
import { Photos } from "./photos";

export const metadata = { title: "Edit product" };
export default async function Page({ params }: { params: Promise<{ id: string; product: string }> }) {
  const { id, product } = await params;
  await requireStore(id, "products.edit");
  const { current, products } = await asStore(id, async (tx) => ({ current: await readStore(tx), products: await listProducts(tx) }));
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
    <Shell>
      <Link className="link" href={back}>Back to products</Link>
      <h1 className="mb-6 mt-4 text-4xl">{item.name}</h1>
      <Photos storeId={id} productId={item.id} name={item.name} most={MAX_PHOTOS} photos={photos.map((p) => ({ id: p.id, assetId: p.assetId, scene: p.scene }))} />
      <h2 className="mb-5 text-2xl">Details</h2>
      <ProductForm storeId={id} currency={current.store.currency} sections={sectionsOf(products)} initial={{ id: item.id, name: item.name, description: item.description, price: plain(item.priceMinor), was: item.wasPriceMinor ? plain(item.wasPriceMinor) : "", section: item.section, featured: item.featured ? "on" : "", stock: item.stock?.toString() ?? "" }} />
      <details className="mt-10 border-t-2 border-line pt-5">
        <summary className="link cursor-pointer">Delete this product</summary>
        <p className="my-4">It leaves your shop straight away.</p>
        <form action={remove}><Submit className="btn-danger" busy="Deleting">Delete {item.name}</Submit></form>
      </details>
    </Shell>
  );
}
