"use client";
import { useState, type ReactNode } from "react";

/** Departments down the side, and what is in the chosen one beside them. Each is a real link, so it works before the page has loaded. */
export function Rail({ names, first, children }: { names: { key: string; name: string }[]; first: string; children: ReactNode[] }) {
  const [at, setAt] = useState(first);
  return (
    <div className="grid flex-1 grid-cols-[6.75rem_minmax(0,1fr)] md:grid-cols-[16rem_minmax(0,1fr)] md:gap-6">
      <nav aria-label="Departments" className="bg-sheet md:bg-transparent">
        <ul className="sticky top-16 md:top-36">
          {names.map((n) => (
            <li key={n.key}><a href={`/categories?in=${n.key}`} aria-current={n.key === at ? "true" : undefined} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); setAt(n.key); history.replaceState(null, "", e.currentTarget.href); scrollTo({ top: 0 }); }}
              className="flex min-h-16 items-center break-words border-l-4 border-transparent px-2.5 py-2 text-[15px] leading-tight aria-[current]:border-market-deep aria-[current]:bg-white aria-[current]:font-semibold aria-[current]:text-market-deep md:min-h-12 md:px-4 md:text-base">{n.name}</a></li>
          ))}
        </ul>
      </nav>
      {children.map((c, i) => <section key={names[i]!.key} aria-label={names[i]!.name} hidden={names[i]!.key !== at} className="min-w-0 bg-white p-3.5 md:p-6">{c}</section>)}
    </div>
  );
}
