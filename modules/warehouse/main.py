"""
Warehouse microservice entry point.

Usage:
    cd modules/warehouse
    pip install ../../sdks/python
    uvicorn main:app --port 8001

Environment variables:
    DATABASE_URL     — shared PostgreSQL connection string
    GATEWAY_URL      — gateway URL (default http://localhost:3000)
    INTERNAL_SECRET  — shared secret for service-to-service auth
"""

import logging
import sys
from pathlib import Path

# Ensure the SDK is importable (for development without pip install)
sdk_path = str(Path(__file__).parent.parent.parent / "sdks" / "python")
if sdk_path not in sys.path:
    sys.path.insert(0, sdk_path)

from tedred import create_tedred_service
from models import Warehouse, WarehouseLocation
from views.warehouse_views import all_views

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(name)s] %(levelname)s: %(message)s")

app = create_tedred_service(
    manifest_path="./manifest.json",
    models=[Warehouse, WarehouseLocation],
    views=all_views,
)
