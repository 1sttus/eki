# Progress

A feature is marked done only when it works end to end and a test covers it.

| Phase | State |
| --- | --- |
| 1. Foundation | Built and tested locally. Not online yet |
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
- Three designs, logo upload with a suggested colour, and basic products with photos
- Public shop pages, preview, opening and closing a shop
- Keeping shops apart, at the page, database and key level
- Administration: totals, search, suspend and reinstate, activity log, compulsory two-step sign-in with backup codes

**Not tested**
- An email landing in a real inbox. The tests use Clerk's test addresses, which send nothing
- The app talking to Supabase. The database is set up there and passed the shop separation checks, but the app has only run against a local PostgreSQL
- Clerk's live version, its DNS records, its bot check and its lock after repeated tries
- Hosting (no host is chosen), the live domain and its certificates
- Behaviour under heavy traffic

**Known limits**
- Shops show products but cannot take orders. That is Phase 3
- Staff roles are enforced, but there is no screen to invite staff. That is Phase 3
- Three of the six planned designs exist. The rest come in Phase 2
- Photos are stored in the database until object storage is set up
- Clerk's test instance allows 100 accounts and shows a warning in the browser console. The live one does neither
- There is no background worker yet. Nothing in Phase 1 needs one
- Categories and countries are data, but have no administration screen
