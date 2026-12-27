import type { Product } from "./parts";

type Row = [image: string, name: string, section: string, price: number, was: number | null, text: string];
const sets: Record<string, Row[]> = {
  beauty: [
    ["glow-1", "Barrier cream", "Face", 14500, 18000, "A rich cream for dry, tight skin. A little goes a long way, so one jar lasts about two months."],
    ["glow-2", "Honey serum", "Face", 12000, null, "Three drops in the morning, before your cream. Light, and never sticky."],
    ["glow-3", "Day shield", "Body", 11000, null, "Daily sun care that leaves no white cast."],
    ["glow-4", "Shea bar, pack of two", "Body", 4500, 6000, "Raw shea and green clay, cut by hand."],
  ],
  home: [
    ["lounge-1", "Lagos lounge chair", "Seating", 185000, null, "A deep seat, bent ash arms and covers you can take off and wash."],
    ["lounge-2", "Three-leg stool", "Seating", 38000, 45000, "Solid oak. Works as a seat or a side table."],
    ["lounge-3", "Dusk lamp", "Lighting and tables", 52000, null, "A warm shade on a steel stem. Bulb included."],
    ["lounge-4", "Pedestal table", "Lighting and tables", 140000, null, "Dark walnut, one leg, room for four."],
  ],
  crafts: [
    ["jewel-3", "Stone and gold ring", "Rings", 48000, null, "A bright centre stone with small stones along the band."],
    ["gallery-3", "Ribbed vase", "Pottery", 78000, 90000, "Thrown on the wheel, then carved while the clay was soft."],
    ["jewel-17", "Drop earrings", "Earrings", 27000, null, "They hang just below the ear."],
    ["gallery-4", "Speckled bowl", "Pottery", 42000, null, "Fits in two hands. Safe for food."],
    ["jewel-33", "Braided bracelet", "Bracelets", 14500, null, "Dark leather with a gold-coloured weave."],
    ["gallery-1", "Bend", "Pottery", 140000, null, "Hand-built stoneware, left unglazed."],
  ],
  fashion: [
    ["wear-3", "Navy block heel", "Shoes", 42000, null, "Soft straps and a heel you can stand in all evening."],
    ["wear-1", "Black square sunglasses", "Accessories", 18500, null, "Dark lenses in a light frame."],
    ["bags-7", "Round leather bag", "Bags", 36500, null, "Holds a phone, keys and a small wallet."],
    ["wear-2", "Painted silk scarf", "Accessories", 12000, 15000, "Wear it on your neck, your hair or your bag."],
    ["wear-5", "Brown chukka boot", "Shoes", 55000, null, "Two eyelets, a leather upper and a stitched sole."],
    ["wear-4", "Three-strap platform", "Shoes", 47000, null, "Three straps in three colours on a chunky heel."],
    ["bags-1", "Day bag", "Bags", 32000, null, "Room for a notebook and a bottle of water."],
    ["shoes-1", "Everyday pair", "Shoes", 29500, null, "Easy to put on, easy to clean."],
  ],
  food: [
    ["dish-1", "House burger and chips", "Mains", 7500, null, "Beef, lettuce and pickles in a soft bun, with hand-cut chips."],
    ["dish-3", "Rice and pepper stew", "Mains", 5500, null, "White rice with slow-cooked beans, tomato and spring onion."],
    ["dish-2", "Red pepper pizza", "Mains", 9800, 11500, "Thin base, sausage, olives and roasted red pepper."],
    ["dish-7", "Egg and black bean bowl", "Bowls", 6200, null, "A fried egg over beans, corn and courgette."],
    ["dish-5", "Pasta and greens", "Bowls", 5800, null, "Tomato pasta tossed with fresh leaves."],
    ["dish-6", "Tofu rice bowl", "Bowls", 6000, null, "Crisp tofu, avocado and cucumber over rice."],
    ["dish-4", "Cashew chicken", "Specials", 8200, null, "Sticky chicken with cashews and steamed greens."],
    ["dish-8", "Corn chowder", "Specials", 5200, null, "Creamy sweetcorn soup with a slice of bread."],
  ],
  bakery: [
    ["bake-1", "Butter croissant", "Pastries", 1800, null, "Baked in the morning, all layers and butter."],
    ["bake-2", "Black forest cake", "Cakes", 24000, null, "Chocolate sponge, cream and dark chocolate curls."],
    ["bake-3", "Confetti cookies", "Cookies", 3500, null, "Six in a bag, soft in the middle."],
    ["bake-4", "Seeded pretzel", "Pastries", 2200, null, "Chewy, salty and full of seeds."],
    ["bake-5", "Party cake", "Cakes", 32000, 36000, "Serves twenty. Tell us the name to write on it."],
    ["bake-6", "Double chocolate cookie", "Cookies", 1200, null, "Dark cocoa with a crackled top."],
  ],
  groceries: [
    ["fresh-1", "Onions, 1 kg", "Vegetables", 1800, null, "Dry skinned and firm."],
    ["fresh-2", "Watermelon, cut", "Fruit", 2500, null, "Cut this morning and kept cold."],
    ["fresh-3", "Potatoes, 2 kg", "Vegetables", 3200, 3800, "Good for chips, stew or mash."],
    ["fresh-4", "Pineapple, cut", "Fruit", 2200, null, "Sweet and ready to eat."],
    ["fresh-5", "Mushrooms, 250 g", "Vegetables", 2900, null, "Sliced and ready for the pan."],
    ["fresh-6", "Pepper mix, 500 g", "Vegetables", 1900, null, "Red, green and yellow, chopped small."],
  ],
  electronics: [
    ["tech-1", "Party speaker", "Sound", 68000, null, "Loud enough for the compound, with a handle to carry it."],
    ["tech-4", "Slim power bank", "Power", 21000, 26000, "Charges two phones at once. Cables included."],
    ["tech-3", "Colour headphones", "Sound", 14500, null, "Soft pads and a splitter for sharing."],
    ["tech-5", "Pocket speaker", "Sound", 17500, null, "Small, solid and good with a cable or without."],
    ["tech-7", "Everyday earphones", "Sound", 6500, null, "Three sizes of ear tip in the box."],
    ["tech-6", "Wood scent diffuser", "Home", 19000, null, "A cool mist and a soft light for the bedside."],
  ],
  health: [
    ["care-1", "Foaming hand wash", "Hygiene", 5500, null, "One pump is enough for both hands."],
    ["glow-3", "Sun lotion", "Skin care", 11000, null, "Daily sun care that leaves no white cast."],
    ["glow-1", "Dry skin cream", "Skin care", 14500, 18000, "Thick and unscented, for hands and elbows."],
    ["care-2", "Wall soap dispenser", "Hygiene", 9800, null, "Frosted glass on a steel bracket."],
    ["glow-4", "Gentle soap, two bars", "Hygiene", 4500, null, "Mild enough for every day."],
    ["care-3", "Refill bottle", "Hygiene", 6000, null, "Fill it again and again."],
  ],
  general: [
    ["kitchen-19", "Pot set", "Kitchen", 265000, null, "Pots and pans that share the same lids."],
    ["tech-5", "Pocket speaker", "Gadgets", 17500, null, "Small, solid and good with a cable or without."],
    ["bags-7", "Round leather bag", "Fashion", 36500, null, "Holds a phone, keys and a small wallet."],
    ["lounge-3", "Dusk lamp", "Home", 52000, null, "A warm shade on a steel stem. Bulb included."],
    ["fresh-1", "Onions, 1 kg", "Food", 1800, null, "Dry skinned and firm."],
    ["care-1", "Foaming hand wash", "Home", 5500, 6500, "One pump is enough for both hands."],
    ["wear-5", "Brown chukka boot", "Fashion", 55000, null, "Two eyelets, a leather upper and a stitched sole."],
    ["tech-3", "Colour headphones", "Gadgets", 14500, null, "Soft pads and a splitter for sharing."],
  ],
};

/** Goods that fill a shop's preview before it has products of its own. Never sent to visitors. */
export const samplesFor = (category: string, currency: string, decimals: number): Product[] =>
  (sets[category] ?? sets.general!).map(([image, name, section, price, was, description], i) => ({
    id: `5a3b1e0${i}-0000-4000-8000-000000000000`, name, section, description, currency, stock: null, featured: false, imageId: `/demo/${image}.webp`, tags: [], options: [], variants: [], serviceAt: null, style: null, minutes: null,
    priceMinor: price * 10 ** decimals, wasPriceMinor: was && was * 10 ** decimals, createdAt: new Date(2026, 0, 20 - i),
  }));
