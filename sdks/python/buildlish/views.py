"""
Auto-generate view definitions from Python model schemas.

Produces list + form views that work with the Buildlish frontend out of the box.
"""

from __future__ import annotations
from typing import Any

from .model import BaseModel
from .fields import FieldDefinition


# Field types that should be hidden from list views (too wide or internal)
_LIST_HIDDEN_TYPES = {"text", "html", "markdown", "richtext", "json", "jsonb", "binary", "file", "image", "password", "properties"}

# Fields that are always hidden (system fields)
_SYSTEM_FIELDS = {"id", "created_at", "updated_at", "created_by", "updated_by", "deleted_at", "company_id", "tenant_id"}

# Max columns in list view
_MAX_LIST_COLUMNS = 8


def auto_generate_views(models: list[type[BaseModel]]) -> list[dict[str, Any]]:
    """
    Generate default list + form views from model schemas.

    Returns a list of view definitions ready to send to the gateway.
    """
    views: list[dict[str, Any]] = []

    for model in models:
        table = model.get_table_name()
        schema = model.__schema__
        name = _table_to_display_name(table)

        list_view = _generate_list_view(table, name, schema)
        form_view = _generate_form_view(table, name, schema)

        views.append(list_view)
        views.append(form_view)

    return views


def _generate_list_view(table: str, name: str, schema: dict[str, dict]) -> dict:
    """Generate a list view with the most important fields."""
    fields = {}
    count = 0

    for field_name, field_def in schema.items():
        if field_name in _SYSTEM_FIELDS:
            continue
        if FieldDefinition.is_virtual(field_def):
            continue
        if field_def.get("type") in _LIST_HIDDEN_TYPES:
            continue
        if field_def.get("primary"):
            continue
        if count >= _MAX_LIST_COLUMNS:
            break

        fields[field_name] = _build_field_widget(field_name, field_def)
        count += 1

    return {
        "id": f"{table}.list",
        "model": name,
        "type": "list",
        "definition": {
            "model": name,
            "type": "list",
            "name": f"{name} List",
            "fields": fields,
            "search": True,
            "create": True,
            "edit": True,
            "delete": True,
        },
    }


def _generate_form_view(table: str, name: str, schema: dict[str, dict]) -> dict:
    """Generate a form view with all editable fields in a sensible layout."""
    fields = {}

    for field_name, field_def in schema.items():
        if field_name in _SYSTEM_FIELDS:
            continue
        if field_def.get("primary"):
            continue

        fields[field_name] = _build_field_widget(field_name, field_def)

    # Build auto-layout: header group with important fields, details in a tab
    header_fields = []
    detail_fields = []

    for field_name, field_def in schema.items():
        if field_name in _SYSTEM_FIELDS or field_def.get("primary"):
            continue
        if FieldDefinition.is_virtual(field_def):
            detail_fields.append(field_name)
            continue

        ftype = field_def.get("type", "string")
        if ftype in _LIST_HIDDEN_TYPES:
            detail_fields.append(field_name)
        else:
            header_fields.append(field_name)

    layout: dict[str, Any] = {}
    if header_fields:
        layout["header"] = [{"columns": 2, "fields": header_fields}]
    if detail_fields:
        layout["tabs"] = [{"name": "Details", "groups": [{"columns": 2, "fields": detail_fields}]}]

    return {
        "id": f"{table}.form",
        "model": name,
        "type": "form",
        "definition": {
            "model": name,
            "type": "form",
            "name": f"{name} Form",
            "fields": fields,
            "layout": layout if (layout.get("header") or layout.get("tabs")) else None,
            "edit": True,
            "create": True,
            "delete": True,
        },
    }


def _build_field_widget(field_name: str, field_def: dict) -> dict:
    """Build a field widget definition for the frontend."""
    ftype = field_def.get("type", "string")
    widget: dict[str, Any] = {
        "name": field_name,
        "label": _field_to_label(field_name),
        "type": ftype,
    }

    if field_def.get("required"):
        widget["required"] = True
    if field_def.get("readonly") or field_def.get("compute"):
        widget["readonly"] = True
    if field_def.get("selection"):
        widget["selection"] = field_def["selection"]
    if field_def.get("enum"):
        widget["selection"] = [[v, v.replace("_", " ").title()] for v in field_def["enum"]]
    if field_def.get("reference"):
        widget["relation"] = field_def["reference"].get("table", "")

    return widget


def _table_to_display_name(table: str) -> str:
    """Convert table name to display name: 'crm_leads' → 'CrmLead'"""
    parts = table.rstrip("s").split("_")
    return "".join(p.capitalize() for p in parts)


def _field_to_label(field_name: str) -> str:
    """Convert field name to label: 'companyName' → 'Company Name', 'user_id' → 'User'"""
    # Handle camelCase
    import re
    label = re.sub(r"([a-z])([A-Z])", r"\1 \2", field_name)
    # Handle snake_case
    label = label.replace("_", " ")
    # Remove trailing ' id' for FK fields
    if label.lower().endswith(" id"):
        label = label[:-3]
    return label.strip().title()
