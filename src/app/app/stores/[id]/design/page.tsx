import { asStore } from "@/db/client";
import { shopUrl } from "@/lib/shop-url";
import { inOrder } from "@/modules/storefront/catalogue";
import { listDesigns } from "@/modules/storefront/designs";
import { listCategories, readStore, requireStore } from "@/modules/stores/service";
import { Editor } from "./editor";

export const metadata = { title: "Design your shop" };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ vault?: string }> }) {
  const { id } = await params;
  await requireStore(id, "store.edit");
  const { store, profile, slug, designs, trades } = await asStore(id, async (tx) => {
    const current = await readStore(tx);
    return { ...current, designs: await listDesigns(tx, current.store.template), trades: (await listCategories(tx)).map(({ key, name }) => ({ key, name })) };
  });
  const { color, headline, description, announcement, delivery, returns, instagram, coverId } = profile;
  const live = store.publishedAt && !store.suspendedAt && slug ? shopUrl(slug) : null;
  return <Editor storeId={id} category={store.category} designs={inOrder(designs, store.category)} trades={trades} vault={(await searchParams).vault === "1"} live={live} saved={{ template: store.template, color, headline, description, announcement, delivery, returns, instagram, coverId: coverId ?? "" }} />;
}
