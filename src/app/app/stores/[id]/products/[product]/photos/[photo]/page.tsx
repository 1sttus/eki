import Link from "next/link";
import { notFound } from "next/navigation";
import { asStore } from "@/db/client";
import { listPhotos } from "@/modules/stores/photos";
import { listProducts, requireStore } from "@/modules/stores/service";
import { Shell } from "../../../../../../shell";
import { Studio } from "./studio";

export const metadata = { title: "Photo studio" };
export default async function Page({ params }: { params: Promise<{ id: string; product: string; photo: string }> }) {
  const { id, product, photo } = await params;
  await requireStore(id, "products.edit");
  const { item, target } = await asStore(id, async (tx) => {
    const item = (await listProducts(tx)).find((p) => p.id === product);
    return { item, target: item && (await listPhotos(tx, item.id)).find((p) => p.id === photo) };
  });
  if (!item || !target) notFound();
  return (
    <Shell>
      <Link className="link" href={`/stores/${id}/products/${product}`}>Back to {item.name}</Link>
      <h1 className="mt-4 text-4xl">Photo studio</h1>
      <p className="mb-7 mt-3 max-w-prose text-lg text-soft">We lift {item.name} out of your photo, even out the light and set it in a studio. The product is never redrawn, so buyers get what they see.</p>
      <Studio storeId={id} productId={product} photoId={photo} name={item.name} original={target.originalId ?? target.assetId} ready={Boolean(target.cutoutId)} current={target.scene} />
    </Shell>
  );
}
