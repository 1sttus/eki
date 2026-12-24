export const roles = ["owner", "administrator", "sales_manager", "inventory_manager", "order_manager"] as const;
export type Role = (typeof roles)[number];
export const roleNames: Record<Role, string> = { owner: "Owner", administrator: "Administrator", sales_manager: "Sales manager", inventory_manager: "Inventory manager", order_manager: "Order manager" };
export const roleDoes: Record<Exclude<Role, "owner">, string> = {
  administrator: "Everything except the bank account and closing the shop.",
  sales_manager: "Orders, customers and discounts.",
  inventory_manager: "Products and stock. Sees orders without customers' contact details.",
  order_manager: "Orders and the contact details on them.",
};

const managers = ["owner", "administrator"] as const;
const allowed = {
  "store.view": roles,
  "store.edit": managers,
  "store.publish": managers,
  "store.close": ["owner"],
  "bank.edit": ["owner"],
  "team.edit": managers,
  "discounts.edit": ["owner", "administrator", "sales_manager"],
  "products.edit": ["owner", "administrator", "inventory_manager"],
  "orders.edit": ["owner", "administrator", "sales_manager", "order_manager"],
  "orders.contacts": ["owner", "administrator", "sales_manager", "order_manager"],
  "refunds.make": managers,
  "customers.view": ["owner", "administrator", "sales_manager"],
} as const satisfies Record<string, readonly Role[]>;
export type Permission = keyof typeof allowed;

export const can = (role: Role, permission: Permission) => (allowed[permission] as readonly Role[]).includes(role);
