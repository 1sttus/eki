import { sweep } from "@/modules/payments/service";

export const maxDuration = 60;
/** Called every ten minutes. Anyone may ask: it takes nothing in, gives nothing away and runs at most once in four minutes. */
export async function GET() {
  await sweep();
  return new Response("ok", { headers: { "Cache-Control": "no-store" } });
}
