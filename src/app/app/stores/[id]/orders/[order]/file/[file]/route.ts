import { getPerson } from "@/modules/accounts/session";
import { imageResponse } from "@/modules/media/images";
import { fileFor } from "@/modules/orders/jobs";
import { can } from "@/modules/stores/permissions";
import { memberRole } from "@/modules/stores/service";

const uuid = /^[0-9a-f-]{36}$/;
/** A file on one of the shop's own orders, for people in the shop who may see customers' details. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string; order: string; file: string }> }) {
  const { id, order, file } = await params;
  const person = await getPerson();
  const role = person && uuid.test(id) && uuid.test(order) ? await memberRole(person.id, id) : null;
  if (!person || !role || !can(role, "orders.contacts")) return imageResponse(null, "");
  return fileFor({ by: "shop", storeId: id, orderId: order, personId: person.id }, file, new URL(request.url).searchParams.has("small"));
}
