import type { CSSProperties, InputHTMLAttributes, ReactNode } from "react";

export function Weave({ color, className = "", scale = 1 }: { color?: string; className?: string; scale?: number }) {
  const style = { "--s": scale, ...(color ? { "--a": color, "--b": `color-mix(in srgb, ${color} 35%, #12163a)` } : {}) } as CSSProperties;
  return <div aria-hidden className={`weave ${className}`} style={style} />;
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <a href={href} className="inline-flex items-center gap-2.5 font-display text-2xl font-extrabold tracking-tight">
      <Weave scale={0.42} className="h-7 w-7 rounded-[5px]" />
      EKI
    </a>
  );
}

export function Field({ label, hint, error, name, children, ...input }: { label: string; hint?: string; error?: string; name: string; children?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  const described = [hint && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block font-semibold">{label}</label>
      {children ?? <input id={name} name={name} className="input" aria-invalid={Boolean(error)} aria-describedby={described} {...input} />}
      {hint && <p id={`${name}-hint`} className="mt-1.5 text-[15px] leading-snug text-soft">{hint}</p>}
      {error && <p id={`${name}-error`} className="mt-1.5 text-[15px] font-semibold leading-snug text-red">{error}</p>}
    </div>
  );
}

export function Notice({ tone, children }: { tone: "good" | "bad" | "plain"; children: ReactNode }) {
  const look = { good: "bg-leaf-sheet text-leaf", bad: "bg-red-sheet text-red", plain: "bg-sheet text-ink" }[tone];
  return <div role={tone === "bad" ? "alert" : "status"} className={`rounded-md px-4 py-3 font-semibold ${look}`}>{children}</div>;
}

export const formatDate = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" }).format(date);
