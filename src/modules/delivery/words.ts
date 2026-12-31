export type Vehicle = "foot" | "bicycle" | "motorcycle" | "tricycle" | "car" | "van";
export type JobStatus = "asked" | "accepted" | "declined" | "withdrawn" | "collected" | "delivered";
export const vehicles: Record<Vehicle, string> = { motorcycle: "Motorcycle", bicycle: "Bicycle", tricycle: "Tricycle (keke)", car: "Car", van: "Van", foot: "On foot" };
export const isVehicle = (v: unknown): v is Vehicle => typeof v === "string" && Object.hasOwn(vehicles, v);
/** On foot or on a bicycle there is no number plate to give. */
export const hasPlate = (v: Vehicle) => v !== "foot" && v !== "bicycle";

export const isActive = (status: JobStatus) => status === "asked" || status === "accepted" || status === "collected";
/** What a shop or customer reads about a request. */
export const jobText = (j: { status: JobStatus; riderName: string }) => ({
  asked: `Waiting for ${j.riderName} to answer.`, accepted: `${j.riderName} will deliver it.`, declined: `${j.riderName} cannot take it. Ask someone else.`, withdrawn: "This request was taken back.",
  collected: `${j.riderName} has collected it.`, delivered: `${j.riderName} has delivered it.`,
}[j.status]);

/** Why the database would not take a step, in words for the person delivering. */
export const refusals: Record<string, string> = {
  gone: "This delivery is no longer yours. The order may have been cancelled, or given to someone else.",
  waiting: "èki has to approve your account before you can take deliveries.",
  not_ready: "The shop has not marked this order as ready yet. Ask the shop, then try again.",
  unpaid: "This order is not paid for yet. Do not hand the goods over. Ask the shop to confirm the money, then try again.",
  changed: "This delivery has changed. Look at it again below.",
};
