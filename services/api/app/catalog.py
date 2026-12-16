from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[3]
CATALOG_PATH = ROOT / "data" / "demo" / "catalog.json"


@lru_cache(maxsize=1)
def load_catalog() -> dict[str, Any]:
    with CATALOG_PATH.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def list_products(query: str | None = None, category: str | None = None) -> list[dict[str, Any]]:
    catalog = load_catalog()
    products = catalog["products"]
    if category:
        category_rows = catalog["categories"]
        descendants = {category}
        changed = True
        while changed:
            changed = False
            for row in category_rows:
                parent = row.get("parent")
                if parent in descendants and row["slug"] not in descendants:
                    descendants.add(row["slug"])
                    changed = True
        products = [product for product in products if product["category"] in descendants]
    if query and query.strip():
        terms = query.lower().split()
        category_names = {row["slug"]: row["name"].lower() for row in catalog["categories"]}
        filtered = []
        for product in products:
            haystack = " ".join(
                [
                    product["name"],
                    product["shortDescription"],
                    product["summary"],
                    category_names.get(product["category"], ""),
                    *product["features"],
                    *product["useCases"],
                    *[f"{spec['label']} {spec['value']}" for spec in product["specs"]],
                ]
            ).lower()
            if all(term in haystack for term in terms):
                filtered.append(product)
        products = filtered
    return products


def get_product(slug: str) -> dict[str, Any] | None:
    return next((product for product in load_catalog()["products"] if product["slug"] == slug), None)
