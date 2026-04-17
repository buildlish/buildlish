"""Field definitions matching the TypeScript FieldDefinition interface."""

from __future__ import annotations
from typing import Any, Literal

# SQL type mapping — mirrors packages/core/src/model/BaseModel.ts getSQLType()
SQL_TYPE_MAP: dict[str, str] = {
    "uuid": "UUID DEFAULT gen_random_uuid()",
    "string": "VARCHAR(255)",
    "char": "VARCHAR(255)",
    "varchar": "VARCHAR(255)",
    "text": "TEXT",
    "integer": "INTEGER",
    "int": "INTEGER",
    "smallint": "SMALLINT",
    "bigint": "BIGINT",
    "serial": "SERIAL",
    "bigserial": "BIGSERIAL",
    "number": "NUMERIC",
    "decimal": "NUMERIC",
    "numeric": "NUMERIC",
    "real": "REAL",
    "float": "DOUBLE PRECISION",
    "double": "DOUBLE PRECISION",
    "money": "NUMERIC(15,2)",
    "boolean": "BOOLEAN DEFAULT false",
    "date": "DATE",
    "time": "TIME",
    "datetime": "TIMESTAMP WITH TIME ZONE",
    "timestamp": "TIMESTAMP WITH TIME ZONE",
    "timestamptz": "TIMESTAMP WITH TIME ZONE",
    "json": "JSONB",
    "jsonb": "JSONB",
    "array": "JSONB",
    "enum": "VARCHAR(100)",
    "selection": "VARCHAR(100)",
    "email": "VARCHAR(255)",
    "phone": "VARCHAR(50)",
    "url": "VARCHAR(500)",
    "slug": "VARCHAR(255)",
    "password": "VARCHAR(255)",
    "color": "VARCHAR(20)",
    "ip": "INET",
    "many2one": "UUID",
    "one2many": None,  # Virtual — no column
    "many2many": None,  # Virtual — no column
    "binary": "BYTEA",
    "file": "JSONB",
    "image": "JSONB",
    "html": "TEXT",
    "markdown": "TEXT",
    "richtext": "TEXT",
    "rating": "SMALLINT",
    "progress": "INTEGER DEFAULT 0",
    "tags": "JSONB DEFAULT '[]'::jsonb",
    "properties": "JSONB DEFAULT '{}'::jsonb",
    "monetary": "NUMERIC(15,2)",
}


class FieldDefinition:
    """
    Field definition matching the TS FieldDefinition.

    Usage:
        __schema__ = {
            "name": {"type": "string", "required": True, "length": 200},
            "companyId": {"type": "uuid", "reference": {"table": "companies", "field": "id"}},
        }
    """

    @staticmethod
    def get_sql_type(field_def: dict[str, Any]) -> str | None:
        ftype = field_def.get("type", "string")
        base = SQL_TYPE_MAP.get(ftype)

        if base is None:
            return None  # Virtual field

        # Length override for string types
        if ftype in ("string", "char", "varchar") and "length" in field_def:
            return f"VARCHAR({field_def['length']})"

        # Precision for decimal/numeric
        if ftype in ("decimal", "numeric", "number") and "precision" in field_def:
            scale = field_def.get("scale", 2)
            return f"NUMERIC({field_def['precision']},{scale})"

        return base

    @staticmethod
    def is_virtual(field_def: dict[str, Any]) -> bool:
        ftype = field_def.get("type", "string")
        if ftype in ("one2many", "many2many"):
            return True
        if field_def.get("virtual"):
            return True
        return False
