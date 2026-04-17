#!/bin/bash
# Migration script to add tenant_id to all tables for multi-tenant support
# Run this script BEFORE switching to TENANT_STRATEGY=database

set -e

echo "=========================================="
echo "Buildlish Multi-Tenant Migration"
echo "=========================================="

# Get database connection details from environment
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-buildlish}"
DB_USER="${DB_USER:-buildlish}"
DB_PASSWORD="${DB_PASSWORD:-buildlish_secret_2024}"

# Default tenant ID (first company or new UUID)
DEFAULT_TENANT_ID="${DEFAULT_TENANT_ID:-6d0dc5cd-b816-4950-90ce-0cf1845367e5}"

export PGPASSWORD="$DB_PASSWORD"

echo "Database: $DB_NAME"
echo "Default Tenant ID: $DEFAULT_TENANT_ID"
echo ""

# Get list of tables without tenant_id
TABLES=$(psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -t -c "
SELECT table_name 
FROM information_schema.columns 
WHERE column_name != 'tenant_id' 
AND table_schema = 'buildlish' 
AND table_type = 'BASE TABLE'
GROUP BY table_name 
HAVING COUNT(*) > 0
EXCEPT
SELECT table_name 
FROM information_schema.columns 
WHERE column_name = 'tenant_id' 
AND table_schema = 'buildlish'
ORDER BY table_name;")

if [ -z "$TABLES" ]; then
    echo "✓ All tables already have tenant_id column!"
    exit 0
fi

echo "Found tables missing tenant_id:"
echo "$TABLES" | tr '\n' ' '
echo ""
echo ""

# Count total tables
TOTAL=$(echo "$TABLES" | wc -l)
echo "Total tables to migrate: $TOTAL"
echo ""

# Add tenant_id column to each table
MIGRATED=0
for TABLE in $TABLES; do
    echo -n "Migrating $TABLE... "
    
    # Check if table already has tenant_id
    HAS_TENANT=$(psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -t -c "SELECT 1 FROM information_schema.columns WHERE table_name = '$TABLE' AND column_name = 'tenant_id' AND table_schema = 'buildlish'" || true)
    
    if [ -n "$HAS_TENANT" ]; then
        echo "SKIPPED (already has tenant_id)"
        continue
    fi
    
    # Add tenant_id column with default value
    psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "ALTER TABLE buildlish.$TABLE ADD COLUMN tenant_id UUID NOT NULL DEFAULT '$DEFAULT_TENANT_ID';" 2>/dev/null || {
        echo "FAILED"
        continue
    }
    
    # Add index on tenant_id
    psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "CREATE INDEX IF NOT EXISTS idx_${TABLE}_tenant_id ON buildlish.$TABLE(tenant_id);" 2>/dev/null || true
    
    echo "DONE"
    MIGRATED=$((MIGRATED + 1))
done

echo ""
echo "=========================================="
echo "Migration Complete!"
echo "Tables migrated: $MIGRATED / $TOTAL"
echo "=========================================="

# Verify migration
echo ""
echo "Verification - Tables with tenant_id:"
psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "SELECT COUNT(*) as tables_with_tenant_id FROM information_schema.columns WHERE column_name = 'tenant_id' AND table_schema = 'buildlish';" 

echo ""
echo "Next steps:"
echo "1. Update your .env: TENANT_STRATEGY=database"
echo "2. Restart the application"
echo "3. Test multi-tenant functionality"
