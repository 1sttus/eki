"use client";
import { useActionState } from "react";
import { Submit } from "@/components/submit";
import { Notice } from "@/components/ui";
import type { Place } from "@/modules/marketplace/listing";
import { askForMarket } from "@/modules/stores/actions";
import type { FormState } from "@/modules/stores/form-state";

/** Where this shop stands with the èki market, and the button to ask for a place. */
export function MarketPlace({ id, place, until, reason, market, may }: { id: string; place: Place; until: string | null; reason: string; market: string; may: boolean }) {
  const [state, action] = useActionState<FormState>(askForMarket.bind(null, id), {});
  const said = {
    none: ["Put your products on the èki market", "Your shop is open at its own address. To show your products on èki's front page and in its search as well, ask for a place. èki looks at your shop, arranges the subscription with you, then approves it."],
    waiting: ["èki has your request", "èki will look at your shop and contact you about the subscription. Your products join the market once it is approved. Until then, your shop works at its own address."],
    listed: ["You are on the èki market", until ? `Your products show there until ${until}.` : "Your products show on èki's front page and in its search."],
    ended: ["Your place on the èki market has ended", `Your subscription ran until ${until}. Your shop still works at its own address. Ask again to go back on the market.`],
    refused: ["èki has not put this shop on the market", `Reason: ${reason || "none given"}. Put that right, then ask again. Your shop still works at its own address.`],
  }[place];
  return (
    <section className={place === "listed" ? "border border-line p-5" : "bg-sun-sheet p-6"}>
      <h2 className="text-2xl">{said[0]}</h2>
      <p className="mt-2 max-w-prose">{said[1]}</p>
      {place === "listed" && <p className="mt-2"><a className="link" href={market}>See the market</a></p>}
      {state.error && <div className="mt-4"><Notice tone="bad">{state.error}</Notice></div>}
      {may && place !== "waiting" && place !== "listed" && <form action={action} className="mt-5"><Submit busy="Asking">{place === "none" ? "Ask for a place" : "Ask again"}</Submit></form>}
    </section>
  );
}
