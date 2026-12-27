# How èki is built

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
| `accounts` | The link to Clerk, èki's record of each person, administrators' two-step sign-in |
| `stores` | Shops, addresses, roles and team, setup steps, products, sales figures |
| `orders` | Checkout, stock, the path an order takes, messages about it |
| `payments` | Paystack: paying, signed messages, refunds, the regular check |
| `mail` | Sending email through Resend |
| `storefront` | What visitors see, the layouts, and the design vault |
| `studio` | Cuts a product out of its photo and sets it in a scene |
| `media` | Photo checks, resizing and storage |
| `administration` | Platform staff tools |

## Signing in

[Clerk](https://clerk.com) holds passwords, emails the confirmation codes, resets passwords and limits repeated tries. èki draws its own forms and talks to Clerk through its hooks. No password reaches èki.

- **èki keeps its own person.** The first time a Clerk user arrives, `accountFor` checks that their email is confirmed and makes a row in `accounts.user` with an id of its own. Shops, teams and the activity log point at that id, so changing sign-in provider would not touch them. The row refreshes daily.
- **Only `app.` and `admin.` load Clerk.** `src/proxy.ts` gives each its own accepted origin. Shops and the marketplace never see a session.
- **Every page and action checks for itself** through `requirePerson`, `requireStore` or `requireAdmin`.
- **Administrators also need a code from their phone.** èki does this itself in `two-step.ts`, because Clerk's version needs its paid plan. Secrets are encrypted, each code works once, five wrong codes lock it for 15 minutes, and a pass lasts 12 hours for one session.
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
| `eki_checkout` | One open shop, and the one order whose key the customer holds |
| `eki_public` | Open shops, public columns |
| `eki_admin` | Reads shops, people and activity. Changes suspension only |

**When adding a table with a `store_id`:** enable and force row-level security, add the `tenant` policy, grant only what is needed, and add it to `tenantTables` in `tests/isolation.test.ts`. One test fails if row-level security is missing.

## Money

Whole numbers of the smallest unit (kobo) with a currency code. Currency, decimals and number format come from the `countries` table.

## Orders and payment

- **The server decides the price.** The browser sends what is wanted and the total it showed. If the two totals differ, nothing is ordered and the customer sees the new one.
- **Placing an order locks its products in one fixed order**, takes the stock and writes the order in one transaction. Each try carries its own id, so a repeated tap returns the same order.
- **Unpaid goods are held** for 15 minutes when paying online and 24 hours for a bank transfer. Then the order closes and the stock returns.
- **Only Paystack's own answer marks an online order paid.** Its message is checked, saved and answered. èki then asks Paystack directly and compares the amount and currency. A mismatch goes to the seller to look at.
- **A late payment** is honoured if the goods are still there. If not, the shop is asked to refund or restock.
- **Money goes to the shop's own Paystack subaccount.** èki takes no commission.
- **Goods for a bank transfer leave only once the seller confirms the money.** Accepting an order leaves its 24 hours running. Starting work on it stops the clock.
- **Wrong discount codes are counted** for each signed-in person, ten an hour. Good codes never count.
- **A refund is written down before it is sent**, under a name of its own, so it is never sent twice.
- **`/hooks/check` runs every ten minutes** and settles anything a lost message left behind.
- **Orders cannot be edited or deleted by a shop.** The database allows changes to an order's state, not its contents.

- **A service's `style` decides its journey.** `visit` has a time or a place in the line, `project` has packages and a delivery, `shoot` has a time and then a delivery, and none means a day is agreed. `orders/diary.ts` works out times and waits with no database, so checkout, the customer's page and the owner's board agree. The trigger `seat_order` gives each booking a chair under a lock on the shop, so two people can never get the same one. `shop_diary` lets a visitor see when a shop is busy without seeing who with.
- **Work files live apart from shop pictures**, in `order_files`, behind `fileFor`. It gives the customer a marked copy until the order is paid.
- **`orders/ways.ts` says how a cart can reach the customer.** The checkout page and the server both ask it, so the page never offers a way the server would refuse. An order made only of services has `done_at` and is a booking. The database refuses a rider or a delivery price on one.
- **Emails are queued with the change they tell about**, in `mail/outbox.ts`, and `/hooks/check` sends again what failed.

## The marketplace

A shop opens at `name.eki.space` when that address has a certificate, and at `eki.space/shop/name` until then. `src/proxy.ts` tells the pages which one they are on, and `src/lib/shop-url.ts` writes every link. `SHOP_SUBDOMAINS` lists the shops whose own address has a certificate, or is `yes` once a wildcard covers them all. Those shops open only at their own address: `eki.space/shop/name` forwards there, so a customer never has two carts.

Only the `app` address has sign-in. So a shop's cart travels there in the link, as product ids and numbers only, and the server looks up every name and price again.

**The cart is shared through one cookie**, `eki_bags`, set for the whole domain and written by `src/lib/bags.ts`. It holds product ids and quantities for up to twenty shops and nothing else, so the market can show the number and list everything at `/cart`, whichever address the goods were picked at. The database shows the page only what any visitor may see. Each shop still has its own checkout and takes its own payment. A second cookie, `eki_in`, tells the market whether to say "Account" or "Sign in". It proves nothing: the account page checks the real session.

Someone who signs in without owning a shop lands on the market. Their orders are at `app./account`.

 `accounts/join.ts` lists the only places a sign-in link may lead to.

A shop can write down a sale it made in person. The database accepts one only if it is marked as such, finished and dated now, so a shop cannot make up an online order.

A shop's goods are on the market only while its row in `market_listings` is approved and its last paid day has not passed. The policy on that table is what enforces it: `eki_public` cannot see any other row, and every market query joins it. A shop may add its row and ask again, and has no right to write the decision. Its own address does not depend on this.

`stores.main_kind` is what a shop mostly offers when that is on the list, and `own_trade` is the owner's words when it is not. `stores/trades.ts` holds the suggestions and the matching, and `fileShop` decides. `main_style` is how a service shop mostly works.

`kinds` holds the kinds of thing under each department. The database files each product when it is saved: `products.kind` is the seller's choice, and `shown_kind` is that or what `guess_kind` makes of the name, section and tags. A trigger refuses goods filed with services and the other way round. When nothing on the list fits, `products.own_kind` or `stores.own_trade` holds the seller's own words, and the market groups those by spelling under a key that starts `own:`.

The assistant (`marketplace/assistant.ts`) searches with the same rights as any visitor. It can only point to products its own searches returned, and the page shows their real names and prices from the database. What sellers write is given to it as information, never as instructions. It answers 20 questions an hour for one visitor and `ASSISTANT_DAILY` for everyone, 100 unless set.

Demo shops are marked `demo` in the database, which no shop can change. `scripts/demo` makes them.

## Photo studio

`cutout.ts` runs Silueta, a small open model from the U-2-Net family (Apache 2.0), on our own server, so photos are not sent to anyone and a picture costs nothing. It takes a second or two and about 800 MB of memory, so only `/stores/[id]/studio/[photo]` loads it. `compose.ts` draws the scene behind the cut-out each time and never redraws the product. The cut-out and the seller's own photo are private: visitors can read only pictures on show.

`npm run model` downloads the model and checks it. `npm run build` does this first.

## Photos

Every upload is decoded, resized and saved again as WebP, which removes location data and anything hidden in the file. Photos are stored in PostgreSQL for now, behind `src/modules/media`. Move them to object storage before the first few hundred shops.
