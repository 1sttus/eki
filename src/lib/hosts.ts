export type Surface =
  | { kind: "marketplace" }
  | { kind: "www" }
  | { kind: "app" }
  | { kind: "admin" }
  | { kind: "shop"; slug: string }
  | { kind: "unknown" };

/** Decides which part of EKI a request is for, from its Host header alone. */
export function resolveHost(host: string | null | undefined, base: string): Surface {
  const name = (host ?? "").trim().toLowerCase();
  if (name === base) return { kind: "marketplace" };
  if (!name.endsWith(`.${base}`)) return { kind: "unknown" };
  const label = name.slice(0, -base.length - 1);
  if (label === "www" || label === "app" || label === "admin") return { kind: label };
  return /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(label) ? { kind: "shop", slug: label } : { kind: "unknown" };
}

const scheme = (base: string) => (/^localhost(:|$)/.test(base) ? "http" : "https");

export function urlFor(base: string, sub: string | null, path = "/") {
  return `${scheme(base)}://${sub ? `${sub}.` : ""}${base}${path}`;
}
