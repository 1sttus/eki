export const scenes = [
  { key: "white", name: "Clean white" },
  { key: "tint", name: "Soft, in your colour" },
  { key: "bold", name: "Bold, in your colour" },
  { key: "stone", name: "Stone" },
  { key: "sun", name: "Window light" },
  { key: "night", name: "Night" },
] as const;
export type Scene = (typeof scenes)[number]["key"];
export const isScene = (value: string): value is Scene => scenes.some((s) => s.key === value);

/** The photo itself is the trouble. The message says what to try. */
export class CutoutProblem extends Error {}
