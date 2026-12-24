import { Manage } from "../../manage";
import { requireStore } from "@/modules/stores/service";
import { MOST_ROWS } from "@/modules/stores/import";
import { ImportForm } from "./form";

export const metadata = { title: "Add from a spreadsheet" };
const sample = `data:text/csv;charset=utf-8,${encodeURIComponent('Name,Price,Old price,Section,Stock,Description,Tags\nExample dress,25000,30000,Dresses,5,Delete this row and add your own,"party, ankara"\n')}`;
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireStore(id, "products.edit");
  return (
    <Manage id={id} title="Add from a spreadsheet" active="Products" back={{ href: `/stores/${id}/products`, text: "Back to products" }}>
      <div className="max-w-2xl">
        <ol className="mb-7 list-decimal space-y-2 pl-5 text-lg">
          <li><a className="link" href={sample} download="products.csv">Download the example file</a> and open it in Excel or Google Sheets.</li>
          <li>Put one product on each row. Name and Price are needed. The rest can be empty.</li>
          <li>Save or download it as CSV, then choose it here.</li>
        </ol>
        <ImportForm storeId={id} />
        <p className="mt-5 text-soft">Up to {MOST_ROWS} products at a time. Products already in your shop with the same name are left as they are. Add photos, sizes and colours afterwards.</p>
      </div>
    </Manage>
  );
}
