"""Model decorators — mirrors @Model({ tableName }) from TS."""

from __future__ import annotations
from typing import Any
from .registry import ModelRegistry


def model(
    table_name: str,
    *,
    timestamps: bool = True,
    soft_delete: bool = True,
    multi_tenant: bool = False,
    acl: bool = True,
    audit: bool = True,
) -> Any:
    """
    Class decorator to register a model.

    Usage:
        @model("warehouses", timestamps=True, soft_delete=True)
        class Warehouse(BaseModel):
            __schema__ = { ... }
    """
    def decorator(cls: Any) -> Any:
        cls._table_name = table_name
        cls._options = {
            "timestamps": timestamps,
            "softDelete": soft_delete,
            "multiTenant": multi_tenant,
            "acl": acl,
            "audit": audit,
        }
        # Register in model registry
        ModelRegistry.register(table_name, cls)
        return cls
    return decorator
