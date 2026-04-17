#!/usr/bin/env bash
# ============================================================
# Buildlish — One-command production installer
# Usage: chmod +x install.sh && ./install.sh
# ============================================================
set -euo pipefail

COMPOSE_FILE="docker-compose.production.yml"
ENV_FILE=".env"
ENV_EXAMPLE=".env.example"

# ── Colors ───────────────────────────────────────────────────
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

log()  { echo -e "${GREEN}[buildlish]${NC} $*"; }
warn() { echo -e "${YELLOW}[buildlish]${NC} $*"; }
err()  { echo -e "${RED}[buildlish]${NC} $*" >&2; }

# ── Pre-flight checks ───────────────────────────────────────
log "Checking prerequisites..."

if ! command -v docker &>/dev/null; then
  err "Docker is not installed. Please install Docker first: https://docs.docker.com/get-docker/"
  exit 1
fi

if ! docker compose version &>/dev/null && ! docker-compose version &>/dev/null; then
  err "Docker Compose is not available. Please install Docker Compose."
  exit 1
fi

# Determine compose command
if docker compose version &>/dev/null; then
  COMPOSE_CMD="docker compose"
else
  COMPOSE_CMD="docker-compose"
fi

log "Docker and Docker Compose found."

# ── Generate .env if missing ─────────────────────────────────
if [ ! -f "$ENV_FILE" ]; then
  log "Creating .env from .env.example..."
  cp "$ENV_EXAMPLE" "$ENV_FILE"

  # Auto-generate secure secrets
  generate_secret() { openssl rand -hex 32 2>/dev/null || head -c 64 /dev/urandom | base64 | tr -d '\n/+=' | head -c 64; }

  POSTGRES_PW=$(generate_secret)
  REDIS_PW=$(generate_secret)
  JWT=$(generate_secret)
  SESSION=$(generate_secret)
  # Encryption key must be exactly 32 characters
  ENCRYPT=$(generate_secret | head -c 32)
  ADMIN_KEY=$(generate_secret | head -c 24)
  MINIO_SECRET=$(generate_secret | head -c 32)
  INTERNAL=$(generate_secret)

  # Replace placeholders in .env
  if [[ "$OSTYPE" == "darwin"* ]]; then
    SED_CMD="sed -i ''"
  else
    SED_CMD="sed -i"
  fi

  $SED_CMD "s|CHANGE_ME_strong_password_here|${POSTGRES_PW}|g" "$ENV_FILE"
  $SED_CMD "s|CHANGE_ME_redis_password|${REDIS_PW}|g" "$ENV_FILE"
  $SED_CMD "s|CHANGE_ME_jwt_secret_at_least_32_chars|${JWT}|g" "$ENV_FILE"
  $SED_CMD "s|CHANGE_ME_session_secret_at_least_32_chars|${SESSION}|g" "$ENV_FILE"
  $SED_CMD "s|CHANGE_ME_exactly_32_characters_!!|${ENCRYPT}|g" "$ENV_FILE"
  $SED_CMD "s|CHANGE_ME_admin_setup_key|${ADMIN_KEY}|g" "$ENV_FILE"
  $SED_CMD "s|CHANGE_ME_minio_secret_key|${MINIO_SECRET}|g" "$ENV_FILE"
  $SED_CMD "s|CHANGE_ME_internal_service_secret|${INTERNAL}|g" "$ENV_FILE"

  # Clean up macOS sed backup files
  rm -f "${ENV_FILE}''"

  log "Secrets auto-generated and written to .env"
  warn "Review .env and set SMTP / domain settings before going to production."
else
  log ".env already exists — skipping generation."
fi

# ── Build & Start ────────────────────────────────────────────
log "Building Buildlish..."
$COMPOSE_CMD -f "$COMPOSE_FILE" build --no-cache app

log "Starting all services..."
$COMPOSE_CMD -f "$COMPOSE_FILE" up -d

# ── Wait for health ──────────────────────────────────────────
log "Waiting for services to become healthy..."
MAX_WAIT=120
WAITED=0
while [ $WAITED -lt $MAX_WAIT ]; do
  if $COMPOSE_CMD -f "$COMPOSE_FILE" ps --format json 2>/dev/null | grep -q '"healthy"' || \
     curl -sf http://localhost:${APP_PORT:-3000}/health >/dev/null 2>&1; then
    break
  fi
  sleep 3
  WAITED=$((WAITED + 3))
  echo -n "."
done
echo ""

if curl -sf http://localhost:${APP_PORT:-3000}/health >/dev/null 2>&1; then
  log "Buildlish is running!"
else
  warn "App may still be starting. Check logs: $COMPOSE_CMD -f $COMPOSE_FILE logs -f app"
fi

# ── Summary ──────────────────────────────────────────────────
echo ""
echo -e "${CYAN}════════════════════════════════════════════════════${NC}"
echo -e "${CYAN}  Buildlish is ready!${NC}"
echo -e "${CYAN}════════════════════════════════════════════════════${NC}"
echo ""
echo -e "  App:          ${GREEN}http://localhost:${APP_PORT:-3000}${NC}"
echo -e "  API:          ${GREEN}http://localhost:${APP_PORT:-3000}/api${NC}"
echo -e "  Health:       ${GREEN}http://localhost:${APP_PORT:-3000}/health${NC}"
echo -e "  MinIO Console:${GREEN}http://localhost:${MINIO_CONSOLE_PORT:-9001}${NC}"
echo ""
echo -e "  Admin setup:  ${YELLOW}POST /api/auth/setup-admin${NC}"
echo ""
echo -e "  Useful commands:"
echo -e "    Logs:    ${CYAN}$COMPOSE_CMD -f $COMPOSE_FILE logs -f app${NC}"
echo -e "    Stop:    ${CYAN}$COMPOSE_CMD -f $COMPOSE_FILE down${NC}"
echo -e "    Restart: ${CYAN}$COMPOSE_CMD -f $COMPOSE_FILE restart app${NC}"
echo ""
