# Progress

A feature is marked done only when it works end to end and a test covers it.

| Phase | State |
| --- | --- |
| 1. Foundation | Built and tested. Landing page live at eki.space. Sign-in waits for Clerk's live key |
| 2. Storefront engine | Not started |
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

**Not tested**
- An email landing in a real inbox. The tests use Clerk's test addresses, which send nothing
- Signing up on the live site, which needs Clerk's live secret key in Vercel
- Shop addresses on the live site, which need a wildcard certificate. See step 3 in deployment.md
- Clerk's bot check and its lock after repeated tries
- Behaviour under heavy traffic

**Known limits**
- Shops show products but cannot take orders. That is Phase 3
- Staff roles are enforced, but there is no screen to invite staff. That is Phase 3
- The visual editor and separate cover photos come in Phase 2. Glow opens on the first product photo until then
- Order buttons open WhatsApp (or email) with the product and price written in. Nothing is recorded in EKI until checkout exists in Phase 3
- Uploads are limited to 4 MB because Vercel refuses more than 4.5 MB. The browser shrinks larger photos first
- Photos are stored in the database until object storage is set up
- Clerk's test instance allows 100 accounts and shows a warning in the browser console. The live one does neither
- There is no background worker yet. Nothing in Phase 1 needs one
- Categories and countries are data, but have no administration screen
