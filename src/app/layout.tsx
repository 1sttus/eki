import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

// Every page depends on its host and carries a per-request script nonce.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "EKI", template: "%s | EKI" }, description: "Open your own online shop. Your market, your world." };
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
