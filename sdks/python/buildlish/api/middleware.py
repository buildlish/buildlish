"""
Internal auth middleware for FastAPI.
Reads X-* headers from gateway proxy and sets TenantContext.
Mirrors packages/core/src/service/internalAuth.ts
"""

from __future__ import annotations
import hmac
import json
import os
from typing import Any

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

from ..tenant import TenantContext, TenantInfo


class InternalAuthMiddleware(BaseHTTPMiddleware):
    """Verifies internal secret and builds TenantContext from X-* headers."""

    def __init__(self, app: Any, internal_secret: str | None = None) -> None:
        super().__init__(app)
        self.secret = internal_secret or os.environ.get("INTERNAL_SECRET", "")

    async def dispatch(self, request: Request, call_next):
        # Skip for health/manifest endpoints
        if request.url.path in ("/health", "/manifest"):
            return await call_next(request)

        # Verify shared secret (timing-safe comparison)
        if self.secret:
            req_secret = request.headers.get("x-internal-secret", "")
            if not hmac.compare_digest(req_secret, self.secret):
                return JSONResponse(
                    status_code=403,
                    content={"success": False, "error": "Invalid internal secret", "code": "FORBIDDEN"},
                )

        # Build TenantInfo from headers
        tenant_id = (
            request.headers.get("x-tenant-id")
            or os.environ.get("DEFAULT_TENANT_ID")
            or "00000000-0000-0000-0000-000000000000"
        )

        permissions: list[str] = []
        groups: list[str] = []
        try:
            perm_header = request.headers.get("x-permissions", "")
            if perm_header:
                permissions = json.loads(perm_header)
        except (json.JSONDecodeError, TypeError):
            pass
        try:
            group_header = request.headers.get("x-groups", "")
            if group_header:
                groups = json.loads(group_header)
        except (json.JSONDecodeError, TypeError):
            pass

        info = TenantInfo(
            tenant_id=tenant_id,
            user_id=request.headers.get("x-user-id"),
            permissions=permissions,
            groups=groups,
            locale=request.headers.get("x-locale", "en_US"),
            company_id=request.headers.get("x-company-id"),
            department_id=request.headers.get("x-department-id"),
            branch_id=request.headers.get("x-branch-id"),
        )

        # Distributed tracing — propagate X-Request-Id
        trace_id = request.headers.get("x-request-id", "")
        span_id = request.headers.get("x-span-id", "")

        token = TenantContext.set(info)
        try:
            response = await call_next(request)
            # Echo trace headers back
            if trace_id:
                response.headers["X-Request-Id"] = trace_id
            if span_id:
                response.headers["X-Span-Id"] = span_id
            return response
        finally:
            TenantContext.reset(token)
