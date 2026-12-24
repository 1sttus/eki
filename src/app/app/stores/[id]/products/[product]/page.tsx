import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { asStore } from "@/db/client";
import { deleteProduct } from "@/modules/stores/actions";
import { listProducts, readStore, requireStore } from "@/modules/stores/service";
import { Submit } from "@/components/submit";
import { Shell } from "../../../../shell";
import { ProductForm } from "../form";

export const metadata = { title: "Edit product" };
export default async function Page({ params }: { params: Promise<{ id: string; product: string }> }) {
  const { id, product } = await params;
  await requireStore(id, "products.edit");
  const { current, item } = await asStore(id, async (tx) => ({ current: await readStore(tx), item: (await listProducts(tx)).find((p) => p.id === product) }));
  if (!item) notFound();
  const { currencyDecimals: d } = current.country;
  const price = (item.priceMinor / 10 ** d).toFixed(d).replace(/\.0+$/, "");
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
      {item.imageId && <img src={`/stores/${id}/media/${item.imageId}`} alt="" className="mb-6 max-h-72 rounded-lg" />}
      <ProductForm storeId={id} currency={current.store.currency} initial={{ id: item.id, name: item.name, description: item.description, price, stock: item.stock?.toString() ?? "", photo: item.imageId }} />
      <details className="mt-10 border-t-2 border-line pt-5">
        <summary className="link cursor-pointer">Delete this product</summary>
        <p className="my-4">It leaves your shop straight away.</p>
        <form action={remove}><Submit className="btn-danger" busy="Deleting">Delete {item.name}</Submit></form>
      </details>
    </Shell>
  );
}
