# Putting EKI online

None of this has been done yet. Each step names what to check.

## 1. Domain

Confirm that eki.space is registered in your Hostinger account and shows as active.

## 2. Hosting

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

The EKI app in Clerk has a test instance only. Creating the live one needs a domain you own, and it cannot be undone.

1. In [Clerk](https://dashboard.clerk.com), open EKI, choose Development at the top, then Create production instance. Copy the development settings and enter `eki.space`.
2. Open Domains. Clerk lists its own `CNAME` records, usually five. Add them in Hostinger **as well as** the four above. They do not clash with `*`, because an exact name wins.
3. In Domains, turn on Allowed subdomains and list only `app` and `admin`. Without this, any shop address may call sign-in.
4. In Attack protection, turn on bot sign-up protection.
5. Copy the two live keys (`pk_live_`, `sk_live_`) into Render, then deploy again.

Clerk emails the codes from eki.space. No other email service is needed until EKI sends order emails in Phase 3.

## 5. Check before inviting anyone

- Sign up with a real address and enter the emailed code.
- Open a test shop and visit it from a phone.
- Enter a wrong password ten times on a spare account. Clerk should lock it for an hour.
- Check that the code arrives in Gmail and Yahoo, not in spam.
- In Render's Shell, run `npm run admin:grant -- your@email`, then sign in at `admin.eki.space` and turn on two-step sign-in.
- Turn on database backups and restore one into a spare database.
