"""
Buildlish Python SDK CLI — scaffold new modules.

Usage:
    python -m buildlish init my_module --models Product,Category
    python -m buildlish init warehouse --models Warehouse,Location --port 8005
"""

from __future__ import annotations
import argparse
import os
import json
import sys
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(
        prog="buildlish",
        description="Buildlish Python SDK CLI",
    )
    subparsers = parser.add_subparsers(dest="command")

    # init command
    init_parser = subparsers.add_parser("init", help="Scaffold a new Python module")
    init_parser.add_argument("name", help="Module name (e.g., warehouse)")
    init_parser.add_argument(
        "--models", "-m",
        help="Comma-separated model names (e.g., Product,Category)",
        default="",
    )
    init_parser.add_argument("--port", "-p", type=int, default=8001, help="Service port")
    init_parser.add_argument("--icon", default="box", help="App icon (lucide icon name)")
    init_parser.add_argument("--color", default="#6366f1", help="App color (hex)")
    init_parser.add_argument(
        "--output", "-o",
        help="Output directory (default: ./<name>)",
        default=None,
    )

    args = parser.parse_args()

    if args.command == "init":
        scaffold_module(args)
    else:
        parser.print_help()


def scaffold_module(args):
    name = args.name.lower().replace("-", "_")
    models = [m.strip() for m in args.models.split(",") if m.strip()] if args.models else ["Item"]
    port = args.port
    output_dir = Path(args.output or f"./{name}")

    if output_dir.exists():
        print(f"Error: Directory '{output_dir}' already exists")
        sys.exit(1)

    print(f"Scaffolding module: {name}")
    print(f"  Models: {', '.join(models)}")
    print(f"  Port: {port}")
    print(f"  Output: {output_dir}")

    # Create directory structure
    (output_dir / "models").mkdir(parents=True)
    (output_dir / "data").mkdir()

    # Generate manifest.json
    manifest = {
        "name": name.replace("_", " ").title(),
        "code": name,
        "version": "1.0.0",
        "description": f"{name.replace('_', ' ').title()} module",
        "language": "python",
        "port": port,
        "models": [_to_table_name(name, m) for m in models],
        "dependencies": [],
        "app": {
            "name": name.replace("_", " ").title(),
            "icon": args.icon,
            "color": args.color,
            "sequence": 50,
            "category": "Application",
            "description": f"{name.replace('_', ' ').title()} module",
        },
    }
    (output_dir / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")

    # Generate model files
    model_imports = []
    for model_name in models:
        class_name = model_name
        table_name = _to_table_name(name, model_name)
        file_name = _to_snake(model_name)

        model_code = _generate_model_file(class_name, table_name)
        (output_dir / "models" / f"{file_name}.py").write_text(model_code)
        model_imports.append((file_name, class_name))

    # Generate models/__init__.py
    init_lines = [f"from .{fname} import {cname}" for fname, cname in model_imports]
    init_lines.append("")
    init_lines.append(f"__all__ = [{', '.join(repr(c) for _, c in model_imports)}]")
    init_lines.append("")
    (output_dir / "models" / "__init__.py").write_text("\n".join(init_lines))

    # Generate main.py
    model_class_names = ", ".join(c for _, c in model_imports)
    main_code = f'''"""
{name.replace("_", " ").title()} — Buildlish Python microservice.

Usage:
    uvicorn main:app --port {port} --reload

Environment:
    DATABASE_URL=postgresql://buildlish:buildlish_secret@localhost:5432/buildlish
    GATEWAY_URL=http://localhost:3002
    INTERNAL_SECRET=buildlish-internal-secret-key-2024
"""

from buildlish import create_buildlish_service
from models import {model_class_names}

app = create_buildlish_service(
    manifest_path="./manifest.json",
    models=[{model_class_names}],
)
'''
    (output_dir / "main.py").write_text(main_code)

    # Generate requirements.txt
    requirements = """buildlish>=1.0.0
fastapi>=0.100.0
uvicorn>=0.23.0
asyncpg>=0.28.0
httpx>=0.25.0
"""
    (output_dir / "requirements.txt").write_text(requirements)

    # Generate demo data
    demo_data = f'''"""Demo seed data for {name}."""

SEED_DATA = [
    {{
        "model": "{manifest['models'][0]}",
        "noupdate": False,
        "records": [
            {{"xmlid": "demo_1", "name": "Sample {models[0]}"}},
        ],
    }},
]
'''
    (output_dir / "data" / "demo.py").write_text(demo_data)

    # Generate .env.example
    env_example = f"""DATABASE_URL=postgresql://buildlish:buildlish_secret@localhost:5432/buildlish
GATEWAY_URL=http://localhost:3002
INTERNAL_SECRET=buildlish-internal-secret-key-2024
PORT={port}
"""
    (output_dir / ".env.example").write_text(env_example)

    print(f"\nModule '{name}' created successfully!")
    print(f"\nNext steps:")
    print(f"  cd {output_dir}")
    print(f"  pip install -r requirements.txt")
    print(f"  cp .env.example .env")
    print(f"  uvicorn main:app --port {port} --reload")


def _generate_model_file(class_name: str, table_name: str) -> str:
    """Generate a Python model file."""
    return f'''"""
{class_name} model.
"""

from buildlish import BaseModel
from buildlish.decorators import model


@model(
    table_name="{table_name}",
    timestamps=True,
    soft_delete=True,
)
class {class_name}(BaseModel):
    __schema__ = {{
        "id": {{"type": "uuid", "primary": True, "default": "gen_random_uuid()"}},
        "name": {{"type": "string", "required": True, "length": 200}},
        "code": {{"type": "string", "length": 50, "unique": True}},
        "description": {{"type": "text"}},
        "active": {{"type": "boolean", "default": True}},
    }}

    @classmethod
    def get_table_name(cls) -> str:
        return "{table_name}"
'''


def _to_table_name(module_name: str, model_name: str) -> str:
    """Convert module + model name to table name: warehouse + Location → warehouse_locations."""
    snake = _to_snake(model_name)
    # Pluralize
    if snake.endswith("s") or snake.endswith("x") or snake.endswith("z"):
        plural = snake + "es"
    elif snake.endswith("y") and len(snake) > 1 and snake[-2] not in "aeiou":
        plural = snake[:-1] + "ies"
    else:
        plural = snake + "s"

    return f"{module_name}_{plural}"


def _to_snake(name: str) -> str:
    """Convert CamelCase to snake_case."""
    import re
    return re.sub(r"(?<!^)(?=[A-Z])", "_", name).lower()


if __name__ == "__main__":
    main()
