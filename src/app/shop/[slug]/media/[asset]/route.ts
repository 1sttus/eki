import { imageResponse, readShopImage, smaller } from "@/modules/media/images";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string; asset: string }> }) {
  const { slug, asset } = await params;
  const image = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(asset) ? await readShopImage(slug, asset) : null;
  // One smaller size and no other, so nobody can make the server draw endless sizes.
  const small = new URL(request.url).searchParams.get("w") === "480";
  return imageResponse(small ? await smaller(image, 480) : image, "public, max-age=3600, s-maxage=3600");
}
