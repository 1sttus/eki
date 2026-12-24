# Progress

A feature is marked done only when it works end to end and a test covers it.

| Phase | State |
| --- | --- |
| 1. Foundation | Live. Shop addresses wait for the wildcard certificate |
| 2. Storefront engine | Built and tested |
| 3. Business management and checkout | Not started |
| 4. Subscriptions | Not started |
| 5. Marketplace, part one | Not started |
| 6. Marketplace, part two | Not started |
| 7. Dispatch | Not started |
| 8. Adverts | Not started |
| 9. 3D mall | Not started |

Phases 1 to 5 make the first release.

## Phase 1: Foundation

**Works and tested**
- Accounts through Clerk: sign-up, email confirmation by code, sign-in, an extra code on a new device, sign-out, password reset. Tested against Clerk's real test instance
- Setup in eight steps (the account, then seven steps for the shop) that saves progress and can be resumed
- Shop addresses: live availability check, reserved names, and a 90-day redirect after a change
- Six designs (Glow, Lounge, Gallery, Atelier, Counter, Aisle), logo upload with a suggested colour, and basic products with photos
- Public shop pages, preview, opening and closing a shop
- Keeping shops apart, at the page, database and key level
- Administration: totals, search, suspend and reinstate, activity log, compulsory two-step sign-in with backup codes

**Live and checked:** the app runs on Vercel in Frankfurt, reaches the Supabase database, and serves eki.space over HTTPS.

## Phase 2: Storefront engine

**Works and tested**
- Shops with their own header, search, sections, sorting, product pages and footer, in six designs
- Several photos for each product, old prices with the saving, stock warnings, and products shown first
- A bag that sends one order message to the seller on WhatsApp, or by email when there is no phone number
- Photo studio: cuts the product out of its background, evens out the light and sets it in one of six scenes. The seller's own photo is kept
- Visual editor: design, colour, cover photo and words, with a live preview. Nothing changes for visitors until it is saved
- Labelled sample goods in the preview of a shop with no products. Visitors never see them
- Product details for search engines and link previews

**Not tested**
- The photo studio on a wide range of real product photos. Thin, see-through and shiny things are the hardest to cut out
- An email landing in a real inbox. The tests use Clerk's test addresses, which send nothing
- Shop addresses on the live site, which need a wildcard certificate. See step 3 in deployment.md
- Clerk's bot check and its lock after repeated tries
- Behaviour under heavy traffic

**Known limits**
- An order is a message to the seller. Nothing is recorded in EKI and no money is taken until checkout exists in Phase 3
- Products have no sizes or colours to choose from yet. That is Phase 3
- A shop page shows up to 200 products
- The studio takes 60 new photos a day for each shop, and works on one photo at a time on each server
- Staff roles are enforced, but there is no screen to invite staff. That is Phase 3
- Uploads are limited to 4 MB because Vercel refuses more than 4.5 MB. The browser shrinks larger photos first
- Photos are stored in the database until object storage is set up
- Clerk's test instance allows 100 accounts and shows a warning in the browser console. The live one does neither
- There is no background worker yet. Nothing in Phase 1 needs one
- Categories and countries are data, but have no administration screen
