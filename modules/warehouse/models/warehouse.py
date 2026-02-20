"""Warehouse model — main warehouse entity."""

from tedred import BaseModel, model


@model("warehouses", timestamps=True, soft_delete=True)
class Warehouse(BaseModel):
    __schema__ = {
        "id": {"type": "uuid", "primary": True, "default": "gen_random_uuid()"},
        "name": {"type": "string", "required": True, "length": 200},
        "code": {"type": "string", "required": True, "length": 50, "unique": True},
        "companyId": {
            "type": "uuid",
            "reference": {"table": "companies", "field": "id"},
        },
        "managerId": {
            "type": "uuid",
            "reference": {"table": "users", "field": "id"},
        },
        "address": {"type": "text"},
        "city": {"type": "string", "length": 100},
        "country": {"type": "string", "length": 100},
        "phone": {"type": "phone"},
        "email": {"type": "email"},
        "warehouseType": {
            "type": "selection",
            "selection": [
                ["internal", "Internal"],
                ["external", "External"],
                ["transit", "Transit"],
                ["dropship", "Drop Shipping"],
            ],
            "default": "internal",
        },
        "isActive": {"type": "boolean", "default": True},
        "notes": {"type": "text"},
    }

    @classmethod
    async def before_create(cls, data: dict) -> dict:
        # Auto-generate code from name if not provided
        if not data.get("code") and data.get("name"):
            data["code"] = data["name"].upper().replace(" ", "_")[:20]
        return data
