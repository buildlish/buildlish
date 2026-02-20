"""View definitions for the warehouse module — sent to gateway on registration."""

warehouse_list_view = {
    "id": "warehouse.list",
    "model": "Warehouse",
    "type": "list",
    "name": "Warehouses",
    "is_active": True,
    "sequence": 10,
    "definition": {
        "model": "Warehouse",
        "type": "list",
        "title": "Warehouses",
        "fields": [
            {"name": "name", "label": "Name", "type": "string", "sortable": True, "searchable": True},
            {"name": "code", "label": "Code", "type": "string", "sortable": True},
            {"name": "warehouseType", "label": "Type", "type": "selection", "sortable": True},
            {"name": "city", "label": "City", "type": "string"},
            {"name": "managerId", "label": "Manager", "type": "many2one", "relation": "users"},
            {"name": "companyId", "label": "Company", "type": "many2one", "relation": "companies"},
            {"name": "isActive", "label": "Active", "type": "boolean"},
        ],
        "defaultSort": {"name": "asc"},
    },
}

warehouse_form_view = {
    "id": "warehouse.form",
    "model": "Warehouse",
    "type": "form",
    "name": "Warehouse",
    "is_active": True,
    "sequence": 10,
    "definition": {
        "model": "Warehouse",
        "type": "form",
        "title": "Warehouse",
        "fields": [
            {"name": "name", "label": "Name", "type": "string", "required": True},
            {"name": "code", "label": "Code", "type": "string", "required": True},
            {"name": "warehouseType", "label": "Type", "type": "selection", "selection": [
                ["internal", "Internal"],
                ["external", "External"],
                ["transit", "Transit"],
                ["dropship", "Drop Shipping"],
            ]},
            {"name": "companyId", "label": "Company", "type": "many2one", "relation": "companies"},
            {"name": "managerId", "label": "Manager", "type": "many2one", "relation": "users"},
            {"name": "address", "label": "Address", "type": "text"},
            {"name": "city", "label": "City", "type": "string"},
            {"name": "country", "label": "Country", "type": "string"},
            {"name": "phone", "label": "Phone", "type": "phone"},
            {"name": "email", "label": "Email", "type": "email"},
            {"name": "isActive", "label": "Active", "type": "boolean"},
            {"name": "notes", "label": "Notes", "type": "text"},
        ],
        "layout": {
            "header": [
                {"columns": 2, "fields": ["name", "code"]},
            ],
            "tabs": [
                {
                    "name": "General",
                    "groups": [
                        {"string": "Information", "columns": 2, "fields": ["warehouseType", "companyId", "managerId", "isActive"]},
                        {"string": "Address", "columns": 2, "fields": ["address", "city", "country", "phone", "email"]},
                    ],
                },
                {
                    "name": "Notes",
                    "groups": [
                        {"fields": ["notes"]},
                    ],
                },
            ],
        },
    },
}

location_list_view = {
    "id": "warehouselocation.list",
    "model": "WarehouseLocation",
    "type": "list",
    "name": "Warehouse Locations",
    "is_active": True,
    "sequence": 10,
    "definition": {
        "model": "WarehouseLocation",
        "type": "list",
        "title": "Warehouse Locations",
        "fields": [
            {"name": "name", "label": "Name", "type": "string", "sortable": True, "searchable": True},
            {"name": "code", "label": "Code", "type": "string", "sortable": True},
            {"name": "warehouseId", "label": "Warehouse", "type": "many2one", "relation": "warehouses"},
            {"name": "locationType", "label": "Type", "type": "selection", "sortable": True},
            {"name": "aisle", "label": "Aisle", "type": "string"},
            {"name": "rack", "label": "Rack", "type": "string"},
            {"name": "shelf", "label": "Shelf", "type": "string"},
            {"name": "isActive", "label": "Active", "type": "boolean"},
        ],
        "defaultSort": {"name": "asc"},
    },
}

location_form_view = {
    "id": "warehouselocation.form",
    "model": "WarehouseLocation",
    "type": "form",
    "name": "Warehouse Location",
    "is_active": True,
    "sequence": 10,
    "definition": {
        "model": "WarehouseLocation",
        "type": "form",
        "title": "Warehouse Location",
        "fields": [
            {"name": "name", "label": "Name", "type": "string", "required": True},
            {"name": "code", "label": "Code", "type": "string", "required": True},
            {"name": "warehouseId", "label": "Warehouse", "type": "many2one", "relation": "warehouses", "required": True},
            {"name": "parentId", "label": "Parent Location", "type": "many2one", "relation": "warehouse_locations"},
            {"name": "locationType", "label": "Type", "type": "selection", "selection": [
                ["internal", "Internal"],
                ["input", "Input"],
                ["output", "Output"],
                ["transit", "Transit"],
                ["scrap", "Scrap"],
                ["return", "Return"],
            ]},
            {"name": "aisle", "label": "Aisle", "type": "string"},
            {"name": "rack", "label": "Rack", "type": "string"},
            {"name": "shelf", "label": "Shelf", "type": "string"},
            {"name": "bin", "label": "Bin", "type": "string"},
            {"name": "isActive", "label": "Active", "type": "boolean"},
        ],
        "layout": {
            "header": [
                {"columns": 2, "fields": ["name", "code"]},
            ],
            "tabs": [
                {
                    "name": "General",
                    "groups": [
                        {"string": "Location", "columns": 2, "fields": ["warehouseId", "parentId", "locationType", "isActive"]},
                        {"string": "Coordinates", "columns": 4, "fields": ["aisle", "rack", "shelf", "bin"]},
                    ],
                },
            ],
        },
    },
}

# All views exported for the service factory
all_views = [
    warehouse_list_view,
    warehouse_form_view,
    location_list_view,
    location_form_view,
]
