# Putting EKI online

None of this has been done yet. Each step names what to check.

## 1. Domain

Confirm that eki.space is registered in your Hostinger account and shows as active.

## Database

EKI's database is the Supabase project `eki` in Frankfurt. Every file in `migrations` up to 0007 is applied there.

- **EKI uses Supabase as plain PostgreSQL.** Sign-in is Clerk, and Supabase's web API is shut out of every table. Leave it that way.
- **Connect through the shared pooler.** In Supabase, choose Connect and copy the string. Port 5432 (session mode) suits a server that stays on, and is required for `npm run db:migrate`. Port 6543 (transaction mode) suits serverless hosting.
- **`DATABASE_URL`** is that string with the database password. `npm run db:migrate` sets `eki_app`'s password from `APP_DB_PASSWORD`. Until it runs once, the app cannot log in.
- **The free plan** pauses a project that nobody uses for a week, holds 500 MB and keeps no downloadable backups. Move to a paid plan before real shops depend on it.

## 2. Hosting on Render

On hold. The host is not chosen yet, and `render.yaml` still describes a database on Render instead of Supabase.

1. In [Render](https://dashboard.render.com), choose New, then Blueprint, and pick this repository. It reads `render.yaml` and creates a web service and a database. Both cost money each month, and Render shows the price first.
2. It asks for two Clerk keys. Do step 4 first if you can. The app cannot sign anyone in without them, and changing the publishable key needs a new deploy.
3. Wait for the first deploy, then open `https://<service>.onrender.com/healthz`. It should say `ok`. Other pages answer "Not found" there, because EKI works by address.

The first deploy creates database roles. If it stops with "permission denied to create role", the database user lacks that right and Render support needs to grant it.

## 3. Connect the domain

In Render, open the service's Settings, then Custom Domains, and add `eki.space` and `*.eki.space`. Render shows the exact values for your service. In Hostinger's DNS editor for eki.space, delete the parking `A`, `AAAA` and `www` records, then add:

| Type | Name | Value |
| --- | --- | --- |
| A | `@` | `216.24.57.1` |
| CNAME | `*` | `<service>.onrender.com` |
| CNAME | `_acme-challenge` | `<service>.verify.renderdns.com` |
| CNAME | `_cf-custom-hostname` | `<service>.hostname.renderdns.com` |

Then choose Verify in Render. Keep any `MX` and `TXT` records you use for email.

## 4. Clerk, live

The live version for eki.space exists, with the same settings as the test one. It starts working when these records are in Hostinger:

| Type | Name | Value |
| --- | --- | --- |
| CNAME | `clerk` | `frontend-api.clerk.services` |
| CNAME | `accounts` | `accounts.clerk.services` |
| CNAME | `clkmail` | `mail.bvco5t0al28n.clerk.services` |
| CNAME | `clk._domainkey` | `dkim1.bvco5t0al28n.clerk.services` |
| CNAME | `clk2._domainkey` | `dkim2.bvco5t0al28n.clerk.services` |

Clerk also asks for a `_dmarc` record. The one Hostinger made already passes, so leave it.

Before launch, in [Clerk](https://dashboard.clerk.com) with EKI and Production chosen:

1. In Domains, turn on Allowed subdomains and list only `app` and `admin`. Without this, any shop address may call sign-in.
2. In Attack protection, turn on bot sign-up protection.
3. Copy the two live keys (`pk_live_`, `sk_live_`) into the host's settings, then deploy.

Clerk emails the codes from eki.space. No other email service is needed until EKI sends order emails in Phase 3.

## 5. Check before inviting anyone

- Sign up with a real address and enter the emailed code.
- Open a test shop and visit it from a phone.
- Enter a wrong password ten times on a spare account. Clerk should lock it for an hour.
- Check that the code arrives in Gmail and Yahoo, not in spam.
- In Render's Shell, run `npm run admin:grant -- your@email`, then sign in at `admin.eki.space` and turn on two-step sign-in.
- Turn on database backups and restore one into a spare database.
