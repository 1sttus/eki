const icon = (name: string, size: number, purpose: string) => ({ src: `/icons/${name}.png`, sizes: `${size}x${size}`, type: "image/png", purpose });
export const GET = () =>
  Response.json({
    id: "/", start_url: "/market", scope: "/", name: "èki, the market for small shops", short_name: "èki", description: "Buy from small shops in one place.",
    lang: "en", display: "standalone", background_color: "#ffffff", theme_color: "#ffffff", categories: ["shopping"],
    icons: [icon("eki-192", 192, "any"), icon("eki-512", 512, "any"), icon("eki-mask-512", 512, "maskable")],
    shortcuts: [{ name: "Your cart", url: "/cart" }, { name: "Categories", url: "/categories" }, { name: "Shops", url: "/shops" }],
  }, { headers: { "Content-Type": "application/manifest+json" } });
