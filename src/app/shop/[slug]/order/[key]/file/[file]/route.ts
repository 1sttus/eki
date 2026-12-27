import { shopOfOrder } from "@/modules/orders/checkout";
import { fileFor } from "@/modules/orders/jobs";
import { imageResponse } from "@/modules/media/images";

/** A file on the customer's own order. The key in the address is what lets them in, and only to that order. */
export async function GET(request: Request, { params }: { params: Promise<{ key: string; file: string }> }) {
  const { key, file } = await params;
  const storeId = /^[\w-]{32}$/.test(key) ? await shopOfOrder(key) : null;
  return storeId ? fileFor({ by: "customer", storeId, key }, file, new URL(request.url).searchParams.has("small")) : imageResponse(null, "");
}
