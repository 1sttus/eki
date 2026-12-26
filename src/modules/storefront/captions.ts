/** Opening lines a seller can start from. The first one stands in until they write their own, so no shop opens without a caption. */
const captions: Record<string, [string, string, string]> = {
  fashion: ["Dress like you mean it", "Clothes worth leaving the house for", "Find the piece that finishes the look"],
  beauty: ["Look after the skin you are in", "Your mirror will notice", "Small rituals, good skin"],
  food: ["Come hungry", "Tonight, somebody else is cooking", "Pick a plate and pull up a chair"],
  bakery: ["Save room for something sweet", "Life needs more cake", "Something good is in the oven"],
  groceries: ["Fill the kitchen, skip the queue", "The market, brought to your door", "What are you cooking this week?"],
  electronics: ["Good gear, ready to plug in", "Power up your everyday", "The upgrade you have been putting off"],
  home: ["Make room for things you love", "Come home to something better", "A house feels like yours in the details"],
  health: ["Feel well, stay well", "Everyday care, close to home", "Look after yourself first"],
  crafts: ["Made by hand, meant to be kept", "One maker, one piece at a time", "Find something nobody else has"],
  services: ["Work you can count on", "Tell us the day, and we will be there", "Done properly, the first time"],
  general: ["Everything on your list, in one shop", "Come for one thing, leave with five", "If you need it, start here"],
};
export const captionsFor = (category: string) => captions[category] ?? captions.general!;
export const captionOf = (headline: string, category: string) => headline.trim() || captionsFor(category)[0];
