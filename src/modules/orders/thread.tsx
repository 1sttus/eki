import type { ReactNode } from "react";
import type { Message } from "./jobs";

const sized = (n: number) => (n < 1_000_000 ? `${Math.max(1, Math.round(n / 1000))} KB` : `${(n / 1_000_000).toFixed(1)} MB`);
/** Everything said and sent about one order, oldest first. Each side sees itself on the right. */
export function Thread({ messages, me, names, when, file, locked = false, bubble, own, muted, tools }: {
  messages: Message[]; me: "customer" | "shop"; names: { customer: string; shop: string }; when: (d: Date) => string; file: (id: string, small: boolean) => string;
  /** The shop's work opens fully once it is paid for. */ locked?: boolean; bubble: string; own: string; muted: string; tools?: (f: Message["files"][number], m: Message) => ReactNode;
}) {
  return (
    <ol className="space-y-5">
      {messages.map((m) => {
        const mine = m.sender === me, shut = locked && m.sender === "shop" && me === "customer";
        const pictures = m.files.filter((f) => f.mime.startsWith("image/")), papers = m.files.filter((f) => !f.mime.startsWith("image/"));
        return (
          <li key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
            <p className={`mb-1 text-[15px] ${muted}`}><span className="font-medium">{mine ? "You" : names[m.sender]}</span>{m.kind === "delivery" ? (mine ? " delivered the work" : " delivered your work") : m.kind === "revision" ? " asked for a change" : ""}, {when(m.at)}</p>
            <div className={`max-w-[min(100%,36rem)] p-4 ${mine ? own : bubble} ${pictures.length ? "w-full" : ""}`}>
              {m.body && <p className="whitespace-pre-line break-words">{m.body}</p>}
              {m.held && <p className={m.body ? "mt-2" : ""}>A link to the finished files. It opens once you have paid.</p>}
              {m.link && <p className={m.body ? "mt-2" : ""}><a href={m.link} target="_blank" rel="noreferrer nofollow" className="break-all font-medium underline underline-offset-4">{m.link}</a></p>}
              {pictures.length > 0 && <ul className={`grid gap-2 ${m.body || m.link ? "mt-3" : ""} ${pictures.length === 1 ? "" : pictures.length === 2 ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3"}`}>
                {pictures.map((f) => <li key={f.id} className="relative">
                  <a href={file(f.id, shut)} target={shut ? "_blank" : undefined} title={shut ? "Look at it" : `Download ${f.name}`} className="block"><img src={file(f.id, true)} alt={f.name} loading="lazy" className={`w-full ${pictures.length === 1 ? "max-h-96 object-contain" : "aspect-square object-cover"} bg-white`} /></a>
                  <p className={`mt-1 truncate text-[15px] ${mine ? "" : muted}`}>{shut ? f.name : <a href={file(f.id, false)} className="underline underline-offset-4">{f.name}</a>}</p>
                  {tools?.(f, m)}
                </li>)}
              </ul>}
              {papers.length > 0 && <ul className={m.body || m.link || pictures.length ? "mt-3 space-y-1" : "space-y-1"}>{papers.map((f) => <li key={f.id} className="break-all">{shut ? <span>{f.name}, {sized(f.size)}. Opens once you have paid.</span> : <><a href={file(f.id, false)} className="font-medium underline underline-offset-4">{f.name}</a>, {sized(f.size)}</>}</li>)}</ul>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
