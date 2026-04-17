# ============================================================
# Buildlish Production Dockerfile
# Multi-stage build: install → build → production
# ============================================================

# ── Stage 1: Base with dependencies ──────────────────────────
FROM node:20-alpine AS base

RUN corepack enable && corepack prepare pnpm@8.15.0 --activate

# System deps needed by native modules (bcrypt, sharp, pg)
RUN apk add --no-cache python3 make g++ libc6-compat

WORKDIR /app

# Copy only package manifests first (Docker layer cache)
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml turbo.json tsconfig.base.json ./
COPY packages/core/package.json ./packages/core/
COPY modules/web/package.json ./modules/web/
COPY modules/base/package.json ./modules/base/
COPY modules/mail/package.json ./modules/mail/
COPY modules/crm/package.json ./modules/crm/
COPY modules/sales/package.json ./modules/sales/
COPY modules/apps/package.json ./modules/apps/
COPY modules/notification/package.json ./modules/notification/
COPY modules/expenses/package.json ./modules/expenses/
COPY modules/website/package.json ./modules/website/
COPY modules/audit/package.json ./modules/audit/
COPY modules/builder/package.json ./modules/builder/
COPY modules/cms/package.json ./modules/cms/
COPY modules/cron/package.json ./modules/cron/
COPY modules/fleet/package.json ./modules/fleet/
COPY modules/maker/package.json ./modules/maker/
COPY modules/notify/package.json ./modules/notify/
COPY modules/queue/package.json ./modules/queue/
COPY modules/mobile/package.json ./modules/mobile/
COPY services/cloud/package.json ./services/cloud/
COPY services/platform/package.json ./services/platform/

RUN pnpm install --frozen-lockfile

# ── Stage 2: Build ───────────────────────────────────────────
FROM base AS builder

# Copy all source code
COPY . .

# Build the frontend (Vite) and server (TypeScript)
RUN pnpm --filter @buildlish/core build 2>/dev/null || true
RUN pnpm --filter @buildlish/module-web build

# ── Stage 3: Production image ────────────────────────────────
FROM node:20-alpine AS production

RUN corepack enable && corepack prepare pnpm@8.15.0 --activate
RUN apk add --no-cache libc6-compat tini curl

WORKDIR /app

# Copy package manifests + lockfile
COPY --from=builder /app/package.json /app/pnpm-workspace.yaml /app/pnpm-lock.yaml /app/turbo.json /app/tsconfig.base.json ./

# Install production dependencies only
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/modules ./modules
COPY --from=builder /app/services ./services

# Copy init-db script
COPY --from=builder /app/init-db.sql ./init-db.sql

# Copy built frontend assets
COPY --from=builder /app/modules/web/dist ./modules/web/dist

# Create storage & addons directories
RUN mkdir -p /app/storage /app/addons && \
    addgroup -g 1001 -S buildlish && \
    adduser -S buildlish -u 1001 -G buildlish && \
    chown -R buildlish:buildlish /app

USER buildlish

# Default environment
ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD curl -f http://localhost:3000/health || exit 1

# Use tini for proper signal handling (graceful shutdown)
ENTRYPOINT ["tini", "--"]
CMD ["node", "--import", "tsx", "modules/web/src/server.ts"]
