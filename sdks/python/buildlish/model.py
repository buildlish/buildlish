"""
BaseModel — mirrors packages/core/src/model/BaseModel.ts

Raw SQL (no ORM), same query patterns as the TypeScript implementation.
Supports lifecycle hooks, soft delete, timestamps, and basic ACL.
"""

from __future__ import annotations
import json
import logging
from datetime import datetime, timezone
from typing import Any, ClassVar
from uuid import uuid4

from . import database as db
from .fields import FieldDefinition
from .tenant import TenantContext

logger = logging.getLogger("buildlish")


class BaseModel:
    """Base model with CRUD operations matching the TS BaseModel contract."""

    # Subclass must define these
    __schema__: ClassVar[dict[str, dict[str, Any]]] = {}
    _table_name: ClassVar[str] = ""
    _options: ClassVar[dict[str, Any]] = {
        "timestamps": True,
        "softDelete": True,
        "multiTenant": False,
        "acl": True,
        "audit": True,
    }

    # Lifecycle hooks — override in subclass
    @classmethod
    async def before_create(cls, data: dict[str, Any]) -> dict[str, Any]:
        return data

    @classmethod
    async def after_create(cls, record: dict[str, Any]) -> None:
        pass

    @classmethod
    async def before_update(cls, id: str, data: dict[str, Any]) -> dict[str, Any]:
        return data

    @classmethod
    async def after_update(cls, record: dict[str, Any]) -> None:
        pass

    @classmethod
    async def before_delete(cls, id: str) -> None:
        pass

    @classmethod
    async def after_delete(cls, id: str) -> None:
        pass

    # ── Table name ──

    @classmethod
    def get_table_name(cls) -> str:
        return cls._table_name

    # ── DDL ──

    @classmethod
    async def create_table(cls) -> None:
        """Create table if not exists — matches DDLManager.createTable()."""
        table = cls.get_table_name()
        columns: list[str] = []

        # Primary key
        columns.append("id UUID PRIMARY KEY DEFAULT gen_random_uuid()")

        # Schema fields
        for field_name, field_def in cls.__schema__.items():
            if field_name == "id":
                continue
            sql_type = FieldDefinition.get_sql_type(field_def)
            if sql_type is None:
                continue  # Virtual field

            # Strip existing DEFAULT from sql_type if field has its own default
            if "default" in field_def and field_def["default"] is not None:
                import re
                sql_type = re.sub(r"\s+DEFAULT\b.*$", "", sql_type, flags=re.IGNORECASE)

            col_sql = f'"{field_name}" {sql_type}'

            if field_def.get("required"):
                col_sql += " NOT NULL"
            if "default" in field_def and field_def["default"] is not None:
                default = field_def["default"]
                if isinstance(default, bool):
                    col_sql += f" DEFAULT {str(default).lower()}"
                elif isinstance(default, (int, float)):
                    col_sql += f" DEFAULT {default}"
                elif isinstance(default, str) and not default.startswith("gen_random"):
                    col_sql += f" DEFAULT '{default}'"
            if field_def.get("unique"):
                col_sql += " UNIQUE"

            columns.append(col_sql)

            # Foreign key
            ref = field_def.get("reference")
            if ref:
                ref_table = ref.get("table", "")
                ref_field = ref.get("field", "id")
                columns.append(
                    f'CONSTRAINT "fk_{table}_{field_name}" '
                    f'FOREIGN KEY ("{field_name}") REFERENCES "{ref_table}"("{ref_field}") '
                    f"ON DELETE SET NULL"
                )

        # Timestamps
        if cls._options.get("timestamps", True):
            columns.append('"created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()')
            columns.append('"updated_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()')

        # Soft delete
        if cls._options.get("softDelete", True):
            columns.append('"deleted_at" TIMESTAMP WITH TIME ZONE')

        sql = f'CREATE TABLE IF NOT EXISTS "{table}" (\n  {",\n  ".join(columns)}\n)'
        await db.execute(sql)
        logger.info(f"Table ready: {table}")

    # ── CRUD ──

    @classmethod
    async def create(cls, data: dict[str, Any]) -> dict[str, Any]:
        """Insert a record and return it."""
        data = await cls.before_create(dict(data))

        table = cls.get_table_name()
        record_id = data.pop("id", None) or str(uuid4())

        # Strip virtual fields
        clean = {k: v for k, v in data.items() if not FieldDefinition.is_virtual(cls.__schema__.get(k, {}))}

        # Strip unknown fields not in schema (and not standard columns)
        known_fields = set(cls.__schema__.keys()) | {"id", "created_at", "updated_at", "deleted_at"}
        clean = {k: v for k, v in clean.items() if k in known_fields}

        # Serialize dicts/lists to JSON for JSONB fields
        for k, v in clean.items():
            if isinstance(v, (dict, list)):
                schema_def = cls.__schema__.get(k, {})
                if schema_def.get("type") in ("json", "jsonb", "array", "tags", "properties", "file", "image"):
                    clean[k] = json.dumps(v)

        columns = ["id"] + list(clean.keys())
        placeholders = ["$1"] + [f"${i + 2}" for i in range(len(clean))]
        values: list[Any] = [record_id] + list(clean.values())

        sql = (
            f'INSERT INTO "{table}" ({", ".join(f"{c}" for c in columns)}) '
            f"VALUES ({', '.join(placeholders)}) "
            f"RETURNING *"
        )

        record = await db.fetch_one(sql, values)
        if record:
            record = cls._transform_row(record)
            await cls.after_create(record)
        return record or {"id": record_id}

    @classmethod
    async def find_all(
        cls,
        *,
        where: dict[str, Any] | None = None,
        order_by: dict[str, str] | None = None,
        limit: int = 100,
        offset: int = 0,
    ) -> list[dict[str, Any]]:
        """Find multiple records with optional filtering."""
        table = cls.get_table_name()
        params: list[Any] = []
        clauses: list[str] = []
        idx = 0

        # Soft delete
        if cls._options.get("softDelete", True):
            clauses.append("deleted_at IS NULL")

        # Where — validate field names against schema
        known = set(cls.__schema__.keys()) | {"id", "created_at", "updated_at", "deleted_at", "company_id", "tenant_id"}
        if where:
            for field, value in where.items():
                if field not in known:
                    continue
                idx += 1
                if value is None:
                    clauses.append(f'"{field}" IS NULL')
                else:
                    clauses.append(f'"{field}" = ${idx}')
                    params.append(value)

        sql = f'SELECT * FROM "{table}"'
        if clauses:
            sql += f" WHERE {' AND '.join(clauses)}"

        # Order — validate field names
        if order_by:
            order_parts = [
                f'"{f}" {d.upper()}' for f, d in order_by.items()
                if f in known and d.upper() in ("ASC", "DESC")
            ]
            if order_parts:
                sql += f" ORDER BY {', '.join(order_parts)}"

        # Pagination
        idx += 1
        sql += f" LIMIT ${idx}"
        params.append(limit)
        idx += 1
        sql += f" OFFSET ${idx}"
        params.append(offset)

        rows = await db.fetch_many(sql, params)
        return [cls._transform_row(r) for r in rows]

    @classmethod
    async def find_by_id(cls, id: str) -> dict[str, Any] | None:
        """Find a single record by ID."""
        table = cls.get_table_name()
        clauses = ['"id" = $1']
        if cls._options.get("softDelete", True):
            clauses.append("deleted_at IS NULL")

        sql = f'SELECT * FROM "{table}" WHERE {" AND ".join(clauses)}'
        row = await db.fetch_one(sql, [id])
        return cls._transform_row(row) if row else None

    @classmethod
    async def update(cls, id: str, data: dict[str, Any]) -> dict[str, Any] | None:
        """Update a record by ID."""
        data = await cls.before_update(id, dict(data))

        table = cls.get_table_name()

        # Strip virtual fields and unknown fields
        known_fields = set(cls.__schema__.keys()) | {"id", "created_at", "updated_at", "deleted_at"}
        clean = {
            k: v for k, v in data.items()
            if k in known_fields and not FieldDefinition.is_virtual(cls.__schema__.get(k, {}))
        }
        clean.pop("id", None)
        clean.pop("created_at", None)

        # Serialize JSON fields
        for k, v in clean.items():
            if isinstance(v, (dict, list)):
                schema_def = cls.__schema__.get(k, {})
                if schema_def.get("type") in ("json", "jsonb", "array", "tags", "properties", "file", "image"):
                    clean[k] = json.dumps(v)

        if not clean:
            return await cls.find_by_id(id)

        # Add updated_at
        if cls._options.get("timestamps", True):
            clean["updated_at"] = datetime.now(timezone.utc)

        set_parts: list[str] = []
        params: list[Any] = []
        idx = 0
        for field, value in clean.items():
            idx += 1
            set_parts.append(f'"{field}" = ${idx}')
            params.append(value)

        idx += 1
        params.append(id)

        sql = (
            f'UPDATE "{table}" SET {", ".join(set_parts)} '
            f"WHERE id = ${idx} RETURNING *"
        )

        row = await db.fetch_one(sql, params)
        if row:
            record = cls._transform_row(row)
            await cls.after_update(record)
            return record
        return None

    @classmethod
    async def delete(cls, id: str) -> bool:
        """Delete a record (soft delete if enabled)."""
        await cls.before_delete(id)

        table = cls.get_table_name()

        if cls._options.get("softDelete", True):
            sql = f'UPDATE "{table}" SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL'
        else:
            sql = f'DELETE FROM "{table}" WHERE id = $1'

        await db.execute(sql, [id])
        await cls.after_delete(id)
        return True

    @classmethod
    async def count(cls, where: dict[str, Any] | None = None) -> int:
        """Count records with optional filtering."""
        table = cls.get_table_name()
        params: list[Any] = []
        clauses: list[str] = []
        idx = 0

        if cls._options.get("softDelete", True):
            clauses.append("deleted_at IS NULL")

        known = set(cls.__schema__.keys()) | {"id", "created_at", "updated_at", "deleted_at", "company_id", "tenant_id"}
        if where:
            for field, value in where.items():
                if field not in known:
                    continue
                idx += 1
                if value is None:
                    clauses.append(f'"{field}" IS NULL')
                else:
                    clauses.append(f'"{field}" = ${idx}')
                    params.append(value)

        sql = f'SELECT COUNT(*) FROM "{table}"'
        if clauses:
            sql += f" WHERE {' AND '.join(clauses)}"

        result = await db.fetch_val(sql, params)
        return int(result) if result else 0

    # ── Transform ──

    @classmethod
    def _transform_row(cls, row: dict[str, Any]) -> dict[str, Any]:
        """Transform a DB row — parse JSON, resolve dates, etc."""
        result = dict(row)

        # Convert UUIDs to strings
        for key, value in result.items():
            if hasattr(value, "hex") and hasattr(value, "int"):
                # UUID object
                result[key] = str(value)
            elif isinstance(value, datetime):
                result[key] = value.isoformat()

        return result
