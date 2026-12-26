import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { env } from "@/lib/env";
import "./globals.css";

// Every page depends on its host and carries a per-request script nonce.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "èki", template: "%s | èki" }, description: "Open your own online shop. Your market, your world." };
export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-home={env.baseDomain.replace(/:\d+$/, "")}>
      <body>{children}</body>
    </html>
  );
}
