# syntax=docker/dockerfile:1.7
# Production build for Project Manager (Next.js 16 standalone + Prisma 7).
#
# Targets:
#   runner   — application runtime (default), non-root, `output: 'standalone'` result
#   migrator — one-time `prisma migrate deploy` run before release
#
# Examples:
#   docker build -t project-man:runner .
#   docker build --target migrator -t project-man:migrator .
#
# Note: pin the base image to a digest for production, e.g.
#   FROM node:22-bookworm-slim@sha256:<digest> AS base

FROM node:22-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
# Prisma needs OpenSSL to select the correct engine (and the migrate CLI).
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

# 1) Dependencies from the lockfile without running postinstall (prisma generate
#    runs in the builder after schema & source are available).
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

# 2) Build the application (needs devDependencies for TypeScript/Prisma CLI).
FROM base AS builder
ENV DATABASE_URL="postgresql://build:build@127.0.0.1:5432/build?schema=public" \
    APP_URL="http://localhost:3000" \
    SESSION_SECRET="build-time-placeholder-not-used-at-runtime-min-32-chars"
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# 3) Minimal runtime: copy of standalone + static + preflight script.
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN groupadd --system --gid 1001 nodejs \
 && useradd --system --uid 1001 --gid nodejs --home-dir /app --shell /usr/sbin/nologin nextjs
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/scripts/preflight-prod.mjs ./scripts/preflight-prod.mjs
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((r) => process.exit(r.status === 200 ? 0 : 1)).catch(() => process.exit(1))"
CMD ["sh", "-c", "node scripts/preflight-prod.mjs && exec node server.js"]

# 4) Migrator: separate image containing Prisma CLI + schema + migrations.
#    Also includes generated src/ + scripts/create-admin.ts so an administrator
#    account can be created in production: `docker run ... project-man:migrator
#    npx tsx scripts/create-admin.ts --email ...`.
FROM base AS migrator
ENV NODE_ENV=production
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY package.json prisma.config.ts tsconfig.json ./
COPY prisma ./prisma
COPY --from=builder --chown=node:node /app/src ./src
COPY --from=builder --chown=node:node /app/scripts/create-admin.ts ./scripts/create-admin.ts
USER node
CMD ["npx", "prisma", "migrate", "deploy"]
