/** Ready-made captions for the seller's trade, one tap each. */
export const Captions = ({ captions, chosen, choose }: { captions: string[]; chosen: string; choose: (caption: string) => void }) => (
  <ul className="!mt-3 flex flex-wrap gap-2">
    {captions.map((c) => <li key={c}><button type="button" aria-pressed={c === chosen} onClick={() => choose(c)} className="min-h-11 rounded-full bg-sheet px-4 py-2 text-left font-medium hover:bg-line aria-pressed:bg-ink aria-pressed:text-white">{c}</button></li>)}
  </ul>
);
