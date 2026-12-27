import Link from "next/link";
import { asStore } from "@/db/client";
import { namedKinds } from "@/modules/marketplace/service";
import { listKinds } from "@/modules/stores/kinds";
import { can } from "@/modules/stores/permissions";
import { listProducts, readStore, requireStore } from "@/modules/stores/service";
import { sectionsOf } from "@/modules/storefront/parts";
import { Manage, one } from "../manage";
import { ProductForm } from "./form";
import { ProductList } from "./list";

export const metadata = { title: "Products" };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const q = one((await searchParams).q);
  const { role } = await requireStore(id, "store.view");
  const { current, products, aisles } = await asStore(id, async (tx) => { const current = await readStore(tx); return { current, products: await listProducts(tx), aisles: await listKinds(tx, current.store.category) }; });
  const edit = can(role, "products.edit");
  const shown = q ? products.filter((p) => [p.name, p.section, ...p.tags].join(" ").toLowerCase().includes(q.toLowerCase())) : products;
  return (
    <Manage id={id} title="Products" active="Products" aside={edit && <span className="flex flex-wrap gap-x-5"><Link className="link py-2" href={`/stores/${id}/products/import`}>Add from a spreadsheet</Link>{products.length > 0 && <a className="link py-2" href={`/stores/${id}/export/products`}>Download as a spreadsheet</a>}</span>}>
      <div className="max-w-3xl">
        {products.length > 8 && <form className="mb-5 flex max-w-xl gap-2.5" role="search"><input type="search" name="q" defaultValue={q} maxLength={80} aria-label="Find a product" placeholder="Find a product" className="input min-w-0 flex-1" /><button className="btn-quiet">Find</button></form>}
        {q && !shown.length && <p className="mb-8 text-lg text-soft">No product matches that.</p>}
        <ProductList storeId={id} products={shown} country={current.country} edit={edit} />
        {!products.length && !edit && <p className="text-lg text-soft">No products yet.</p>}
        {edit && <><h2 className="mb-5 text-2xl">{products.length ? "Add another" : "Add your first product"}</h2><ProductForm storeId={id} currency={current.store.currency} sections={sectionsOf(products)} aisles={aisles} named={await namedKinds()} trade={current.store.category} main={current.store.mainKind} mainStyle={current.store.mainStyle} /></>}
      </div>
    </Manage>
  );
}
