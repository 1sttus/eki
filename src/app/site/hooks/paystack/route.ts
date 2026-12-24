import { after } from "next/server";
import { isGenuine } from "@/modules/payments/paystack";
import { handleMessage, saveMessage } from "@/modules/payments/service";

const MOST_BYTES = 256 * 1024;

/** Paystack's messages. Checked, saved and answered at once; the work follows, and never trusts what the message says. */
export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > MOST_BYTES) return new Response("Too large", { status: 413 });
  const body = Buffer.from(await request.arrayBuffer());
  if (body.length > MOST_BYTES) return new Response("Too large", { status: 413 });
  if (!isGenuine(body, request.headers)) return new Response("Not signed", { status: 401 });
  let message: { event?: unknown; data?: { reference?: unknown; transaction_reference?: unknown } };
  try {
    message = JSON.parse(body.toString("utf8"));
  } catch {
    return new Response("Not readable", { status: 400 });
  }
  const event = String(message.event ?? "");
  const reference = String((event.startsWith("refund.") ? message.data?.transaction_reference : message.data?.reference) ?? "");
  const id = await saveMessage(body, event, reference);
  // If this fails, the regular check finds the payment.
  if (id) after(() => handleMessage(id, event, reference).catch((error) => console.error("Could not handle a Paystack message:", error)));
  return new Response("ok");
}
