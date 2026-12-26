import { requireAdmin } from "@/modules/accounts/session";
import { captionsFor } from "@/modules/storefront/captions";
import { isLayout, readStyle } from "@/modules/storefront/catalogue";
import { samplesFor } from "@/modules/storefront/samples";
import { Storefront } from "@/modules/storefront/storefront";

export const metadata = { title: "How it looks" };
/** A design with sample goods, for the vault's editor. The address says everything, so nothing has to be saved to be seen. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const query = await searchParams;
  const layout = String(query.layout ?? ""), trade = String(query.trade ?? "general");
  return (
    <Storefront category={trade} media="/media/" base="" view={{ kind: "home" }} shop={{
      id: "sample", name: "Sample shop", layout: isLayout(layout) ? layout : "market", style: readStyle(query), country: { currencyDecimals: 2, locale: "en-NG", dialCode: "+234" }, products: samplesFor(trade, "NGN", 2),
      profile: { headline: captionsFor(trade)[0]!, description: "A few words about the shop go here.", phone: "", email: "", address: "", city: "", region: "", color: "#0B7043", logoId: null, coverId: null, announcement: "", delivery: "", returns: "", instagram: "", hours: null },
    }} />
  );
}
