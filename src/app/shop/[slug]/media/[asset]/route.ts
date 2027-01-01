import { imageResponse, readShopImage, smaller } from "@/modules/media/images";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string; asset: string }> }) {
  const { slug, asset } = await params;
  const image = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(asset) ? await readShopImage(slug, asset) : null;
  // One smaller size and no other, so nobody can make the server draw endless sizes.
  const width = { "480": 480, "960": 960 }[new URL(request.url).searchParams.get("w") ?? ""];
  return imageResponse(width ? await smaller(image, width) : image, "public, max-age=3600, s-maxage=3600");
}
