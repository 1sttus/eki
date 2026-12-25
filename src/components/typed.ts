import { useEffect, useRef, useState } from "react";

/** A text box's value, including anything typed before the page had finished loading, which React would otherwise miss. */
export function useTyped(initial = "") {
  const [text, setText] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (ref.current) setText(ref.current.value); }, []);
  return [text, setText, ref] as const;
}
