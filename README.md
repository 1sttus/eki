# EKI

Your market. Your world. A platform where small businesses open their own online shops, each at its own address.

Phase 1 (Foundation) is built. [docs/progress.md](docs/progress.md) says what works, what was tested and what is missing.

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
| http://localhost:3000 | Landing page |
| http://app.localhost:3000 | Sign-up, setup and shop dashboards |
| http://admin.localhost:3000 | Administration |
| http://your-shop.localhost:3000 | A shop |

Without an email key, messages are written to `.mail/`. Open the newest file there to find a confirmation link.

To make an account an administrator: `npm run admin:grant -- person@example.com`

## Tests

```sh
export DATABASE_URL=postgres://eki_owner:dev@127.0.0.1/eki_test APP_DB_PASSWORD=devapp
npm run db:migrate && npm test                  # rules, and attacks on shop isolation
npm run build && npm run test:e2e               # whole journeys in a browser
```

Use a separate test database. The tests leave shops and accounts behind in it.

## More

- [How it is built](docs/architecture.md)
- [Putting it online](docs/deployment.md)
