import { imageResponse, readPublicImage } from "@/modules/media/images";
import { getOpenShop } from "@/modules/storefront/service";

export async function GET(_: Request, { params }: { params: Promise<{ slug: string; asset: string }> }) {
  const { slug, asset } = await params;
  const shop = /^[0-9a-f-]{36}$/.test(asset) ? await getOpenShop(slug) : null;
  return imageResponse(shop && (await readPublicImage(shop.id, asset)), "public, max-age=3600");
}
