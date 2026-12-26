import Link from "next/link";
import { Tile } from "@/components/ui";
import { formatMoney } from "@/lib/money";

interface Item { id: string; name: string; priceMinor: number; currency: string; stock: number | null; imageId: string | null; hidden: boolean; serviceAt?: string | null; variants: { choices: string[] }[] }

export function ProductList({ storeId, products, country, edit = true }: { edit?: boolean; storeId: string; products: Item[]; country: { currencyDecimals: number; locale: string } }) {
  if (!products.length) return null;
  return (
    <ul className="mb-8 divide-y-2 divide-line border-y-2 border-line">
      {products.map((p) => (
        <li key={p.id} className="flex items-center gap-4 py-3">
          {p.imageId ? <img src={`/stores/${storeId}/media/${p.imageId}`} alt="" className="h-14 w-14 object-cover" /> : <Tile name={p.name} className="h-14 w-14" />}
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{p.name}</p>
            <p className="text-soft">{formatMoney(p.priceMinor, p.currency, country.currencyDecimals, country.locale)}{p.serviceAt && ", service"}{p.stock !== null && (p.stock ? `, ${p.stock} in stock` : ", sold out")}{p.variants.length > 0 && `, ${p.variants.length} choices`}{p.hidden && <strong className="text-ink">, hidden</strong>}</p>
          </div>
          {edit && <Link className="link py-2" href={`/stores/${storeId}/products/${p.id}`} aria-label={`Edit ${p.name}`}>Edit</Link>}
        </li>
      ))}
    </ul>
  );
}
