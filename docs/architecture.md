# How EKI is built

One Next.js application and one PostgreSQL database.

## Hosts

`src/proxy.ts` reads the Host header and sends each request to one folder of pages. A page in one folder cannot be reached from another host.

| Host | Folder |
| --- | --- |
| `eki.space` | `src/app/site` |
| `app.eki.space` | `src/app/app` |
| `admin.eki.space` | `src/app/admin` |
| `<shop>.eki.space` | `src/app/shop/[slug]` |

The base domain is the `BASE_DOMAIN` setting. The database stores only the shop's part of the address, so the domain can change without touching data.

## Modules

`src/modules` holds the rules, and `src/app` holds pages that call them.

| Module | Owns |
| --- | --- |
| `accounts` | The link to Clerk, EKI's record of each person, administrators' two-step sign-in |
| `stores` | Shops, addresses, roles, setup steps, products |
| `storefront` | What visitors see, and the six designs |
| `studio` | Cuts a product out of its photo and sets it in a scene |
| `media` | Photo checks, resizing and storage |
| `administration` | Platform staff tools |

## Signing in

[Clerk](https://clerk.com) holds passwords, emails the confirmation codes, resets passwords and limits repeated tries. EKI draws its own forms and talks to Clerk through its hooks. No password reaches EKI.

- **EKI keeps its own person.** The first time a Clerk user arrives, `accountFor` checks that their email is confirmed and makes a row in `accounts.user` with an id of its own. Shops, teams and the activity log point at that id, so changing sign-in provider would not touch them. The row refreshes daily.
- **Only `app.` and `admin.` load Clerk.** `src/proxy.ts` gives each its own accepted origin. Shops and the marketplace never see a session.
- **Every page and action checks for itself** through `requirePerson`, `requireStore` or `requireAdmin`.
- **Administrators also need a code from their phone.** EKI does this itself in `two-step.ts`, because Clerk's version needs its paid plan. Secrets are encrypted, each code works once, five wrong codes lock it for 15 minutes, and a pass lasts 12 hours for one session.
- **Sign-up says when an email is already taken.** Clerk limits how fast anyone can test addresses this way. Sign-in and password reset do not say.

## Keeping shops apart

Three layers, each enough to stop a simple mistake in the others:

1. **The gate.** Every shop page and action calls `requireStore(id, permission)`, which looks up membership in the database each time. Outsiders get "not found".
2. **The database.** `asStore(id, work)` switches to the `eki_tenant` role and sets the current shop for one transaction. Row-level security hides every other shop's rows, even if a query forgets its filter.
3. **The keys.** Foreign keys include the shop, so a product cannot point at another shop's photo.

The app logs in as `eki_app`, which can read nothing until it takes one of these roles:

| Role | Can reach |
| --- | --- |
| `eki_auth` | People and administrators' two-step records |
| `eki_account` | The signed-in person's own memberships and shops |
| `eki_tenant` | One shop. Cannot lift a suspension |
| `eki_public` | Open shops, public columns |
| `eki_admin` | Reads shops, people and activity. Changes suspension only |

**When adding a table with a `store_id`:** enable and force row-level security, add the `tenant` policy, grant only what is needed, and add it to `tenantTables` in `tests/isolation.test.ts`. One test fails if row-level security is missing.

## Money

Whole numbers of the smallest unit (kobo) with a currency code. Currency, decimals and number format come from the `countries` table.

## Photo studio

`cutout.ts` runs Silueta, a small open model from the U-2-Net family (Apache 2.0), on our own server, so photos are not sent to anyone and a picture costs nothing. It takes a second or two and about 800 MB of memory, so only `/stores/[id]/studio/[photo]` loads it. `compose.ts` draws the scene behind the cut-out each time and never redraws the product. The cut-out and the seller's own photo are private: visitors can read only pictures on show.

`npm run model` downloads the model and checks it. `npm run build` does this first.

## Photos

Every upload is decoded, resized and saved again as WebP, which removes location data and anything hidden in the file. Photos are stored in PostgreSQL for now, behind `src/modules/media`. Move them to object storage before the first few hundred shops.
