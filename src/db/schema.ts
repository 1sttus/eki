// Typed view of the tables in migrations/. The SQL files are the source of truth.
import { sql } from "drizzle-orm";
import { bigint, boolean, customType, date, integer, jsonb, pgSchema, pgTable, smallint, text, timestamp, uuid } from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });
const money = (name: string) => bigint(name, { mode: "number" });
/** Seven days from Monday. Null when closed. */
export type Hours = ([open: string, close: string] | null)[];
const when = (name: string) => timestamp(name, { withTimezone: true });

export const countries = pgTable("countries", {
  code: text().primaryKey(),
  name: text().notNull(),
  currency: text().notNull(),
  currencyDecimals: smallint("currency_decimals").notNull(),
  locale: text().notNull(),
  dialCode: text("dial_code").notNull(),
  timezone: text().notNull(),
  regionLabel: text("region_label").notNull(),
  active: boolean().notNull(),
});

export const categories = pgTable("categories", {
  key: text().primaryKey(),
  name: text().notNull(),
  suggestedTemplate: text("suggested_template").notNull(),
  sort: smallint().notNull(),
  active: boolean().notNull(),
});

/** The design vault: what sellers choose their shop's look from. */
export const designs = pgTable("designs", {
  key: text().primaryKey(),
  layout: text().notNull(),
  name: text().notNull(),
  about: text().notNull(),
  trades: text().array().notNull().default([]),
  style: jsonb().$type<Record<string, string>>().notNull().default({}),
  published: boolean().notNull().default(false),
  fresh: boolean().notNull().default(false),
  sort: smallint().notNull().default(100),
  createdAt: when("created_at").notNull().defaultNow(),
  updatedAt: when("updated_at").notNull().defaultNow(),
});

/** The kinds of thing sold on the market. Each belongs to one of the categories above. */
export const kinds = pgTable("kinds", {
  key: text().primaryKey(),
  name: text().notNull(),
  department: text().notNull(),
  sort: smallint().notNull(),
});

/** A shop's place on the market. It shows there only while approved and paid for. */
export const marketListings = pgTable("market_listings", {
  storeId: uuid("store_id").primaryKey(),
  askedAt: when("asked_at").notNull().defaultNow(),
  decidedAt: when("decided_at"),
  approved: boolean().notNull().default(false),
  paidUntil: date("paid_until"),
  paymentNote: text("payment_note").notNull().default(""),
  reason: text().notNull().default(""),
});

export const stores = pgTable("stores", {
  id: uuid().primaryKey(),
  name: text().notNull(),
  category: text().notNull(),
  /** What the owner calls their trade, when it is "other". */
  ownTrade: text("own_trade").notNull().default(""),
  /** What the shop mostly offers, when it is on èki's list. */
  mainKind: text("main_kind"),
  /** How a service shop mostly works. "day" is when only the day is agreed. */
  mainStyle: text("main_style").$type<"visit" | "project" | "shoot" | "day">(),
  country: text().notNull(),
  currency: text().notNull(),
  template: text().notNull(),
  setupStep: smallint("setup_step").notNull(),
  createdBy: uuid("created_by").notNull(),
  createdAt: when("created_at").notNull(),
  updatedAt: when("updated_at").notNull(),
  publishedAt: when("published_at"),
  suspendedAt: when("suspended_at"),
  suspendedReason: text("suspended_reason"),
  demo: boolean().notNull(),
});

export const storeProfiles = pgTable("store_profiles", {
  storeId: uuid("store_id").primaryKey(),
  description: text().notNull(),
  headline: text().notNull(),
  phone: text().notNull(),
  email: text().notNull(),
  address: text().notNull(),
  city: text().notNull(),
  region: text().notNull(),
  color: text().notNull(),
  logoId: uuid("logo_id"),
  coverId: uuid("cover_id"),
  announcement: text().notNull().default(""),
  delivery: text().notNull().default(""),
  returns: text().notNull().default(""),
  instagram: text().notNull().default(""),
  hours: jsonb().$type<Hours>(),
  seoTitle: text("seo_title").notNull().default(""),
  seoDescription: text("seo_description").notNull().default(""),
  updatedAt: when("updated_at").notNull(),
});

export const storeDomains = pgTable("store_domains", {
  id: uuid().primaryKey().defaultRandom(),
  storeId: uuid("store_id").notNull(),
  slug: text().notNull(),
  isPrimary: boolean("is_primary").notNull(),
  expiresAt: when("expires_at"),
});

export const storeMembers = pgTable("store_members", {
  storeId: uuid("store_id").notNull(),
  userId: uuid("user_id").notNull(),
  role: text().$type<import("@/modules/stores/permissions").Role>().notNull(),
});

export const assets = pgTable("assets", {
  id: uuid().primaryKey(),
  storeId: uuid("store_id").notNull(),
  kind: text().$type<"logo" | "product" | "cover" | "cutout">().notNull(),
  mime: text().notNull(),
  width: integer().notNull(),
  height: integer().notNull(),
  bytes: bytea().notNull(),
});

export const products = pgTable("products", {
  id: uuid().primaryKey(),
  storeId: uuid("store_id").notNull(),
  name: text().notNull(),
  description: text().notNull(),
  priceMinor: bigint("price_minor", { mode: "number" }).notNull(),
  wasPriceMinor: bigint("was_price_minor", { mode: "number" }),
  currency: text().notNull(),
  section: text().notNull().default(""),
  /** What the seller chose. Empty lets the database choose from the product's words. */
  kind: text(),
  /** What the seller called it, when nothing on the list fits. */
  ownKind: text("own_kind").notNull().default(""),
  shownKind: text("shown_kind"),
  /** Where a service is done. Empty for goods. */
  serviceAt: text("service_at").$type<import("@/modules/orders/ways").ServiceAt>(),
  /** How a service is ordered. Empty when only the day is agreed. */
  style: text().$type<import("@/modules/orders/ways").Style>(),
  minutes: smallint(),
  questions: text().array().notNull().default([]),
  featured: boolean().notNull().default(false),
  stock: integer(),
  hidden: boolean().notNull().default(false),
  tags: text().array().notNull().default([]),
  options: text().array().notNull().default([]),
  imageId: uuid("image_id"),
  createdAt: when("created_at").notNull().defaultNow(),
  updatedAt: when("updated_at").notNull().defaultNow(),
  deletedAt: when("deleted_at"),
});

export const productPhotos = pgTable("product_photos", {
  id: uuid().primaryKey(),
  storeId: uuid("store_id").notNull(),
  productId: uuid("product_id").notNull(),
  assetId: uuid("asset_id").notNull(),
  originalId: uuid("original_id"),
  cutoutId: uuid("cutout_id"),
  scene: text(),
  sort: smallint().notNull().default(0),
});

export const platformAdmins = pgTable("platform_admins", { userId: uuid("user_id").primaryKey() });

export const auditLog = pgTable("audit_log", {
  id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  at: when("at").notNull().defaultNow(),
  actorId: uuid("actor_id"),
  actorKind: text("actor_kind").$type<"store" | "admin" | "system">().notNull(),
  action: text().notNull(),
  storeId: uuid("store_id"),
  details: jsonb().$type<Record<string, unknown>>().notNull(),
});

export const users = pgSchema("accounts").table("user", {
  id: uuid().primaryKey(),
  name: text().notNull(),
  email: text().notNull(),
  phone: text(),
  createdAt: when("createdAt").notNull(),
});

export const storeSettings = pgTable("store_settings", {
  storeId: uuid("store_id").primaryKey(),
  lowStock: integer("low_stock").notNull(),
  pickup: boolean().notNull(),
  pickupNote: text("pickup_note").notNull(),
  customerRider: boolean("customer_rider").notNull(),
  payTransfer: boolean("pay_transfer").notNull(),
  payOnDelivery: boolean("pay_on_delivery").notNull(),
  payOnline: boolean("pay_online").notNull(),
  bankName: text("bank_name").notNull(),
  bankAccountNumber: text("bank_account_number").notNull(),
  bankAccountName: text("bank_account_name").notNull(),
  paystackSubaccount: text("paystack_subaccount"),
  payoutBank: text("payout_bank").notNull(),
  payoutName: text("payout_name").notNull(),
  payoutLast4: text("payout_last4").notNull(),
  emailOrders: boolean("email_orders").notNull(),
  emailCustomers: boolean("email_customers").notNull(),
  chairs: smallint().notNull(),
  slotMinutes: smallint("slot_minutes").notNull(),
  noticeMinutes: smallint("notice_minutes").notNull(),
  bookDays: smallint("book_days").notNull(),
  instant: boolean().notNull(),
  walkIns: boolean("walk_ins").notNull(),
  lineShutOn: date("line_shut_on"),
  visitFeeMinor: money("visit_fee_minor"),
  visitPlaces: text("visit_places").notNull(),
  visitTravelMinutes: smallint("visit_travel_minutes").notNull(),
  diarySavedAt: when("diary_saved_at"),
  updatedAt: when("updated_at").notNull(),
});

export const productVariants = pgTable("product_variants", {
  id: uuid().primaryKey(),
  storeId: uuid("store_id").notNull(),
  productId: uuid("product_id").notNull(),
  choices: text().array().notNull(),
  priceMinor: money("price_minor"),
  stock: integer(),
  /** A package: how long, by when, with how many changes. No number of changes means as many as it takes. */
  minutes: smallint(),
  days: smallint(),
  revisions: smallint(),
  photos: smallint(),
  includes: text().array().notNull().default([]),
  sort: smallint().notNull().default(0),
  removedAt: when("removed_at"),
});

export const customers = pgTable("customers", {
  id: uuid().primaryKey(),
  storeId: uuid("store_id").notNull(),
  name: text().notNull(),
  phone: text().notNull(),
  phoneKey: text("phone_key"),
  email: text().notNull(),
  note: text().notNull(),
  createdAt: when("created_at").notNull(),
});

export const deliveryAreas = pgTable("delivery_areas", {
  id: uuid().primaryKey(),
  storeId: uuid("store_id").notNull(),
  name: text().notNull(),
  feeMinor: money("fee_minor").notNull(),
  note: text().notNull().default(""),
  sort: smallint().notNull().default(0),
});

export const discounts = pgTable("discounts", {
  id: uuid().primaryKey(),
  storeId: uuid("store_id").notNull(),
  code: text().notNull(),
  kind: text().$type<"percent" | "amount">().notNull(),
  value: money("value").notNull(),
  minMinor: money("min_minor").notNull().default(0),
  startsAt: when("starts_at").notNull().defaultNow(),
  endsAt: when("ends_at"),
  maxUses: integer("max_uses"),
  uses: integer().notNull().default(0),
  active: boolean().notNull().default(true),
  createdAt: when("created_at").notNull().defaultNow(),
});

export const orders = pgTable("orders", {
  id: uuid().primaryKey(),
  storeId: uuid("store_id").notNull(),
  // Both filled in by the database.
  number: integer().notNull().default(0),
  customerId: uuid("customer_id"),
  key: text().notNull(),
  attempt: uuid().notNull(),
  status: text().$type<import("@/modules/orders/workflow").Status>().notNull(),
  payment: text().$type<"unpaid" | "claimed" | "paid">().notNull().default("unpaid"),
  method: text().$type<import("@/modules/orders/workflow").Method>().notNull(),
  name: text().notNull(),
  phone: text().notNull(),
  email: text().notNull().default(""),
  pickup: boolean().notNull(),
  area: text().notNull().default(""),
  address: text().notNull().default(""),
  note: text().notNull().default(""),
  currency: text().notNull(),
  subtotalMinor: money("subtotal_minor").notNull(),
  discountMinor: money("discount_minor").notNull().default(0),
  discountId: uuid("discount_id"),
  discountCode: text("discount_code"),
  deliveryMinor: money("delivery_minor").notNull().default(0),
  totalMinor: money("total_minor").notNull(),
  refundedMinor: money("refunded_minor").notNull().default(0),
  holding: boolean().notNull().default(true),
  holdUntil: when("hold_until"),
  placedAt: when("placed_at").notNull().defaultNow(),
  paidAt: when("paid_at"),
  closedAt: when("closed_at"),
  cancelReason: text("cancel_reason").notNull().default(""),
  visitor: text(),
  buyerId: uuid("buyer_id"),
  source: text().$type<"online" | "counter">().notNull().default("online"),
  riderBy: text("rider_by").$type<"shop" | "customer">(),
  riderName: text("rider_name").notNull().default(""),
  riderPhone: text("rider_phone").notNull().default(""),
  declined: boolean().notNull().default(false),
  /** Set when the order is a booking: every line is a service. */
  doneAt: text("done_at").$type<import("@/modules/orders/ways").DoneAt>(),
  bookedFor: date("booked_for"),
  bookedTime: text("booked_time").notNull().default(""),
  style: text().$type<import("@/modules/orders/ways").Style>(),
  startsAt: when("starts_at"),
  lineAt: when("line_at"),
  minutes: smallint(),
  travelMinutes: smallint("travel_minutes").notNull().default(0),
  comingMinutes: smallint("coming_minutes"),
  /** Given by the database. */
  chair: smallint(),
  arrivedAt: when("arrived_at"),
  startedAt: when("started_at"),
  finishedAt: when("finished_at"),
  brief: jsonb().$type<{ q: string; a: string }[]>().notNull().default([]),
  days: smallint(),
  revisions: smallint(),
  revisionsUsed: smallint("revisions_used").notNull().default(0),
  photos: smallint(),
  dueAt: when("due_at"),
  deliveredAt: when("delivered_at"),
});

export const orderLines = pgTable("order_lines", {
  id: uuid().primaryKey().defaultRandom(),
  storeId: uuid("store_id").notNull(),
  orderId: uuid("order_id").notNull(),
  productId: uuid("product_id").notNull(),
  variantId: uuid("variant_id"),
  name: text().notNull(),
  choices: text().notNull().default(""),
  priceMinor: money("price_minor").notNull(),
  quantity: integer().notNull(),
  includes: text().array().notNull().default([]),
});

export const daysOff = pgTable("days_off", { storeId: uuid("store_id").notNull(), day: date().notNull() });

export const orderMessages = pgTable("order_messages", {
  id: uuid().primaryKey().defaultRandom(),
  storeId: uuid("store_id").notNull(),
  orderId: uuid("order_id").notNull(),
  at: when("at").notNull().default(sql`clock_timestamp()`),
  sender: text().$type<"customer" | "shop">().notNull(),
  actorId: uuid("actor_id"),
  kind: text().$type<"note" | "delivery" | "revision">().notNull().default("note"),
  body: text().notNull().default(""),
  link: text().notNull().default(""),
});

export const orderFiles = pgTable("order_files", {
  id: uuid().primaryKey().defaultRandom(),
  storeId: uuid("store_id").notNull(),
  orderId: uuid("order_id").notNull(),
  messageId: uuid("message_id"),
  at: when("at").notNull().default(sql`clock_timestamp()`),
  sender: text().$type<"customer" | "shop">().notNull(),
  name: text().notNull(),
  mime: text().notNull(),
  size: integer().notNull(),
  bytes: bytea().notNull(),
  preview: bytea(),
  picked: boolean().notNull().default(false),
});

export const orderEvents = pgTable("order_events", {
  id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  storeId: uuid("store_id").notNull(),
  orderId: uuid("order_id").notNull(),
  at: when("at").notNull().defaultNow(),
  what: text().notNull(),
  actorId: uuid("actor_id"),
  note: text().notNull().default(""),
});

export const stockMoves = pgTable("stock_moves", {
  id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  storeId: uuid("store_id").notNull(),
  productId: uuid("product_id").notNull(),
  variantId: uuid("variant_id"),
  at: when("at").notNull().defaultNow(),
  why: text().$type<"order" | "returned" | "set">().notNull(),
  change: integer().notNull(),
  after: integer().notNull(),
  orderId: uuid("order_id"),
  actorId: uuid("actor_id"),
});

export const payments = pgTable("payments", {
  id: uuid().primaryKey(),
  storeId: uuid("store_id").notNull(),
  orderId: uuid("order_id").notNull(),
  provider: text().$type<"paystack" | "transfer" | "cash" | "card">().notNull(),
  reference: text().notNull(),
  amountMinor: money("amount_minor").notNull(),
  currency: text().notNull(),
  status: text().$type<"started" | "paid" | "failed" | "review">().notNull().default("started"),
  url: text(),
  providerId: text("provider_id"),
  channel: text(),
  feeMinor: money("fee_minor"),
  problem: text().notNull().default(""),
  confirmedBy: uuid("confirmed_by"),
  createdAt: when("created_at").notNull().defaultNow(),
  checkedAt: when("checked_at"),
  paidAt: when("paid_at"),
});

export const refunds = pgTable("refunds", {
  id: uuid().primaryKey(),
  storeId: uuid("store_id").notNull(),
  orderId: uuid("order_id").notNull(),
  paymentId: uuid("payment_id").notNull(),
  provider: text().$type<"paystack" | "manual">().notNull(),
  reference: text().notNull(),
  amountMinor: money("amount_minor").notNull(),
  status: text().$type<"pending" | "done" | "failed" | "attention">().notNull().default("pending"),
  reason: text().notNull().default(""),
  actorId: uuid("actor_id").notNull(),
  createdAt: when("created_at").notNull().defaultNow(),
});

/** A customer asks for their money back, and the shop answers. */
export const refundRequests = pgTable("refund_requests", {
  id: uuid().primaryKey().defaultRandom(),
  storeId: uuid("store_id").notNull(),
  orderId: uuid("order_id").notNull(),
  reason: text().notNull(),
  status: text().$type<"open" | "refunded" | "declined">().notNull().default("open"),
  answer: text().notNull().default(""),
  askedAt: when("asked_at").notNull().defaultNow(),
  decidedAt: when("decided_at"),
  actorId: uuid("actor_id"),
});

/** People who deliver. A shop or a customer may read only some of these columns, so never select the whole row for them. */
export const couriers = pgTable("couriers", {
  id: uuid().primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  country: text().notNull().default("NG"),
  name: text().notNull(),
  phone: text().notNull(),
  vehicle: text().$type<import("@/modules/delivery/words").Vehicle>().notNull(),
  plate: text().notNull().default(""),
  region: text().notNull(),
  areas: text().notNull(),
  about: text().notNull().default(""),
  available: boolean().notNull().default(true),
  status: text().$type<"waiting" | "approved" | "refused">().notNull().default("waiting"),
  reason: text().notNull().default(""),
  agreedAt: when("agreed_at").notNull().defaultNow(),
  askedAt: when("asked_at").notNull().defaultNow(),
  decidedAt: when("decided_at"),
});
export const deliveryJobs = pgTable("delivery_jobs", {
  id: uuid().primaryKey().defaultRandom(),
  storeId: uuid("store_id").notNull(),
  orderId: uuid("order_id").notNull(),
  courierId: uuid("courier_id").notNull(),
  askedBy: text("asked_by").$type<"shop" | "customer">().notNull(),
  feeMinor: money("fee_minor").notNull(),
  dropoff: text().notNull().default(""),
  note: text().notNull().default(""),
  status: text().$type<import("@/modules/delivery/words").JobStatus>().notNull().default("asked"),
  riderName: text("rider_name").notNull().default(""),
  riderPhone: text("rider_phone").notNull().default(""),
  riderVehicle: text("rider_vehicle").$type<import("@/modules/delivery/words").Vehicle | "">().notNull().default(""),
  riderPlate: text("rider_plate").notNull().default(""),
  askedAt: when("asked_at").notNull().defaultNow(),
  answeredAt: when("answered_at"),
  collectedAt: when("collected_at"),
  closedAt: when("closed_at"),
});

export const mails = pgTable("mails", {
  id: uuid().primaryKey().defaultRandom(),
  storeId: uuid("store_id"),
  orderId: uuid("order_id"),
  once: text(),
  toAddress: text("to_address").notNull(),
  fromName: text("from_name").notNull().default(""),
  replyTo: text("reply_to").notNull().default(""),
  subject: text().notNull(),
  lines: text().array().notNull(),
  linkText: text("link_text"),
  linkUrl: text("link_url"),
  status: text().$type<"waiting" | "sent" | "failed">().notNull().default("waiting"),
  tries: integer().notNull().default(0),
  nextAt: when("next_at").notNull().defaultNow(),
  problem: text().notNull().default(""),
  providerId: text("provider_id"),
  createdAt: when("created_at").notNull().defaultNow(),
  sentAt: when("sent_at"),
});

export const chores = pgTable("chores", { name: text().primaryKey(), lastAt: when("last_at").notNull() });

export const paymentMessages = pgTable("payment_messages", {
  id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  digest: text().notNull(),
  event: text().notNull(),
  reference: text().notNull(),
  receivedAt: when("at").notNull().defaultNow(),
  handledAt: when("handled_at"),
});

export const notices = pgTable("notices", {
  id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  storeId: uuid("store_id").notNull(),
  at: when("at").notNull().defaultNow(),
  kind: text().$type<"order" | "payment" | "stock" | "problem">().notNull(),
  text: text().notNull(),
  orderId: uuid("order_id"),
  productId: uuid("product_id"),
  readAt: when("read_at"),
});

export const storeInvites = pgTable("store_invites", {
  id: uuid().primaryKey(),
  storeId: uuid("store_id").notNull(),
  email: text().notNull(),
  role: text().$type<Exclude<import("@/modules/stores/permissions").Role, "owner">>().notNull(),
  tokenHash: text("token_hash").notNull(),
  invitedBy: uuid("invited_by").notNull(),
  createdAt: when("created_at").notNull().defaultNow(),
  expiresAt: when("expires_at").notNull().defaultNow(),
  acceptedAt: when("accepted_at"),
});
