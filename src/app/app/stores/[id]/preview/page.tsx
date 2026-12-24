import { asStore } from "@/db/client";
import { listProducts, readStore, requireStore } from "@/modules/stores/service";
import { Storefront } from "@/modules/storefront/storefront";

export const metadata = { title: "Preview" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireStore(id, "store.view");
  const { current, products } = await asStore(id, async (tx) => ({ current: await readStore(tx), products: await listProducts(tx) }));
  const { store, profile, country } = current;
  return (
    <>
      <p className="bg-ink px-5 py-2.5 text-center text-white">Preview. Only your team can see this page.</p>
      <Storefront shop={{ name: store.name || "Your shop", template: store.template, profile, country, products }} media={`/stores/${id}/media/`} />
    </>
  );
}
