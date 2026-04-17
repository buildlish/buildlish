"""
Service factory — mirrors packages/core/src/service/standalone.ts

Usage:
    from buildlish import create_buildlish_service
    from models import Warehouse, WarehouseLocation

    app = create_buildlish_service(
        manifest_path="./manifest.json",
        models=[Warehouse, WarehouseLocation],
    )
    # Run: uvicorn main:app --port 8001
"""

from __future__ import annotations
import json
import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

import httpx
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from starlette.requests import Request as StarletteRequest
from starlette.middleware.base import BaseHTTPMiddleware

from .model import BaseModel
from .views import auto_generate_views
from .api.middleware import InternalAuthMiddleware
from .api.router import mount_model_routes
from . import database as db

logger = logging.getLogger("buildlish")

MAX_BODY_SIZE = 2 * 1024 * 1024  # 2MB


class MaxBodySizeMiddleware(BaseHTTPMiddleware):
    """Reject requests with bodies larger than MAX_BODY_SIZE bytes."""

    async def dispatch(self, request: StarletteRequest, call_next):
        content_length = request.headers.get("content-length")
        if content_length and int(content_length) > MAX_BODY_SIZE:
            return JSONResponse(
                status_code=413,
                content={"success": False, "error": f"Request body too large (max {MAX_BODY_SIZE // (1024*1024)}MB)"},
            )
        return await call_next(request)


def create_buildlish_service(
    *,
    manifest_path: str | None = None,
    manifest: dict[str, Any] | None = None,
    models: list[type[BaseModel]],
    views: list[dict[str, Any]] | None = None,
) -> FastAPI:
    """
    Create a FastAPI application that acts as a Buildlish microservice.

    On startup it:
    1. Connects to the shared PostgreSQL database
    2. Creates tables for all registered models
    3. Registers with the gateway
    """
    # Load manifest
    if manifest is None and manifest_path:
        raw = json.loads(Path(manifest_path).read_text())
        manifest = raw
    if manifest is None:
        raise ValueError("Either manifest_path or manifest must be provided")

    code = manifest["code"]
    port = manifest.get("port", 8001)
    gateway_url = os.environ.get("GATEWAY_URL", manifest.get("gatewayUrl", "http://localhost:3000"))
    internal_secret = os.environ.get("INTERNAL_SECRET", "")

    # Build model table name list
    model_tables = [m.get_table_name() for m in models]
    manifest.setdefault("models", model_tables)
    manifest.setdefault("baseUrl", f"http://localhost:{port}")
    manifest.setdefault("language", "python")

    # Attach views — use provided, or auto-generate from model schemas
    if views:
        manifest["views"] = views
    elif "views" not in manifest:
        manifest["views"] = auto_generate_views(models)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        # ── Startup ──
        logger.info(f"Starting service: {code}")

        # 1. Connect to DB
        await db.get_pool()
        logger.info("Database connected")

        # 2. Create tables
        for model_class in models:
            try:
                await model_class.create_table()
            except Exception as e:
                if "already exists" not in str(e):
                    logger.warning(f"Table creation issue for {model_class.get_table_name()}: {e}")

        # 3. Mount API routes
        mount_model_routes(app)

        # 4. Register with gateway (with auto-reconnect)
        registered = await _register_with_gateway(manifest, gateway_url, internal_secret)
        reconnect_task = None
        if not registered:
            import asyncio
            async def _reconnect_loop():
                max_retries = 30
                for attempt in range(max_retries):
                    await asyncio.sleep(10)
                    if await _register_with_gateway(manifest, gateway_url, internal_secret):
                        logger.info("Gateway reconnect succeeded")
                        return
                    logger.info(f"Gateway retry {attempt + 1}/{max_retries}")
                logger.warning(f"Failed to register with gateway after {max_retries} attempts")
            reconnect_task = asyncio.create_task(_reconnect_loop())

        yield

        if reconnect_task and not reconnect_task.done():
            reconnect_task.cancel()

        # ── Shutdown ──
        await _deregister_from_gateway(code, gateway_url, internal_secret)
        await db.close_pool()
        logger.info(f"Service {code} shut down")

    app = FastAPI(
        title=f"Buildlish — {manifest.get('name', code)}",
        version=manifest.get("version", "1.0.0"),
        lifespan=lifespan,
    )

    # CORS
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Body size limit (must be before auth to reject early)
    app.add_middleware(MaxBodySizeMiddleware)

    # Internal auth
    app.add_middleware(InternalAuthMiddleware, internal_secret=internal_secret)

    # Deep health check — verifies DB connectivity
    _start_time = __import__("time").time()

    @app.get("/health")
    async def health():
        import time as _time
        checks: dict[str, str] = {}
        healthy = True

        # Database
        try:
            pool = await db.get_pool()
            await pool.fetchval("SELECT 1")
            checks["database"] = "ok"
        except Exception:
            checks["database"] = "error"
            healthy = False

        return JSONResponse(
            status_code=200 if healthy else 503,
            content={
                "status": "ok" if healthy else "degraded",
                "service": code,
                "uptime": int(_time.time() - _start_time),
                "checks": checks,
            },
        )

    # Manifest endpoint
    @app.get("/manifest")
    async def get_manifest():
        return manifest

    return app


async def _register_with_gateway(
    manifest: dict[str, Any],
    gateway_url: str,
    internal_secret: str,
) -> bool:
    try:
        headers: dict[str, str] = {"content-type": "application/json"}
        if internal_secret:
            headers["x-internal-secret"] = internal_secret

        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.post(
                f"{gateway_url}/internal/services/register",
                json=manifest,
                headers=headers,
            )
            if res.status_code < 300:
                logger.info(f"Registered with gateway at {gateway_url}")
                return True
            else:
                logger.warning(f"Gateway registration returned {res.status_code}: {res.text}")
                return False
    except Exception as e:
        logger.warning(f"Could not register with gateway ({gateway_url}): {e}")
        return False


async def _deregister_from_gateway(
    code: str,
    gateway_url: str,
    internal_secret: str,
) -> None:
    try:
        headers: dict[str, str] = {}
        if internal_secret:
            headers["x-internal-secret"] = internal_secret

        async with httpx.AsyncClient(timeout=5.0) as client:
            await client.delete(
                f"{gateway_url}/internal/services/{code}",
                headers=headers,
            )
    except Exception:
        pass  # Best effort
