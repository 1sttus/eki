// Typed view of the tables in migrations/. The SQL files are the source of truth.
import { bigint, boolean, customType, integer, jsonb, pgSchema, pgTable, smallint, text, timestamp, uuid } from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });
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

export const stores = pgTable("stores", {
  id: uuid().primaryKey(),
  name: text().notNull(),
  category: text().notNull(),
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
  featured: boolean().notNull().default(false),
  stock: integer(),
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
