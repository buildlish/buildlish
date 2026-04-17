"""Tenant context using contextvars — mirrors packages/core/src/database/tenant.ts"""

from __future__ import annotations
from contextvars import ContextVar
from dataclasses import dataclass, field
from typing import Any


@dataclass
class TenantInfo:
    tenant_id: str = "00000000-0000-0000-0000-000000000000"
    user_id: str | None = None
    permissions: list[str] = field(default_factory=list)
    groups: list[str] = field(default_factory=list)
    locale: str = "en_US"
    company_id: str | None = None
    department_id: str | None = None
    branch_id: str | None = None


_tenant_var: ContextVar[TenantInfo | None] = ContextVar("tenant_context", default=None)


class _TenantContext:
    """Singleton tenant context manager using contextvars."""

    def get_current(self) -> TenantInfo | None:
        return _tenant_var.get()

    def get_tenant_id(self) -> str:
        t = self.get_current()
        return t.tenant_id if t else "00000000-0000-0000-0000-000000000000"

    def get_user_id(self) -> str | None:
        t = self.get_current()
        return t.user_id if t else None

    def get_locale(self) -> str:
        t = self.get_current()
        return t.locale if t else "en_US"

    def has_permission(self, permission: str) -> bool:
        t = self.get_current()
        if not t or not t.permissions:
            return False
        return permission in t.permissions

    def set(self, info: TenantInfo) -> Any:
        """Set tenant context and return the token for reset."""
        return _tenant_var.set(info)

    def reset(self, token: Any) -> None:
        """Reset tenant context to previous value."""
        _tenant_var.reset(token)


TenantContext = _TenantContext()
