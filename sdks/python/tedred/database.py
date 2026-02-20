"""asyncpg connection pool — mirrors packages/core/src/database/connection.ts"""

from __future__ import annotations
import os
import asyncpg
from typing import Any


_pool: asyncpg.Pool | None = None


async def get_pool() -> asyncpg.Pool:
    """Get or create the database connection pool."""
    global _pool
    if _pool is None:
        database_url = os.environ.get("DATABASE_URL", "")
        if not database_url:
            raise RuntimeError("DATABASE_URL environment variable is required")
        pool_size = int(os.environ.get("DATABASE_POOL_SIZE", "10"))
        _pool = await asyncpg.create_pool(database_url, min_size=2, max_size=pool_size)
    return _pool


async def close_pool() -> None:
    """Close the connection pool."""
    global _pool
    if _pool:
        await _pool.close()
        _pool = None


async def execute(sql: str, params: list[Any] | None = None) -> str:
    pool = await get_pool()
    return await pool.execute(sql, *(params or []))


async def fetch_many(sql: str, params: list[Any] | None = None) -> list[dict[str, Any]]:
    pool = await get_pool()
    rows = await pool.fetch(sql, *(params or []))
    return [dict(r) for r in rows]


async def fetch_one(sql: str, params: list[Any] | None = None) -> dict[str, Any] | None:
    pool = await get_pool()
    row = await pool.fetchrow(sql, *(params or []))
    return dict(row) if row else None


async def fetch_val(sql: str, params: list[Any] | None = None) -> Any:
    pool = await get_pool()
    return await pool.fetchval(sql, *(params or []))
