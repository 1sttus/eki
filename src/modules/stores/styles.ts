import type { Style } from "@/modules/orders/ways";

const by: Record<Style, string[]> = {
  visit: ["barber", "make-up-artist", "hair-styling", "nails-and-spa", "fitness", "lessons"],
  project: ["graphic-design", "video-editing", "websites", "writing-and-business"],
  shoot: ["photography"],
};
/** How a kind of service is usually ordered. The seller can choose another way for each service. */
export const styleFor = (kind: string | null | undefined): Style | "" => (Object.keys(by) as Style[]).find((s) => kind && by[s].includes(kind)) ?? "";
export const styleNames: Record<Style | "", [title: string, about: string]> = {
  visit: ["At a set time, or by joining the line", "Barbers, make-up, hair, nails, lessons. Customers pick a free time or join today's line, and see how long the wait is."],
  project: ["As a job with packages", "Design, video editing, websites, writing. Each package has a price, a delivery date and a number of changes."],
  shoot: ["As a photo session", "The customer picks a time for the session, then gets the finished pictures here."],
  "": ["We agree a day", "Cleaning, repairs, moving, events. The customer asks for a day and you agree it."],
};
/** What a job usually starts with, for a seller to change. */
export const usualQuestions: Record<string, string[]> = {
  "graphic-design": ["What is your business or event called?", "What do you need designed, and where will it be used?", "Which colours or styles do you like?"],
  "video-editing": ["What is the video about, and who will watch it?", "Where can I get your clips? Paste a link.", "How long should the finished video be?"],
  websites: ["What does your business do?", "Which pages do you need?", "Is there a website you like the look of?"],
  "writing-and-business": ["What do you need written?", "Who will read it?"],
  photography: ["What is the session for?", "How many people will be in the pictures?"],
};
