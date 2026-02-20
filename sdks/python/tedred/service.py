"""
Service factory — mirrors packages/core/src/service/standalone.ts

Usage:
    from tedred import create_tedred_service
    from models import Warehouse, WarehouseLocation

    app = create_tedred_service(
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

from .model import BaseModel
from .api.middleware import InternalAuthMiddleware
from .api.router import mount_model_routes
from . import database as db

logger = logging.getLogger("tedred")


def create_tedred_service(
    *,
    manifest_path: str | None = None,
    manifest: dict[str, Any] | None = None,
    models: list[type[BaseModel]],
    views: list[dict[str, Any]] | None = None,
) -> FastAPI:
    """
    Create a FastAPI application that acts as a Tedred ERP microservice.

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

    # Attach views if provided
    if views:
        manifest["views"] = views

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

        # 4. Register with gateway
        await _register_with_gateway(manifest, gateway_url, internal_secret)

        yield

        # ── Shutdown ──
        await _deregister_from_gateway(code, gateway_url, internal_secret)
        await db.close_pool()
        logger.info(f"Service {code} shut down")

    app = FastAPI(
        title=f"Tedred ERP — {manifest.get('name', code)}",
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

    # Internal auth
    app.add_middleware(InternalAuthMiddleware, internal_secret=internal_secret)

    # Health endpoint
    @app.get("/health")
    async def health():
        return {"status": "ok", "service": code}

    # Manifest endpoint
    @app.get("/manifest")
    async def get_manifest():
        return manifest

    return app


async def _register_with_gateway(
    manifest: dict[str, Any],
    gateway_url: str,
    internal_secret: str,
) -> None:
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
            else:
                logger.warning(f"Gateway registration returned {res.status_code}: {res.text}")
    except Exception as e:
        logger.warning(f"Could not register with gateway ({gateway_url}): {e}")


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
