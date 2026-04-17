// Package buildlish provides a Go SDK for building Buildlish microservices.
// It mirrors the Python SDK (sdks/python/buildlish/) and the TS standalone service
// (packages/core/src/service/standalone.ts).
package buildlish

import (
	"context"
	"fmt"
	"os"
	"strconv"

	"github.com/jackc/pgx/v5/pgxpool"
)

// DB holds the shared connection pool.
var DB *pgxpool.Pool

// ConnectDB creates a PostgreSQL connection pool.
// If dsnOverride is non-empty it is used instead of DATABASE_URL.
func ConnectDB(ctx context.Context, dsnOverride ...string) error {
	dsn := ""
	if len(dsnOverride) > 0 && dsnOverride[0] != "" {
		dsn = dsnOverride[0]
	}
	if dsn == "" {
		dsn = os.Getenv("DATABASE_URL")
	}
	if dsn == "" {
		return fmt.Errorf("DATABASE_URL environment variable is required")
	}

	poolSize := 10
	if v := os.Getenv("DATABASE_POOL_SIZE"); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			poolSize = n
		}
	}

	cfg, err := pgxpool.ParseConfig(dsn)
	if err != nil {
		return fmt.Errorf("parse database URL: %w", err)
	}
	cfg.MaxConns = int32(poolSize)
	cfg.MinConns = 2

	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		return fmt.Errorf("connect to database: %w", err)
	}

	DB = pool
	return nil
}

// CloseDB closes the connection pool.
func CloseDB() {
	if DB != nil {
		DB.Close()
	}
}
