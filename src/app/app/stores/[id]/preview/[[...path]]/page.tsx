import { notFound } from "next/navigation";
import { asStore } from "@/db/client";
import { kinds } from "@/db/schema";
import { listProducts, readStore, requireStore } from "@/modules/stores/service";
import { listPhotos } from "@/modules/stores/photos";
import { findDesign } from "@/modules/storefront/designs";
import { samplesFor } from "@/modules/storefront/samples";
import { inSections, readView, type Query } from "@/modules/storefront/service";
import { Storefront } from "@/modules/storefront/storefront";
import { Live } from "./live";

export const metadata = { title: "Preview" };
/** The shop as customers would see it. In the editor, unsaved changes arrive in the address and are shown but not kept. */
export default async function Page({ params, searchParams }: { params: Promise<{ id: string; path?: string[] }>; searchParams: Promise<Query> }) {
  const { id, path = [] } = await params;
  const query = await searchParams;
  await requireStore(id, "store.view");
  const { current, own } = await asStore(id, async (tx) => ({ current: await readStore(tx), own: inSections(await listProducts(tx), await tx.select().from(kinds)) }));
  const { store, profile, country } = current;
  const shownGoods = own.filter((p) => !p.hidden);
  const products = own.length ? shownGoods : samplesFor(store.category, store.currency, country.currencyDecimals);
  const view = await readView(path, query, products, async (product) => (own.length ? (await asStore(id, (tx) => listPhotos(tx, product))).map((p) => p.assetId) : []));
  if (!view) notFound();

  const draft = (name: string, max: number) => (query.draft === "1" && typeof query[name] === "string" ? query[name].slice(0, max) : undefined);
  const color = draft("color", 7);
  const cover = draft("coverId", 36);
  const words = Object.fromEntries((["headline", "description", "announcement", "delivery", "returns"] as const).flatMap((k) => { const v = draft(k, 500); return v === undefined ? [] : [[k, v]]; }));
  const shown = {
    ...profile, ...words,
    ...(color && /^#[0-9a-f]{6}$/i.test(color) ? { color: color.toUpperCase() } : {}),
    ...(cover === undefined ? {} : { coverId: /^[0-9a-f-]{36}$/.test(cover) ? cover : null }),
  };
  const wanted = draft("template", 30);
  const design = (await asStore(id, async (tx) => (wanted && (await findDesign(tx, wanted))) || findDesign(tx, store.template)))!;
  return (
    <>
      <Live />
      {(!own.length || query.draft !== "1") && <p className="bg-sun px-5 py-2 text-center text-[15px] font-medium text-ink">{own.length ? "Preview. Only your team can see this page." : "These are sample goods, and only your team can see them. Yours take their place as you add them."}</p>}
      <Storefront category={store.category} shop={{ id: `preview-${id}`, name: store.name || "Your shop", layout: design.layout, style: design.style, profile: shown, country, products }} media={`/stores/${id}/media/`} base={`/stores/${id}/preview`} view={view} />
    </>
  );
}
