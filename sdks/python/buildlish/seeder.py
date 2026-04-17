"""
Seed data loader — mirrors ModuleLoader.loadDataFiles() in TypeScript.

Supports the same format:
    {
        "model": "table_name",
        "noupdate": False,
        "records": [
            {"xmlid": "unique_id", "name": "Test", "code": "test", ...}
        ]
    }

Tracks records in module_data table to avoid duplicates and respect user deletions.
"""

from __future__ import annotations
import logging
from typing import Any

from . import database as db
from .registry import ModelRegistry

logger = logging.getLogger("buildlish")


async def load_seed_data(
    module_code: str,
    data_files: list[dict[str, Any]],
) -> dict[str, int]:
    """
    Load seed data for a module.

    Args:
        module_code: Module code (e.g., "warehouse")
        data_files: List of data file dicts with {model, noupdate, records}

    Returns:
        {"created": n, "updated": n, "skipped": n}
    """
    totals = {"created": 0, "updated": 0, "skipped": 0}

    # Check if module_data table exists
    exists = await _table_exists("module_data")
    if not exists:
        logger.warning("module_data table not found — skipping seed data tracking")
        # Fall back to simple upsert without tracking
        for data_file in data_files:
            result = await _load_untracked(data_file)
            totals["created"] += result["created"]
        return totals

    for data_file in data_files:
        model_table = data_file.get("model", "")
        noupdate = data_file.get("noupdate", False)
        records = data_file.get("records", [])

        if not model_table or not records:
            continue

        model_cls = ModelRegistry.get(model_table)
        if not model_cls:
            logger.warning(f"Model '{model_table}' not found for seed data")
            continue

        for record in records:
            xmlid = record.get("xmlid")
            if not xmlid:
                continue

            full_xmlid = f"{module_code}.{xmlid}"
            values = {k: v for k, v in record.items() if k != "xmlid"}

            try:
                result = await _process_record(
                    model_cls, model_table, module_code, full_xmlid, values, noupdate
                )
                totals[result] += 1
            except Exception as e:
                logger.error(f"Failed to process record '{full_xmlid}': {e}")

    logger.info(
        f"Seed data for {module_code}: "
        f"{totals['created']} created, {totals['updated']} updated, {totals['skipped']} skipped"
    )
    return totals


async def _process_record(
    model_cls: type,
    model_table: str,
    module_code: str,
    full_xmlid: str,
    values: dict[str, Any],
    noupdate: bool,
) -> str:
    """Process a single seed record. Returns 'created', 'updated', or 'skipped'."""

    # Check if we already track this xmlid
    existing = await db.fetch_one(
        "SELECT id, res_id, noupdate FROM module_data WHERE name = $1",
        full_xmlid,
    )

    if existing is None:
        # New record — create it
        new_record = await model_cls.create(values)
        record_id = new_record.get("id") if isinstance(new_record, dict) else str(new_record)

        await db.execute(
            """INSERT INTO module_data (id, module, model, name, res_id, noupdate, data_type)
               VALUES (gen_random_uuid(), $1, $2, $3, $4::uuid, $5, 'data')""",
            module_code, model_table, full_xmlid, record_id, noupdate,
        )
        return "created"

    # Existing tracking entry
    if existing["noupdate"]:
        return "skipped"

    # Check if actual record still exists
    target = await db.fetch_one(
        f'SELECT id FROM "{model_table}" WHERE id = $1',
        existing["res_id"],
    )

    if target is None:
        # Record deleted by user — respect deletion
        return "skipped"

    # Record exists, noupdate=false → update
    res_id = str(existing["res_id"])
    await model_cls.update(res_id, values)
    return "updated"


async def _load_untracked(data_file: dict[str, Any]) -> dict[str, int]:
    """Fallback: load data without module_data tracking."""
    model_table = data_file.get("model", "")
    records = data_file.get("records", [])
    created = 0

    model_cls = ModelRegistry.get(model_table)
    if not model_cls:
        return {"created": 0}

    for record in records:
        values = {k: v for k, v in record.items() if k != "xmlid"}
        try:
            await model_cls.create(values)
            created += 1
        except Exception:
            pass  # Likely duplicate

    return {"created": created}


async def _table_exists(table_name: str) -> bool:
    """Check if a table exists in the database."""
    result = await db.fetch_one(
        """SELECT EXISTS (
            SELECT FROM information_schema.tables
            WHERE table_schema = 'public' AND table_name = $1
        )""",
        table_name,
    )
    return result.get("exists", False) if result else False
