# How EKI is built

One Next.js application and one PostgreSQL database.

## Hosts

`src/proxy.ts` reads the Host header and sends each request to one folder of pages. A page in one folder cannot be reached from another host.

| Host | Folder |
| --- | --- |
| `eki.store` | `src/app/site` |
| `app.eki.store` | `src/app/app` |
| `admin.eki.store` | `src/app/admin` |
| `<shop>.eki.store` | `src/app/shop/[slug]` |

The base domain is the `BASE_DOMAIN` setting. The database stores only the shop's part of the address, so the domain can change without touching data.

## Modules

`src/modules` holds the rules, and `src/app` holds pages that call them.

| Module | Owns |
| --- | --- |
| `accounts` | Sign-up, sign-in, email, two-step sign-in |
| `stores` | Shops, addresses, roles, setup steps, products |
| `storefront` | What visitors see, and the three designs |
| `media` | Photo checks, resizing and storage |
| `administration` | Platform staff tools |

## Keeping shops apart

Three layers, each enough to stop a simple mistake in the others:

1. **The gate.** Every shop page and action calls `requireStore(id, permission)`, which looks up membership in the database each time. Outsiders get "not found".
2. **The database.** `asStore(id, work)` switches to the `eki_tenant` role and sets the current shop for one transaction. Row-level security hides every other shop's rows, even if a query forgets its filter.
3. **The keys.** Foreign keys include the shop, so a product cannot point at another shop's photo.

The app logs in as `eki_app`, which can read nothing until it takes one of these roles:

| Role | Can reach |
| --- | --- |
| `eki_auth` | Sign-in tables only |
| `eki_account` | The signed-in person's own memberships and shops |
| `eki_tenant` | One shop. Cannot lift a suspension |
| `eki_public` | Open shops, public columns |
| `eki_admin` | Reads shops, people and activity. Changes suspension only |

**When adding a table with a `store_id`:** enable and force row-level security, add the `tenant` policy, grant only what is needed, and add it to `tenantTables` in `tests/isolation.test.ts`. One test fails if row-level security is missing.

## Money

Whole numbers of the smallest unit (kobo) with a currency code. Currency, decimals and number format come from the `countries` table.

## Photos

Every upload is decoded, resized and saved again as WebP, which removes location data and anything hidden in the file. Photos are stored in PostgreSQL for now, behind `src/modules/media`. Move them to object storage before the first few hundred shops.
