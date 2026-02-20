"""Warehouse Location model — storage locations within a warehouse."""

from tedred import BaseModel, model


@model("warehouse_locations", timestamps=True, soft_delete=True)
class WarehouseLocation(BaseModel):
    __schema__ = {
        "id": {"type": "uuid", "primary": True, "default": "gen_random_uuid()"},
        "name": {"type": "string", "required": True, "length": 200},
        "code": {"type": "string", "required": True, "length": 50},
        "warehouseId": {
            "type": "uuid",
            "required": True,
            "reference": {"table": "warehouses", "field": "id"},
        },
        "parentId": {
            "type": "uuid",
            "reference": {"table": "warehouse_locations", "field": "id"},
        },
        "locationType": {
            "type": "selection",
            "selection": [
                ["internal", "Internal"],
                ["input", "Input"],
                ["output", "Output"],
                ["transit", "Transit"],
                ["scrap", "Scrap"],
                ["return", "Return"],
            ],
            "default": "internal",
        },
        "aisle": {"type": "string", "length": 20},
        "rack": {"type": "string", "length": 20},
        "shelf": {"type": "string", "length": 20},
        "bin": {"type": "string", "length": 20},
        "isActive": {"type": "boolean", "default": True},
    }

    @classmethod
    async def before_create(cls, data: dict) -> dict:
        # Auto-generate code from location parts
        if not data.get("code"):
            parts = [
                data.get("aisle", ""),
                data.get("rack", ""),
                data.get("shelf", ""),
                data.get("bin", ""),
            ]
            generated = "-".join(p for p in parts if p)
            data["code"] = generated or data.get("name", "LOC")[:20]
        return data
