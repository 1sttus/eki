import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { SIGNED_IN } from "@/lib/bags";
import { env } from "@/lib/env";
import { resolveHost, urlFor } from "@/lib/hosts";
import { hasOwnAddress, shopUrl } from "@/lib/shop-url";

// The host decides whether eki.space or www.eki.space is the main one. Both show the same pages, so neither choice can loop.
const folders = { marketplace: "/site", www: "/site", app: "/app", admin: "/admin" } as const;

/** Sends each host to its own folder of pages. No page of one surface can be reached from another. */
export function proxy(request: NextRequest, event: NextFetchEvent) {
  const { pathname } = request.nextUrl;
  if (pathname === "/healthz") return NextResponse.next();

  const base = env.baseDomain;
  // After a form is saved, Next.js fetches the following page from its own internal address and names the real
  // one here. Without this, every save would end in a full page reload. The header is as open to the sender as
  // Host itself, so it chooses which site to show and never what someone may see.
  const surface = resolveHost(request.headers.get("x-forwarded-host") ?? request.headers.get("host"), base);
  if (surface.kind === "unknown") return new NextResponse("Not found", { status: 404 });
  // Paystack and the regular check call the app address, because eki.space may redirect to www and a redirect loses them.
  if (surface.kind === "app" && pathname.startsWith("/hooks/")) return NextResponse.rewrite(new URL(`/site${pathname}`, request.url));

  // Only these two surfaces have sign-in. Shops and the marketplace never load Clerk.
  const signIn = surface.kind === "app" || surface.kind === "admin";
  const clerk = signIn ? env.clerkOrigin : "";
  const nonce = btoa(crypto.randomUUID());
  // Only a preview may be framed, and only by the editor beside it on the same address.
  const framed = (surface.kind === "app" && /^\/stores\/[^/]+\/preview(\/|$)/.test(pathname)) || (surface.kind === "admin" && pathname === "/look");
  const dev = process.env.NODE_ENV === "development";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    ...(signIn
      ? [
          `connect-src 'self' ${clerk} https://*.protect.clerk.com:*`,
          "frame-src 'self' https://challenges.cloudflare.com https://*.protect.clerk.com",
          "worker-src 'self' blob:",
        ]
      : []),
    "object-src 'none'",
    "base-uri 'none'",
    // The landing page form opens sign-up on the app address, which may pass through Clerk to look for a session.
    `form-action 'self'${surface.kind === "marketplace" || surface.kind === "www" ? ` ${urlFor(base, "app", "")} ${env.clerkOrigin}` : ""}`,
    `frame-ancestors ${framed ? "'self'" : "'none'"}`,
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", csp);

  headers.set("x-nonce", nonce);
  // Shops open at eki.space/shop/name as well as at name.eki.space. The pages need to know which, to write their links.
  const shop = surface.kind === "marketplace" || surface.kind === "www" ? /^\/shop\/([a-z0-9][a-z0-9-]{1,38}[a-z0-9])(?=\/|$)/.exec(pathname) : null;
  // A shop with its own address opens only there, because a bag is kept by one address. The marketplace still shows its pictures.
  if (shop && hasOwnAddress(shop[1]!) && !pathname.startsWith(`${shop[0]}/media/`))
    return NextResponse.redirect(shopUrl(shop[1]!, (pathname.slice(shop[0].length) || "/") + request.nextUrl.search), 307);
  headers.delete("x-eki-base");
  if (shop) headers.set("x-eki-base", shop[0]);

  const respond = (userId?: string | null) => {
    const url = request.nextUrl.clone();
    // The hosting crashes on an address that ends in a backslash. Nothing here has one, so it is shown as not found.
    const path = /%5c$/i.test(pathname) ? "/not-found" : pathname;
    if (!shop) url.pathname = (surface.kind === "shop" ? `/shop/${surface.slug}` : folders[surface.kind]) + (path === "/" ? "" : path);
    const response = NextResponse.rewrite(url, { request: { headers } });
    response.headers.set("Content-Security-Policy", csp);
    // The market never loads sign-in, so it is told only whether to say "Account" or "Sign in". This proves nothing and opens nothing.
    if (surface.kind === "app" && userId !== undefined && Boolean(userId) !== request.cookies.has(SIGNED_IN))
      response.cookies.set(SIGNED_IN, "1", { domain: base.replace(/:\d+$/, ""), path: "/", httpOnly: true, sameSite: "lax", secure: !dev && !base.startsWith("localhost"), maxAge: userId ? 30 * 86400 : 0 });
    return response;
  };
  if (!signIn) return respond();
  // A session is accepted only from the address it was issued to, so one from app. does not open admin.
  return clerkMiddleware(async (auth) => respond((await auth()).userId), { authorizedParties: [urlFor(base, surface.kind, "")], signInUrl: "/sign-in" })(request, event);
}

export const config = { matcher: "/((?!_next/static/|_next/image|favicon\\.ico$|icon.svg|apple-icon.png|icons/[a-z0-9-]+\\.png$|demo/[a-z0-9-]+\\.webp$).*)" };
