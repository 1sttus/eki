export const templates = [
  { key: "atelier", name: "Atelier", text: "Large photos, one after another. For things people buy with their eyes." },
  { key: "counter", name: "Counter", text: "A menu people can read fast, with prices down the side." },
  { key: "aisle", name: "Aisle", text: "A tight grid that fits many products on a small screen." },
] as const;
export type TemplateKey = (typeof templates)[number]["key"];
export const isTemplate = (key: string): key is TemplateKey => templates.some((t) => t.key === key);
