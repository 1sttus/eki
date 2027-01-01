import { Symbol } from "@/components/ui";
import type { Goods } from "@/modules/marketplace/service";
import { Demo } from "../parts";

const colours = ["red", "market", "sun"] as const;
/** Three shops open on three phones. Each starts on the è in a brand colour, like an app, and opens on something really on sale. It plays once. */
export function Opening({ goods }: { goods: Goods[] }) {
  return (
    <div className="opening">
      <span aria-hidden className="opening-sun" />
      <ul aria-label="On sale now" className="opening-phones">
        {colours.map((color, i) => {
          const g = goods[i];
          const bar = { background: color === "market" ? "var(--color-market-deep)" : `var(--color-${color})`, color: color === "sun" ? "var(--color-ink)" : "#fff" };
          const inside = (
            <span className="opening-screen">
              <span className="opening-bar" style={bar}>{g?.shop}</span>
              <span className="opening-picture">{g?.image && <img src={g.image.replace("w=480", "w=960")} alt="" fetchPriority={i === 1 ? "high" : undefined} />}{g?.demo && <Demo className="absolute bottom-2 left-2 md:bottom-3 md:left-3" />}</span>
              {g && <span className="opening-words"><span className="block truncate">{g.name}</span><span className="block font-semibold tabular-nums">{g.price}</span><span className="opening-go" style={bar}>View</span></span>}
              <span aria-hidden className="opening-splash" style={{ background: `var(--color-${color})` }}><Symbol accent={color === "sun" ? "#E1262D" : undefined} /></span>
            </span>
          );
          return <li key={color} className="opening-phone" style={{ "--i": [1, 0, 2][i] } as React.CSSProperties}>{g ? <a href={g.href} aria-label={`${g.name} from ${g.shop}`}>{inside}</a> : <span aria-hidden>{inside}</span>}</li>;
        })}
      </ul>
    </div>
  );
}
