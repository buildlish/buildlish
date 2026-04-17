"""
Auto-mount FastAPI routes per model — mirrors packages/core/src/api/ApiRouter.ts

Generates the exact same REST contract as the TS ApiRouter.
"""

from __future__ import annotations
import logging
from typing import Any

from fastapi import APIRouter, FastAPI, Request
from fastapi.responses import JSONResponse

from ..model import BaseModel
from ..registry import ModelRegistry
from . import handlers

logger = logging.getLogger("buildlish")


def _make_response(result: dict[str, Any]) -> JSONResponse:
    """Create a JSONResponse, extracting __status if present."""
    status = result.pop("__status", 200)
    return JSONResponse(content=result, status_code=status)


def mount_model_routes(app: FastAPI, prefix: str = "/api/v1") -> None:
    """Mount CRUD + action routes for every registered model."""
    for table_name, model_class in ModelRegistry.get_all().items():
        _mount_single(app, prefix, table_name, model_class)
    logger.info(f"Mounted API routes for {len(ModelRegistry.get_all())} models under {prefix}")


def _mount_single(
    app: FastAPI,
    prefix: str,
    table_name: str,
    model_class: type[BaseModel],
) -> None:
    endpoint = f"{prefix}/{table_name}"
    router = APIRouter()

    # GET /api/v1/modelname — List
    @router.get(endpoint)
    async def list_records(request: Request, _mc: type = model_class) -> JSONResponse:  # type: ignore[assignment]
        result = await handlers.handle_list(_mc, request)
        return _make_response(result)

    # GET /api/v1/modelname/count — Count
    @router.get(f"{endpoint}/count")
    async def count_records(request: Request, _mc: type = model_class) -> JSONResponse:  # type: ignore[assignment]
        result = await handlers.handle_count(_mc, request)
        return _make_response(result)

    # GET /api/v1/modelname/actions — List actions
    @router.get(f"{endpoint}/actions")
    async def list_actions(_mc: type = model_class) -> JSONResponse:  # type: ignore[assignment]
        result = await handlers.handle_list_actions(_mc)
        return _make_response(result)

    # POST /api/v1/modelname/action/:method — Execute action
    @router.post(f"{endpoint}/action/{{method}}")
    async def execute_action(method: str, request: Request, _mc: type = model_class) -> JSONResponse:  # type: ignore[assignment]
        result = await handlers.handle_action(_mc, method, request)
        return _make_response(result)

    # POST /api/v1/modelname/onchange — Onchange
    @router.post(f"{endpoint}/onchange")
    async def onchange(request: Request, _mc: type = model_class) -> JSONResponse:  # type: ignore[assignment]
        result = await handlers.handle_onchange(_mc, request)
        return _make_response(result)

    # GET /api/v1/modelname/:id — Get by ID
    @router.get(f"{endpoint}/{{id}}")
    async def get_record(id: str, _mc: type = model_class) -> JSONResponse:  # type: ignore[assignment]
        result = await handlers.handle_get(_mc, id)
        return _make_response(result)

    # POST /api/v1/modelname — Create
    @router.post(endpoint)
    async def create_record(request: Request, _mc: type = model_class) -> JSONResponse:  # type: ignore[assignment]
        result = await handlers.handle_create(_mc, request)
        return _make_response(result)

    # PUT /api/v1/modelname/:id — Full update
    @router.put(f"{endpoint}/{{id}}")
    async def update_record(id: str, request: Request, _mc: type = model_class) -> JSONResponse:  # type: ignore[assignment]
        result = await handlers.handle_update(_mc, id, request)
        return _make_response(result)

    # PATCH /api/v1/modelname/:id — Partial update
    @router.patch(f"{endpoint}/{{id}}")
    async def partial_update(id: str, request: Request, _mc: type = model_class) -> JSONResponse:  # type: ignore[assignment]
        result = await handlers.handle_partial_update(_mc, id, request)
        return _make_response(result)

    # DELETE /api/v1/modelname/:id — Delete
    @router.delete(f"{endpoint}/{{id}}")
    async def delete_record(id: str, _mc: type = model_class) -> JSONResponse:  # type: ignore[assignment]
        result = await handlers.handle_delete(_mc, id)
        return _make_response(result)

    app.include_router(router)
    logger.info(f"  Mounted API: {table_name} → {endpoint}")
