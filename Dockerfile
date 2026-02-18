# Multi-stage build for Tedred ERP
FROM node:20-alpine AS base

# Install pnpm
RUN npm install -g pnpm@8.15.0

# Set working directory
WORKDIR /app

# Copy package files
COPY package.json pnpm-workspace.yaml turbo.json ./
COPY apps/main/package.json ./apps/main/
COPY packages/core/package.json ./packages/core/
COPY modules/base/package.json ./modules/base/
COPY modules/web/package.json ./modules/web/

# Install dependencies
RUN pnpm install

# Copy source code
COPY . .

# Build stage
FROM base AS builder

# Build all packages
RUN pnpm run build

# Production stage
FROM node:20-alpine AS production

RUN npm install -g pnpm@8.15.0

WORKDIR /app

# Copy built application
COPY --from=builder /app/package.json ./
COPY --from=builder /app/pnpm-workspace.yaml ./
COPY --from=builder /app/turbo.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps ./apps
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/modules ./modules

# Expose port
EXPOSE 3000

# Start the application
CMD ["pnpm", "start"]

# Development stage
FROM base AS development

# Install dev dependencies
RUN pnpm install

# Expose ports
EXPOSE 3000 5173

# Start development server
CMD ["pnpm", "dev"]