import type { ReactNode } from "react";
import { Fade } from "@/components/tabs";

export default function Layout({ children }: { children: ReactNode }) { return <><Fade />{children}</>; }
