import type { CSSProperties, InputHTMLAttributes, ReactNode } from "react";
import { shopColors } from "@/lib/color";

export function Weave({ color, className = "", scale = 1 }: { color?: string; className?: string; scale?: number }) {
  const style = { "--s": scale, ...(color ? { "--a": color, "--b": `color-mix(in srgb, ${color} 35%, #0e1240)` } : {}) } as CSSProperties;
  return <div aria-hidden className={`weave ${className}`} style={style} />;
}

/** The EKI logo, from the supplied artwork. `light` is for cobalt and dark grounds. */
export function Logo({ href = "/", light = false, className = "h-9" }: { href?: string; light?: boolean; className?: string }) {
  return (
    <a href={href} aria-label="EKI" className="inline-block shrink-0">
      <svg viewBox="0 0 265.5 154" aria-hidden className={`${className} w-auto`}>
        <path fill={light ? "#FFFFFF" : "#2336FF"} d="M104.86 85C105 85.66 105.12 86.33 105.24 87H76.33C76.07 86.32 75.78 85.65 75.46 85C71.39 76.71 62.86 71 53 71C39.19 71 28 82.19 28 96C28 109.81 39.19 121 53 121H99.75C90.81 137.67 73.23 149 53 149C23.73 149 0 125.27 0 96C0 66.73 23.73 43 53 43C78.5 43 99.79 61.01 104.86 85ZM123 0H151V146H123ZM234 46H262V146H234Z" />
        <path fill="#FF5A36" d="M155 85Q177 82 183 46H217Q208 86 181 96Q210 106 220 146H185Q178 110 155 107H30.54C28.91 103.68 28 99.95 28 96C28 92.05 28.91 88.32 30.54 85H155Z" />
        <path fill="#FFC22E" d="M265.5 17.5C265.5 27.16 257.66 35 248 35C238.34 35 230.5 27.16 230.5 17.5C230.5 7.84 238.34 0 248 0C257.66 0 265.5 7.84 265.5 17.5Z" />
      </svg>
    </a>
  );
}

/** The "e" on its own. Its bar is drawn to run off the right-hand edge of whatever holds it. */
export function Symbol({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden className={className}>
      <path fill="#FFFFFF" d="M93.88 53.34H72.48C72.29 52.84 72.08 52.34 71.84 51.86C68.83 45.73 62.52 41.5 55.22 41.5C45 41.5 36.72 49.78 36.72 60C36.72 70.22 45 78.5 55.22 78.5H89.82C83.2 90.84 70.19 99.22 55.22 99.22C33.56 99.22 16 81.66 16 60C16 38.34 33.56 20.78 55.22 20.78C74.09 20.78 89.84 34.11 93.6 51.86C93.7 52.35 93.79 52.84 93.88 53.34Z" />
      <path fill="#FF5A36" d="M38.6 68.14C37.39 65.68 36.72 62.92 36.72 60C36.72 57.08 37.39 54.32 38.6 51.86H120V68.14Z" />
    </svg>
  );
}

/** Stands in for a picture that has not been added yet: the colour and the first letter of the name. */
export function Tile({ color = "#2336FF", name, className = "" }: { color?: string; name: string; className?: string }) {
  return (
    <div aria-hidden className={`grid place-items-center overflow-hidden font-display font-semibold [container-type:size] ${className}`} style={{ background: color, color: shopColors(color).onColor }}>
      <span className="text-[52cqmin] leading-none">{([...name.trim()][0] ?? "e").toUpperCase()}</span>
    </div>
  );
}

export function Field({ label, hint, error, name, children, ...input }: { label: string; hint?: string; error?: string; name: string; children?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  const described = [hint && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block font-medium">{label}</label>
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
