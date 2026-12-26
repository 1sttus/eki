# Putting EKI online

EKI runs on Vercel for now and moves to Render later. The domain's DNS stays in Hostinger for both.

## 1. Database

EKI's database is the Supabase project `eki` in Frankfurt. Every file in `migrations` up to 0010 is applied there.

- **EKI uses Supabase as plain PostgreSQL.** Sign-in is Clerk, and Supabase's web API is shut out of every table. Leave it that way.
- **Connect through the shared pooler.** In Supabase, choose Connect and copy the string. Port 5432 (session mode) suits a server that stays on, and is required for `npm run db:migrate`. Port 6543 (transaction mode) suits serverless hosting.
- **`DATABASE_URL`** is that string with the database password. `npm run db:migrate` needs it, and sets `eki_app`'s password from `APP_DB_PASSWORD`, so give it the same value the host has. On Vercel, `DATABASE_URL` holds no password, because the app only ever logs in as `eki_app`.
- **The free plan** pauses a project that nobody uses for a week, holds 500 MB and keeps no downloadable backups. Move to a paid plan before real shops depend on it.

## 2. Hosting on Vercel

The Vercel project `eki` deploys every push to `main`. It runs in Frankfurt, beside the database.

- **Settings, all for Production only:** `BASE_DOMAIN`, `DATABASE_URL` (port 6543), `APP_DB_PASSWORD`, `TWO_STEP_SECRET`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`. Preview deployments get none, so they cannot reach live data.
- **After changing a setting, redeploy.** Vercel applies settings only to new deployments.
- **Vercel does not run migrations.** Run `npm run db:migrate` before pushing code that needs one.
- **The Hobby plan is for non-commercial use.** Move to Pro before real shops trade.

## 3. The domain

In Hostinger, `@` is an `A` record to `216.198.79.1`, and `*` is a `CNAME` to `a1bab0a25380d4f6.vercel-dns-017.com`. The `_vercel` records prove ownership to Vercel.

`eki.space` and `www.eki.space` show the same pages. In Vercel, either may redirect to the other.

**Until the wildcard certificate exists,** a shop's own address works only if it is added by hand. Without that, visitors see a security warning.

1. In the Vercel project's Domains, add `name.eki.space`. Vercel shows a `TXT` value.
2. In Hostinger, add that value as another `TXT` record named `_vercel`. Keep the ones already there.
3. In Vercel, choose Verify, then open the address and check for the padlock.
4. Add the name to `SHOP_SUBDOMAINS`, with commas between names, and redeploy. If a shop changes its address, do this again for the new one and keep the old one for its 90 days.

The six shops open in December 2026 were done this way. For every shop, present and future, get one wildcard certificate, in this order:

1. In Vercel's Domains page, add `eki.space` and choose Verify and claim. It was first registered there by another Vercel account.
2. Open it, choose DNS Records, then Set up Vercel DNS. Do not change the nameservers in Hostinger.
3. Only then, in Hostinger, add two `NS` records named `_acme-challenge`: `ns1.vercel-dns.com` and `ns2.vercel-dns.com`. Added before step 1, they would let the other account issue certificates for eki.space.
4. Issue `*.eki.space`, open a new shop's address to check it, then set `SHOP_SUBDOMAINS=yes` and redeploy.

## 4. Clerk, live

The live version for eki.space exists, with the same settings as the test one. These records are in Hostinger:

| Type | Name | Value |
| --- | --- | --- |
| CNAME | `clerk` | `frontend-api.clerk.services` |
| CNAME | `accounts` | `accounts.clerk.services` |
| CNAME | `clkmail` | `mail.bvco5t0al28n.clerk.services` |
| CNAME | `clk._domainkey` | `dkim1.bvco5t0al28n.clerk.services` |
| CNAME | `clk2._domainkey` | `dkim2.bvco5t0al28n.clerk.services` |

Clerk also asks for a `_dmarc` record. It is `v=DMARC1; p=reject`.

Before launch, in [Clerk](https://dashboard.clerk.com) with EKI and Production chosen:

1. In Domains, turn on Allowed subdomains and list only `app` and `admin`. Without this, any shop address may call sign-in.
2. In Attack protection, turn on bot sign-up protection.
3. Copy the live secret key (`sk_live_`) into Vercel as `CLERK_SECRET_KEY`, then redeploy.

Clerk emails the codes from eki.space. Order emails need Resend. See step 5.

## 5. Payments, order emails and the regular check

Everything here is off until its setting exists. Bank transfer and pay on delivery need none of it.

- **Paystack:** put the secret key in Vercel as `PAYSTACK_SECRET_KEY`. In Paystack's API settings, set the webhook to `https://app.eki.space/hooks/paystack`. If Paystack shows a separate webhook secret, add it as `PAYSTACK_WEBHOOK_SECRET`. A live key also needs `PAYSTACK_LIVE_CONFIRMED=yes`. Set that only after the steps in progress.md.
- **Resend:** verify eki.space in Resend, then add `RESEND_API_KEY` and, if wanted, `MAIL_FROM`.
- **The regular check:** Supabase calls `https://app.eki.space/hooks/check` every ten minutes, using `pg_cron` and `pg_net`. The job is named `eki-check`.

### The shopping assistant

On Vercel it needs no key, only credit in AI Gateway. Elsewhere set `AI_GATEWAY_API_KEY`. Questions are kept by the AI provider for 30 days. `ASSISTANT_DAILY` limits how many it answers in a day. `ASSISTANT_MODEL` changes the model.

## 6. Check before inviting anyone

- Sign up with a real address and enter the emailed code.
- Open a test shop and visit it from a phone.
- Enter a wrong password ten times on a spare account. Clerk should lock it for an hour.
- Check that the code arrives in Gmail and Yahoo, not in spam.
- Run `npm run admin:grant -- your@email` with the owner's `DATABASE_URL`, then sign in at `admin.eki.space` and turn on two-step sign-in.
- Turn on database backups and restore one into a spare database.

## 7. Moving to Render later

Before the move, change `render.yaml` to use Supabase: it still describes a database on Render. Use port 5432 in `DATABASE_URL`.

1. In [Render](https://dashboard.render.com), choose New, then Blueprint, and pick this repository. It reads `render.yaml` and creates a web service and a database. Both cost money each month, and Render shows the price first.
2. It asks for two Clerk keys. The app cannot sign anyone in without them, and changing the publishable key needs a new deploy.
3. Wait for the first deploy, then open `https://<service>.onrender.com/healthz`. It should say `ok`. Other pages answer "Not found" there, because EKI works by address.

The first deploy creates database roles. If it stops with "permission denied to create role", the database user lacks that right and Render support needs to grant it.

### Connect the domain

In Render, open the service's Settings, then Custom Domains, and add `eki.space` and `*.eki.space`. Render shows the exact values for your service. In Hostinger's DNS editor for eki.space, delete the `@` and `*` records and the two `_acme-challenge` `NS` records that point to Vercel, then add:

| Type | Name | Value |
| --- | --- | --- |
| A | `@` | `216.24.57.1` |
| CNAME | `*` | `<service>.onrender.com` |
| CNAME | `_acme-challenge` | `<service>.verify.renderdns.com` |
| CNAME | `_cf-custom-hostname` | `<service>.hostname.renderdns.com` |

Then choose Verify in Render. Keep any `MX` and `TXT` records you use for email.
