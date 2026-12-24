import type { CSSProperties } from "react";
import { shopColors } from "@/lib/color";
import { Aisle, Atelier, Counter } from "./classics";
import { Gallery } from "./gallery";
import { Glow } from "./glow";
import { Lounge } from "./lounge";
import { Contact, type Props } from "./parts";

const market = { display: "Gabarito Variable", text: "Familjen Grotesk Variable" };
const designs: Record<string, { Layout: (props: Props) => React.JSX.Element; display: string; text: string; look?: string }> = {
  glow: { Layout: Glow, display: "Archivo Variable", text: "Archivo Variable", look: "bg-white [&>footer>div]:max-w-6xl [&_h1]:[font-stretch:125%] [&_h2]:[font-stretch:115%]" },
  lounge: { Layout: Lounge, display: "Gabarito Variable", text: "Lexend Variable" },
  gallery: { Layout: Gallery, display: "Libre Caslon Condensed Variable", text: "Familjen Grotesk Variable", look: "bg-black text-white [&_:is(h1,h2)]:!font-normal" },
  atelier: { Layout: Atelier, ...market },
  counter: { Layout: Counter, ...market },
  aisle: { Layout: Aisle, ...market },
};

export function Storefront(props: Props) {
  const c = shopColors(props.shop.profile.color);
  const { Layout, display, text, look = "" } = designs[props.shop.template] ?? designs.aisle!;
  const style = {
    "--shop": c.color, "--shop-strong": c.strong, "--shop-tint": c.tint, "--shop-on": c.onColor,
    "--font-display": `"${display}", sans-serif`, "--font-sans": `"${text}", sans-serif`,
  } as CSSProperties;
  return <div style={style} className={`flex min-h-dvh flex-col font-sans [&>main]:w-full ${look}`}><Layout {...props} /><Contact shop={props.shop} dark={props.shop.template === "gallery"} /></div>;
}
