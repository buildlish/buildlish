"""Local model registry — mirrors packages/core/src/model/registry.ts"""

from __future__ import annotations
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from .model import BaseModel


class _ModelRegistry:
    def __init__(self) -> None:
        self._models: dict[str, type[BaseModel]] = {}

    def register(self, table_name: str, model_class: type[BaseModel]) -> None:
        self._models[table_name] = model_class

    def get(self, table_name: str) -> type[BaseModel] | None:
        return self._models.get(table_name)

    def get_all(self) -> dict[str, type[BaseModel]]:
        return dict(self._models)

    def has(self, table_name: str) -> bool:
        return table_name in self._models

    def clear(self) -> None:
        self._models.clear()


ModelRegistry = _ModelRegistry()
