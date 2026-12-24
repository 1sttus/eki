export const templates = [
  { key: "glow", name: "Glow", text: "Opens on one full photo, with your products floating over it. For beauty, fashion and anything people want to touch." },
  { key: "lounge", name: "Lounge", text: "Your colour everywhere and big product cards to swipe through. For furniture, gifts and bold brands." },
  { key: "gallery", name: "Gallery", text: "Dark and quiet, one product filling the screen at a time. For art, jewellery and pieces made in small numbers." },
  { key: "atelier", name: "Atelier", text: "Tall photos, edge to edge, and very few words. For clothes, shoes and bags." },
  { key: "counter", name: "Counter", text: "A menu with photos and prices, one tap to add. For food, drinks and short lists." },
  { key: "aisle", name: "Aisle", text: "Search, sections and offers up front. For shops with a lot to sell." },
] as const;
export type TemplateKey = (typeof templates)[number]["key"];
export const isTemplate = (key: string): key is TemplateKey => templates.some((t) => t.key === key);
