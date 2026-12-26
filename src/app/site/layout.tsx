import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Fade } from "@/components/tabs";

/** Lets a phone keep the market on its home screen and open it without the browser around it. */
export const metadata: Metadata = { manifest: "/app.webmanifest", appleWebApp: { capable: true, title: "èki", statusBarStyle: "default" } };
export default function Layout({ children }: { children: ReactNode }) { return <><Fade />{children}</>; }
