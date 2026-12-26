import { env } from "@/lib/env";

export interface Mail { to: string; subject: string; lines: string[]; link?: { text: string; url: string }; from?: string; replyTo?: string }
/** `final` means trying again would end the same way. */
export type Sent = { ok: true; id: string | null } | { ok: false; final: boolean; problem: string };
const escape = (text: string) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Hands one email to Resend. `once` is its own name there, so sending it twice delivers it once. */
export async function send(mail: Mail, once: string): Promise<Sent> {
  if (!env.resendKey) return { ok: false, final: false, problem: "Email is not switched on." };
  const name = (mail.from || "èki").replace(/[<>",\r\n]/g, "").trim() || "èki";
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.resendKey}`, "Content-Type": "application/json", "Idempotency-Key": once },
      body: JSON.stringify({
        from: `${name} <${env.mailFrom}>`, to: [mail.to], subject: mail.subject.replace(/[\r\n]+/g, " "), ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
        text: [...mail.lines, ...(mail.link ? [`${mail.link.text}: ${mail.link.url}`] : [])].join("\n\n"),
        html: `<div style="font:16px/1.5 sans-serif;color:#06331f;max-width:34rem">${mail.lines.map((l) => `<p>${escape(l).replace(/\n/g, "<br>")}</p>`).join("")}${mail.link ? `<p><a href="${escape(mail.link.url)}" style="color:#007a43">${escape(mail.link.text)}</a></p>` : ""}</div>`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const answer = (await response.json().catch(() => null)) as { id?: string; message?: string } | null;
    if (response.ok) return { ok: true, id: answer?.id ?? null };
    // Only a complaint about this email itself is final. A wrong key, an unchecked domain or a busy service can be put right.
    return { ok: false, final: response.status === 400 || response.status === 422, problem: `${response.status}: ${answer?.message ?? "no reason given"}`.slice(0, 300) };
  } catch (error) {
    return { ok: false, final: false, problem: `No answer: ${(error as Error).message}`.slice(0, 300) };
  }
}

/** Sends one email now and says whether it went, for a person who is waiting to hear. */
export async function sendMail(mail: Mail): Promise<boolean> {
  if (!env.resendKey || !mail.to) return false;
  const sent = await send(mail, crypto.randomUUID());
  if (!sent.ok) console.error("Email was not sent:", sent.problem);
  return sent.ok;
}
