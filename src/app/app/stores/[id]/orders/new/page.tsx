import { asStore } from "@/db/client";
import { can } from "@/modules/stores/permissions";
import { listProducts, readStore, requireStore } from "@/modules/stores/service";
import { Manage } from "../../manage";
import { SaleForm } from "./form";

export const metadata = { title: "New receipt" };
/** For goods sold in person. Writes the sale down, takes it out of stock and makes the receipt. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { role } = await requireStore(id, "orders.edit");
  const { current, products } = await asStore(id, async (tx) => ({ current: await readStore(tx), products: await listProducts(tx) }));
  const { country, store } = current;
  const goods = products.filter((p) => !p.hidden).flatMap((p) =>
    p.variants.length
      ? p.variants.map((v) => ({ product: p.id, variant: v.id as string | null, name: p.name, choices: v.choices.join(", "), priceMinor: v.priceMinor ?? p.priceMinor, stock: v.stock, image: p.imageId }))
      : [{ product: p.id, variant: null, name: p.name, choices: "", priceMinor: p.priceMinor, stock: p.stock, image: p.imageId }]);
  return (
    <Manage id={id} title="New receipt" active="Orders" back={{ href: `/stores/${id}/orders`, text: "Back to orders" }}>
      <p className="-mt-3 mb-7 max-w-prose text-lg">For something you sold in person. It counts in your sales, comes out of your stock and gives your customer a receipt.</p>
      {goods.length ? <SaleForm storeId={id} goods={goods} money={{ currency: store.currency, decimals: country.currencyDecimals, locale: country.locale }} />
        : <p>{can(role, "products.edit") ? <>Add your products first, then sell them here. <a className="link" href={`/stores/${id}/products`}>Go to products</a></> : "This shop has no products yet."}</p>}
    </Manage>
  );
}
