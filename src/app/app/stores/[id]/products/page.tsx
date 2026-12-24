import Link from "next/link";
import { asStore } from "@/db/client";
import { can } from "@/modules/stores/permissions";
import { listProducts, readStore, requireStore } from "@/modules/stores/service";
import { sectionsOf } from "@/modules/storefront/parts";
import { Shell } from "../../../shell";
import { ProductForm } from "./form";
import { ProductList } from "./list";

export const metadata = { title: "Products" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { role } = await requireStore(id, "store.view");
  const { current, products } = await asStore(id, async (tx) => ({ current: await readStore(tx), products: await listProducts(tx) }));
  return (
    <Shell>
      <Link className="link" href={`/stores/${id}`}>Back to {current.store.name || "shop"}</Link>
      <h1 className="mb-6 mt-4 text-4xl">Products</h1>
      <ProductList storeId={id} products={products} country={current.country} />
      {can(role, "products.edit") && <><h2 className="mb-5 text-2xl">{products.length ? "Add another" : "Add your first product"}</h2><ProductForm storeId={id} currency={current.store.currency} sections={sectionsOf(products)} /></>}
    </Shell>
  );
}
