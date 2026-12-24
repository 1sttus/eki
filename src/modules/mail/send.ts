import { env } from "@/lib/env";

export interface Mail { to: string; subject: string; lines: string[]; link?: { text: string; url: string }; from?: string; replyTo?: string }
const escape = (text: string) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Sends one email through Resend. Does nothing until a key is set, and a failure never stops an order. */
export async function sendMail(mail: Mail): Promise<boolean> {
  if (!env.resendKey || !mail.to) return false;
  const name = (mail.from ?? "EKI").replace(/[<>",\r\n]/g, "").trim() || "EKI";
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: `${name} <${env.mailFrom}>`, to: [mail.to], subject: mail.subject.replace(/[\r\n]+/g, " "), ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
        text: [...mail.lines, ...(mail.link ? [`${mail.link.text}: ${mail.link.url}`] : [])].join("\n\n"),
        html: `<div style="font:16px/1.5 sans-serif;color:#0e1240;max-width:34rem">${mail.lines.map((l) => `<p>${escape(l).replace(/\n/g, "<br>")}</p>`).join("")}${mail.link ? `<p><a href="${escape(mail.link.url)}" style="color:#2336ff">${escape(mail.link.text)}</a></p>` : ""}</div>`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) console.error("Email was not sent:", response.status);
    return response.ok;
  } catch (error) {
    console.error("Email was not sent:", (error as Error).message);
    return false;
  }
}
