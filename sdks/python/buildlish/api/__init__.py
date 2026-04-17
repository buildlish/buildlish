"""API sub-package for auto-mounting FastAPI routes."""

from .router import mount_model_routes
from .middleware import InternalAuthMiddleware

__all__ = ["mount_model_routes", "InternalAuthMiddleware"]
