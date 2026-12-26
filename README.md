# èki

Your market. Your world. A platform where small businesses open their own online shops, and everyone can shop from all of them in one place.

[docs/progress.md](docs/progress.md) says what works, what was tested and what is missing.

## Run it on your computer

You need Node 22 and PostgreSQL 16 or newer.

```sh
npm install
createuser --createrole --createdb --pwprompt eki_owner
createdb --owner eki_owner eki_dev
cp .env.example .env            # then fill in the passwords and the secret
set -a; . ./.env; set +a
npm run db:migrate
npm run dev
```

| Address | What it is |
| --- | --- |
| http://localhost:3000 | The marketplace |
| http://app.localhost:3000 | Sign-up, setup and shop dashboards |
| http://admin.localhost:3000 | Administration |
| http://localhost:3000/shop/your-shop | A shop. http://your-shop.localhost:3000 works too |

Sign-up needs the test keys of the èki app in [Clerk](https://dashboard.clerk.com). To try it without real email, use an address like `ada+clerk_test@example.com`. Clerk sends nothing to those, and the code is always 424242.

To fill an empty database with five demo shops: `node scripts/demo/seed-local.mjs $DATABASE_URL`

To make an account an administrator: `npm run admin:grant -- person@example.com`

## Tests

```sh
export DATABASE_URL=postgres://eki_owner:dev@127.0.0.1/eki_test APP_DB_PASSWORD=devapp
npm run db:migrate && npm test                  # rules, and attacks on shop isolation
npm run build && npm run test:e2e               # whole journeys in a browser, with Clerk's test keys set
```

Use a separate test database. The tests leave shops behind in it, and delete the accounts they make in Clerk.

## More

- [How it is built](docs/architecture.md)
- [Putting it online](docs/deployment.md)
