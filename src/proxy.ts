import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { resolveHost, urlFor } from "@/lib/hosts";

const folders = { marketplace: "/site", app: "/app", admin: "/admin" } as const;

/** Sends each host to its own folder of pages. No page of one surface can be reached from another. */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === "/healthz") return NextResponse.next();

  const base = env.baseDomain;
  const surface = resolveHost(request.headers.get("host"), base);
  if (surface.kind === "unknown") return new NextResponse("Not found", { status: 404 });
  if (surface.kind === "www") return NextResponse.redirect(urlFor(base, null, pathname + search), 308);

  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV === "development";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "object-src 'none'",
    "base-uri 'none'",
    // The landing page form opens sign-up on the app address.
    `form-action 'self'${surface.kind === "marketplace" ? ` ${urlFor(base, "app", "")}` : ""}`,
    "frame-ancestors 'none'",
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", csp);

  let response: NextResponse;
  if (pathname.startsWith("/api/auth/")) {
    const allowed = surface.kind === "app" || (surface.kind === "admin" && !pathname.startsWith("/api/auth/sign-up"));
    if (!allowed) return new NextResponse("Not found", { status: 404 });
    response = NextResponse.next({ request: { headers } });
  } else {
    const url = request.nextUrl.clone();
    url.pathname = (surface.kind === "shop" ? `/shop/${surface.slug}` : folders[surface.kind]) + (pathname === "/" ? "" : pathname);
    response = NextResponse.rewrite(url, { request: { headers } });
  }
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = { matcher: "/((?!_next/static/|_next/image|icon.svg).*)" };
