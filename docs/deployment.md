# Putting EKI online

None of this has been done yet. Each step names what to check.

## 1. Domain

Confirm that eki.store is registered in your Hostinger account and shows as active.

## 2. Hosting

1. In [Render](https://dashboard.render.com), choose New, then Blueprint, and pick this repository. It reads `render.yaml` and creates a web service and a database. Both cost money each month, and Render shows the price first.
2. Leave `RESEND_API_KEY` empty for now. Sign-up stays closed until it is set.
3. Wait for the first deploy, then open `https://<service>.onrender.com/healthz`. It should say `ok`. Other pages answer "Not found" there, because EKI works by address.

The first deploy creates database roles. If it stops with "permission denied to create role", the database user lacks that right and Render support needs to grant it.

## 3. Connect the domain

In Render, open the service's Settings, then Custom Domains, and add `eki.store` and `*.eki.store`. Render shows the exact values for your service. In Hostinger's DNS editor for eki.store, delete the parking `A`, `AAAA` and `www` records, then add:

| Type | Name | Value |
| --- | --- | --- |
| A | `@` | `216.24.57.1` |
| CNAME | `*` | `<service>.onrender.com` |
| CNAME | `_acme-challenge` | `<service>.verify.renderdns.com` |
| CNAME | `_cf-custom-hostname` | `<service>.hostname.renderdns.com` |

Then choose Verify in Render. Keep any `MX` and `TXT` records you use for email.

## 4. Email

1. Create a [Resend](https://resend.com) account, add eki.store and copy its DNS records into Hostinger.
2. When Resend shows the domain as verified, create a key with sending access only and paste it into `RESEND_API_KEY` in Render.

## 5. Check before inviting anyone

- Sign up with a real address and open the emailed link.
- Open a test shop and visit it from a phone.
- Enter a wrong password seven times. The seventh should say "Too many tries". If it does not, `CLIENT_IP_HEADER` is not reaching the app.
- In Render's Shell, run `npm run admin:grant -- your@email`, then sign in at `admin.eki.store` and turn on two-step sign-in.
- Turn on database backups and restore one into a spare database.
