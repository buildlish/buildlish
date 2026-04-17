"""
API request handlers — mirrors packages/core/src/api/handlers/*.ts

Each handler receives a model class and request, returns a dict for JSON response.
"""

from __future__ import annotations
import math
from typing import Any

from fastapi import Request
from ..model import BaseModel


def _safe_int(value: str | None, default: int) -> int:
    """Parse an integer from a string, returning default on failure."""
    if value is None:
        return default
    try:
        return int(value)
    except (ValueError, TypeError):
        return default


async def handle_list(model_class: type[BaseModel], request: Request) -> dict[str, Any]:
    """GET /api/v1/:model — List records with pagination."""
    params = request.query_params
    page = max(_safe_int(params.get("page"), 1), 1)
    limit = max(min(_safe_int(params.get("limit"), 20), 100), 1)  # clamp to [1, 100]
    offset = (page - 1) * limit

    # Parse where filter
    where: dict[str, Any] | None = None
    filter_str = params.get("filter")
    if filter_str:
        import json
        try:
            where = json.loads(filter_str)
        except json.JSONDecodeError:
            return {"success": False, "error": "Invalid filter JSON", "__status": 400}

    # Parse order_by
    order_by: dict[str, str] | None = None
    sort_str = params.get("sort")
    if sort_str:
        import json
        try:
            order_by = json.loads(sort_str)
        except json.JSONDecodeError:
            return {"success": False, "error": "Invalid sort JSON", "__status": 400}

    data = await model_class.find_all(where=where, order_by=order_by, limit=limit, offset=offset)
    total = await model_class.count(where=where)
    total_pages = math.ceil(total / limit) if limit > 0 else 0

    return {
        "success": True,
        "data": data,
        "total": total,
        "limit": limit,
        "offset": offset,
        "count": len(data),
        "meta": {
            "total": total,
            "page": page,
            "limit": limit,
            "pages": total_pages,
            "hasNext": page < total_pages,
            "hasPrevious": page > 1,
        },
    }


async def handle_get(model_class: type[BaseModel], id: str) -> dict[str, Any]:
    """GET /api/v1/:model/:id — Get record by ID."""
    record = await model_class.find_by_id(id)
    if not record:
        return {"success": False, "error": "Record not found", "__status": 404}
    return {"success": True, "data": record}


async def handle_create(model_class: type[BaseModel], request: Request) -> dict[str, Any]:
    """POST /api/v1/:model — Create a record."""
    body = await request.json()

    # Strip timestamp fields
    for key in ("created_at", "updated_at", "createdAt", "updatedAt", "id"):
        body.pop(key, None)

    record = await model_class.create(body)
    return {"success": True, "data": record, "__status": 201}


async def handle_update(model_class: type[BaseModel], id: str, request: Request) -> dict[str, Any]:
    """PUT /api/v1/:model/:id — Full update."""
    body = await request.json()
    record = await model_class.update(id, body)
    if not record:
        return {"success": False, "error": "Record not found", "__status": 404}
    return {"success": True, "data": record}


async def handle_partial_update(model_class: type[BaseModel], id: str, request: Request) -> dict[str, Any]:
    """PATCH /api/v1/:model/:id — Partial update."""
    return await handle_update(model_class, id, request)


async def handle_delete(model_class: type[BaseModel], id: str) -> dict[str, Any]:
    """DELETE /api/v1/:model/:id — Delete record."""
    existing = await model_class.find_by_id(id)
    if not existing:
        return {"success": False, "error": "Record not found", "__status": 404}
    await model_class.delete(id)
    return {"success": True, "message": "Record deleted"}


async def handle_count(model_class: type[BaseModel], request: Request) -> dict[str, Any]:
    """GET /api/v1/:model/count — Count records."""
    where: dict[str, Any] | None = None
    filter_str = request.query_params.get("filter")
    if filter_str:
        import json
        try:
            where = json.loads(filter_str)
        except json.JSONDecodeError:
            return {"success": False, "error": "Invalid filter JSON", "__status": 400}

    count = await model_class.count(where=where)
    return {"success": True, "data": count, "count": count}


async def handle_list_actions(model_class: type[BaseModel]) -> dict[str, Any]:
    """GET /api/v1/:model/actions — List server actions."""
    actions = getattr(model_class, "actions", {})
    action_list = []
    for name, definition in actions.items():
        action_list.append({
            "name": name,
            "label": definition.get("label", name),
            "confirm": definition.get("confirm"),
            "multi": definition.get("multi", False),
        })
    return {"success": True, "data": action_list}


# Actions that are safe to call as server actions (must be declared in model.actions)
async def handle_action(model_class: type[BaseModel], method: str, request: Request) -> dict[str, Any]:
    """POST /api/v1/:model/action/:method — Execute a server action."""
    # Validate that the action is declared in the model's actions dict
    actions = getattr(model_class, "actions", {})
    if method not in actions:
        return {"success": False, "error": f"Action '{method}' not found", "__status": 404}

    action_method = getattr(model_class, method, None)
    if not action_method or not callable(action_method):
        return {"success": False, "error": f"Action '{method}' not implemented", "__status": 404}

    body = await request.json()
    ids = body.get("ids", [])
    params = body.get("params", {})

    result = await action_method(ids=ids, params=params)
    return {"success": True, "data": result}


async def handle_onchange(model_class: type[BaseModel], request: Request) -> dict[str, Any]:
    """POST /api/v1/:model/onchange — Execute onchange handlers."""
    body = await request.json()
    record = body.get("record", {})
    changes = body.get("changes", {})

    onchange_map: dict[str, str] = getattr(model_class, "onchange", {})
    values: dict[str, Any] = {}

    for field, method_name in onchange_map.items():
        if field in changes:
            handler = getattr(model_class, method_name, None)
            if handler and callable(handler):
                result = await handler(record=record, changes=changes)
                if isinstance(result, dict):
                    values.update(result)

    return {"success": True, "values": values}
