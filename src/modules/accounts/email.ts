import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { env } from "@/lib/env";

export interface Message {
  to: string;
  subject: string;
  text: string;
  link: { label: string; url: string };
}

export const emailReady = () => Boolean(env.resendKey || env.mailDir);

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export async function sendEmail(message: Message) {
  const { to, subject, text, link } = message;
  if (env.resendKey) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env.emailFrom,
        to,
        subject,
        text: `${text}\n\n${link.label}: ${link.url}\n\nEKI`,
        html: `<div style="font:16px/1.5 sans-serif;color:#12163a;max-width:32rem"><p>${escape(text)}</p><p><a href="${escape(link.url)}" style="display:inline-block;background:#1d2fb8;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none">${escape(link.label)}</a></p><p>EKI</p></div>`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    // The reason is logged without the address or the link, which would let a reader sign in.
    if (!response.ok) throw new Error(`Email provider answered ${response.status}`);
    return;
  }
  if (!env.mailDir) throw new Error("Email is not set up");
  await mkdir(env.mailDir, { recursive: true });
  await writeFile(join(env.mailDir, `${Date.now()}-${to.replace(/[^a-z0-9@.+-]/gi, "_")}.json`), JSON.stringify(message, null, 2));
}
