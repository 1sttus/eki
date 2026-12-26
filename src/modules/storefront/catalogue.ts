/** `trade` is the kind of shop a design was drawn for, if there is one. Any shop can use any design. */
export const templates = [
  { key: "runway", trade: "fashion", name: "Runway", text: "Your caption in huge letters, running across the photo. For clothes and shoes." },
  { key: "grill", trade: "food", name: "Grill", text: "Half photo, half caption, then a chequerboard menu. For restaurants and street food." },
  { key: "oven", trade: "bakery", name: "Oven", text: "A tray of colourful cards sliding out of a cake box. For cakes, bread and small chops." },
  { key: "harvest", trade: "groceries", name: "Harvest", text: "Big, open and fast to shop, with every aisle as a list. For groceries and provisions." },
  { key: "signal", trade: "electronics", name: "Signal", text: "Your best product standing in front of a white stage. For phones, sound and gadgets." },
  { key: "remedy", trade: "health", name: "Remedy", text: "Coloured folders with tabs, so people find the right thing quickly. For pharmacies and health." },
  { key: "locket", trade: "crafts", name: "Locket", text: "One rich panel with a round window, and each piece in an arch. For jewellery, crafts and gifts." },
  { key: "depot", trade: "general", name: "Depot", text: "Your goods scattered around the caption, then a list of departments. For shops that sell everything." },
  { key: "glow", trade: "beauty", name: "Glow", text: "Opens on one full photo, with your products floating over it. For beauty, fashion and anything people want to touch." },
  { key: "lounge", trade: "home", name: "Lounge", text: "Your colour everywhere and big product cards to swipe through. For furniture, gifts and bold brands." },
  { key: "parlour", trade: null, name: "Parlour", text: "A dark, dressed up opening with your caption across a tall photo. For furniture, fashion and beauty." },
  { key: "gallery", trade: null, name: "Gallery", text: "Dark and quiet, one product filling the screen at a time. For art, jewellery and pieces made in small numbers." },
  { key: "atelier", trade: null, name: "Atelier", text: "Tall photos, edge to edge, and very few words. For clothes, shoes and bags." },
  { key: "counter", trade: null, name: "Counter", text: "A menu with photos and prices, one tap to add. For food, drinks and short lists." },
  { key: "aisle", trade: null, name: "Aisle", text: "Search, sections and offers up front. For shops with a lot to sell." },
] as const;
export type TemplateKey = (typeof templates)[number]["key"];
export const isTemplate = (key: string): key is TemplateKey => templates.some((t) => t.key === key);
/** The designs with the one made for this trade first. */
export const templatesFor = (category: string) => [...templates].sort((a, b) => Number(b.trade === category) - Number(a.trade === category));
