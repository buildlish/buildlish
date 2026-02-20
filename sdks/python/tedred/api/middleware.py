"""
Internal auth middleware for FastAPI.
Reads X-* headers from gateway proxy and sets TenantContext.
Mirrors packages/core/src/service/internalAuth.ts
"""

from __future__ import annotations
import json
import os

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

from ..tenant import TenantContext, TenantInfo


class InternalAuthMiddleware(BaseHTTPMiddleware):
    """Verifies internal secret and builds TenantContext from X-* headers."""

    def __init__(self, app: any, internal_secret: str | None = None) -> None:
        super().__init__(app)
        self.secret = internal_secret or os.environ.get("INTERNAL_SECRET", "")

    async def dispatch(self, request: Request, call_next):
        # Skip for health/manifest endpoints
        if request.url.path in ("/health", "/manifest"):
            return await call_next(request)

        # Verify shared secret
        if self.secret:
            req_secret = request.headers.get("x-internal-secret", "")
            if req_secret != self.secret:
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

        token = TenantContext.set(info)
        try:
            response = await call_next(request)
            return response
        finally:
            TenantContext.reset(token)
