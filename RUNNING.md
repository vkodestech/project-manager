# Running the Project

## Prerequisites

- Node.js `>= 20.19` and npm
- Docker (for local PostgreSQL) or an existing PostgreSQL instance

## Local Setup

```bash
# 1. Install dependencies
npm install

# 2. Prepare environment variables
cp .env.example .env
# Set SESSION_SECRET, for example:
# openssl rand -base64 48

# 3. Start local PostgreSQL (port 5433)
docker compose up -d db

# 4. Apply database migrations
npm run db:deploy

# 5. Seed demo data (optional)
# The demo password must be at least 8 characters.
SEED_DEMO_PASSWORD="password-demo-123" npm run db:seed

# 6. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Demo Accounts

After seeding with `SEED_DEMO_PASSWORD`:

| Email | Password |
| --- | --- |
| `admin@demo.local` | value of `SEED_DEMO_PASSWORD` |
| `anggota@demo.local` | value of `SEED_DEMO_PASSWORD` |

Without `SEED_DEMO_PASSWORD`, demo accounts are created with login disabled.

### Create an Admin Account

```bash
npm run create:admin -- \
  --email admin@example.com \
  --name "Admin" \
  --team "Workspace" \
  --password "StrongPass123!"
```

Run `npm run create:admin -- --help` for all options.

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string (matches `docker-compose.yml`) |
| `SESSION_SECRET` | Yes | Session signing/storage secret, at least 32 random bytes |
| `APP_URL` | Yes | Public application URL, used in invitation/reset links |
| `SEED_DEMO_PASSWORD` | No | Password for demo accounts during `npm run db:seed` (min. 8 chars) |
| `SMTP_HOST` | Production | SMTP server for password-reset emails |
| `SMTP_PORT` | No | SMTP port (default `587`) |
| `SMTP_SECURE` | No | Use TLS (`true`/`false`) |
| `SMTP_USER` | No | SMTP username |
| `SMTP_PASS` | No | SMTP password |
| `MAIL_FROM` | Production | Sender address for outgoing email |

During development, if `SMTP_HOST` is not set, outgoing email is written to `.mail-outbox/`.

## Verification

```bash
npm run lint
npm run typecheck
npm test
npm run test:e2e
```

`npm run test:e2e` requires a running database. Playwright starts the development server automatically unless `E2E_BASE_URL` is set.

## Production

```bash
npm run build
npm run start:prod
```

`npm run start:prod` runs the production preflight check before starting the server. You can run the check alone with:

```bash
npm run preflight:prod
```

For a containerized production deployment, see `docker-compose.prod.yml` and the deployment documentation.
