export const templates = [
  { key: "glow", name: "Glow", text: "Opens on one full photo, with your products floating over it. For beauty, fashion and anything people want to touch." },
  { key: "lounge", name: "Lounge", text: "Your colour everywhere and big product cards to swipe through. For furniture, gifts and bold brands." },
  { key: "gallery", name: "Gallery", text: "Dark and quiet, one product filling the screen at a time. For art, jewellery and pieces made in small numbers." },
  { key: "atelier", name: "Atelier", text: "Large photos, one after another. For things people buy with their eyes." },
  { key: "counter", name: "Counter", text: "A menu people can read fast, with prices down the side." },
  { key: "aisle", name: "Aisle", text: "A tight grid that fits many products on a small screen." },
] as const;
export type TemplateKey = (typeof templates)[number]["key"];
export const isTemplate = (key: string): key is TemplateKey => templates.some((t) => t.key === key);
