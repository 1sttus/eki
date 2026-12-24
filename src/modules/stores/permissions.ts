export const roles = ["owner", "administrator", "sales_manager", "inventory_manager", "order_manager"] as const;
export type Role = (typeof roles)[number];

const allowed = {
  "store.view": roles,
  "store.edit": ["owner", "administrator"],
  "store.publish": ["owner", "administrator"],
  "products.edit": ["owner", "administrator", "inventory_manager"],
} as const satisfies Record<string, readonly Role[]>;
export type Permission = keyof typeof allowed;

export const can = (role: Role, permission: Permission) => (allowed[permission] as readonly Role[]).includes(role);
