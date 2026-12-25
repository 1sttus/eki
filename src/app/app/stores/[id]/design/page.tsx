import { asStore } from "@/db/client";
import { shopUrl } from "@/lib/shop-url";
import { readStore, requireStore } from "@/modules/stores/service";
import { Editor } from "./editor";

export const metadata = { title: "Design your shop" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireStore(id, "store.edit");
  const { store, profile, slug } = await asStore(id, readStore);
  const { color, headline, description, announcement, delivery, returns, instagram, coverId } = profile;
  const live = store.publishedAt && !store.suspendedAt && slug ? shopUrl(slug) : null;
  return <Editor storeId={id} category={store.category} live={live} saved={{ template: store.template, color, headline, description, announcement, delivery, returns, instagram, coverId: coverId ?? "" }} />;
}
