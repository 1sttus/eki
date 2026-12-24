import Link from "next/link";
import { Weave } from "@/components/ui";
import { formatMoney } from "@/lib/money";

interface Item { id: string; name: string; priceMinor: number; currency: string; stock: number | null; imageId: string | null }

export function ProductList({ storeId, products, country }: { storeId: string; products: Item[]; country: { currencyDecimals: number; locale: string } }) {
  if (!products.length) return null;
  return (
    <ul className="mb-8 divide-y-2 divide-line border-y-2 border-line">
      {products.map((p) => (
        <li key={p.id} className="flex items-center gap-4 py-3">
          {p.imageId ? <img src={`/stores/${storeId}/media/${p.imageId}`} alt="" className="h-14 w-14 rounded-md object-cover" /> : <Weave scale={0.5} className="h-14 w-14 rounded-md" />}
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{p.name}</p>
            <p className="text-soft">{formatMoney(p.priceMinor, p.currency, country.currencyDecimals, country.locale)}{p.stock !== null && `, ${p.stock} in stock`}</p>
          </div>
          <Link className="link py-2" href={`/stores/${storeId}/products/${p.id}`} aria-label={`Edit ${p.name}`}>Edit</Link>
        </li>
      ))}
    </ul>
  );
}
