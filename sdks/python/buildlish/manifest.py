"""
Auto-generate a manifest from Python models.

Skip writing manifest.json entirely — generate it from code:

    from buildlish import create_buildlish_service, generate_manifest

    app = create_buildlish_service(
        manifest=generate_manifest(
            code="warehouse",
            name="Warehouse Management",
            models=[Warehouse, WarehouseLocation],
            app={"icon": "box", "color": "#f59e0b", "category": "Operations"},
        ),
        models=[Warehouse, WarehouseLocation],
    )
"""

from __future__ import annotations
import os
from typing import Any

from .model import BaseModel
from .views import auto_generate_views, _table_to_display_name, _field_to_label


def generate_manifest(
    code: str,
    name: str,
    models: list[type[BaseModel]],
    *,
    version: str = "1.0.0",
    description: str = "",
    app: dict[str, Any] | None = None,
    menus: list[dict[str, Any]] | None = None,
    port: int | None = None,
    dependencies: list[str] | None = None,
    auto_views: bool = True,
    auto_menus: bool = True,
) -> dict[str, Any]:
    """
    Generate a complete service manifest from Python model classes.

    Args:
        code: Module code (e.g., "warehouse")
        name: Display name (e.g., "Warehouse Management")
        models: List of BaseModel subclasses
        version: Semantic version
        description: Module description
        app: App definition (icon, color, category, etc.)
        menus: Custom menu definitions (overrides auto-generation)
        port: Service port (default from PORT env or 8001)
        dependencies: Module dependencies
        auto_views: Auto-generate list+form views from model schemas
        auto_menus: Auto-generate menus from model names
    """
    resolved_port = port or int(os.environ.get("PORT", "8001"))

    manifest: dict[str, Any] = {
        "code": code,
        "name": name,
        "version": version,
        "description": description or f"{name} module",
        "language": "python",
        "baseUrl": f"http://localhost:{resolved_port}",
        "port": resolved_port,
        "models": [m.get_table_name() for m in models],
        "dependencies": dependencies or [],
    }

    # App definition
    if app:
        manifest["app"] = {
            "name": app.get("name", name),
            "icon": app.get("icon", "box"),
            "color": app.get("color", "#6366f1"),
            "sequence": app.get("sequence", 50),
            "category": app.get("category", "Application"),
            "description": app.get("description", description or f"{name} module"),
        }

    # Views — auto-generate or use provided
    if auto_views:
        manifest["views"] = auto_generate_views(models)

    # Menus — auto-generate or use provided
    if menus:
        manifest["menus"] = menus
    elif auto_menus and len(models) > 0:
        manifest["menus"] = _auto_generate_menus(code, models)

    return manifest


def _auto_generate_menus(
    code: str, models: list[type[BaseModel]]
) -> list[dict[str, Any]]:
    """Generate a simple menu hierarchy from model names."""
    children: list[dict[str, Any]] = []

    for i, model in enumerate(models):
        table = model.get_table_name()
        display = _table_to_display_name(table)

        children.append({
            "name": display,
            "code": f"{code}_{table}",
            "model": display,
            "view_type": "list",
            "sequence": (i + 1) * 10,
        })

    if len(children) == 1:
        # Single model — flat menu (no group)
        return children

    # Multiple models — group with children
    return [{
        "name": code.replace("_", " ").title(),
        "code": f"{code}_root",
        "icon": "folder",
        "sequence": 10,
        "children": children,
    }]
