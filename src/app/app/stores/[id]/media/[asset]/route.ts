import { asStore } from "@/db/client";
import { getPerson } from "@/modules/accounts/session";
import { imageResponse, readImage } from "@/modules/media/images";
import { memberRole } from "@/modules/stores/service";

const uuid = /^[0-9a-f-]{36}$/;
export async function GET(_: Request, { params }: { params: Promise<{ id: string; asset: string }> }) {
  const { id, asset } = await params;
  const person = await getPerson();
  if (!person || !uuid.test(id) || !uuid.test(asset) || !(await memberRole(person.id, id))) return imageResponse(null, "");
  return imageResponse(await asStore(id, (tx) => readImage(tx, asset)), "private, max-age=3600");
}
