"use client";
import { useReady } from "@/lib/use-bags";
/** The browser's own print window can also save the page as a PDF. */
export const Print = () => <button type="button" disabled={!useReady()} onClick={() => print()} className="btn-quiet mt-5 !min-h-11 !px-5">Print or save</button>;
