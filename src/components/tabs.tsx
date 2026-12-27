import type { ReactNode } from "react";

const paths = {
  home: "M4 11 12 4l8 7v9h-5.5v-6h-5v6H4v-9Z",
  grid: "M4 4h6.500v6.500H4zM13.500 4H20v6.500h-6.500zM4 13.500h6.500V20H4zM13.500 13.500H20V20h-6.500z",
  shop: "M4.500 10v10h15V10M3 9.500 5 4h14l2 5.500a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM10 20v-5h4v5",
  person: "M12 11.500a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.500 20.500c.6-4 3.600-6 7.500-6s6.900 2 7.500 6",
  chat: "M4 20l1.300-4A8 8 0 1 1 8.300 19L4 20Z",
  orders: "M6 3.500h12V21l-3-2-3 2-3-2-3 2V3.500ZM9 8.500h6M9 12.500h6",
  tag: "M4 4h8l8.500 8.500-8 8L4 12V4ZM8.200 8.200h.01",
  stock: "M4 8l8-4.500L20 8v8.500L12 21l-8-4.500V8ZM4 8l8 4.500L20 8M12 12.500V21",
  clock: "M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17ZM12 7.500V12l3 2",
  more: "M5 12h.01M12 12h.01M19 12h.01",
};
export const TabIcon = ({ name }: { name: keyof typeof paths }) => <svg viewBox="0 0 24 24" aria-hidden className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={name === "more" ? 3 : 1.7} strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;

/** Asks the browser to fade from one page to the next. React puts it in the head, so it is read before anything is drawn. It belongs in the layout of a whole address: going from a page with it to one without is an error in the browser. */
export const Fade = () => <style href="fade" precedence="default">{"@media (width < 48rem) and (prefers-reduced-motion: no-preference) { @view-transition { navigation: auto; } }"}</style>;

/** One tab: a picture over a word. */
export const tab = "tab relative flex min-w-0 flex-col items-center justify-center gap-0.5 text-[13px] font-medium leading-tight";
/** The bar at the foot of the screen, and the room it needs under the page. Phones only. */
export function TabBar({ label, className, children }: { label: string; className: string; children: ReactNode }) {
  return <><div aria-hidden className="tabs-room" /><nav aria-label={label} className={`tabs ${className}`}>{children}</nav></>;
}
