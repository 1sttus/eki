import { z } from "zod";
import { askAssistant, mayAsk, plainAnswer } from "@/modules/marketplace/assistant";
import { visitorCode } from "@/modules/orders/checkout";

export const maxDuration = 60;
const body = z.object({ question: z.string().trim().min(2).max(300), before: z.array(z.object({ who: z.enum(["me", "eki"]), text: z.string().max(900) })).max(6) });
const say = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

/** One question to the shopping assistant. Open to everyone, so it is counted, and only èki's own pages may send it. */
export async function POST(request: Request) {
  const { headers } = request;
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  const origin = headers.get("origin");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) return say({ error: "Not allowed" }, 403);
  const text = await request.text();
  if (text.length > 12_000) return say({ error: "That is too long." }, 413);
  let json: unknown = null;
  try { json = JSON.parse(text); } catch { /* Refused below. */ }
  const asked = body.safeParse(json);
  if (!asked.success) return say({ error: "Ask in 300 characters or fewer." }, 400);
  const { question, before } = asked.data;
  const address = headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const answer = (await mayAsk(visitorCode(address))) ? await askAssistant(question, before) : null;
  return say(answer ?? (await plainAnswer(question)));
}
