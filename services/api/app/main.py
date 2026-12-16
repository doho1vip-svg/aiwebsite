from __future__ import annotations

import uuid
from typing import Any

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from .catalog import get_product, list_products, load_catalog

app = FastAPI(
    title="Northline Commerce API",
    version="0.1.0",
    description="Development-only read API for the synthetic demo catalog. No real orders or supplier actions.",
)


@app.middleware("http")
async def request_id_middleware(request: Request, call_next: Any):
    request_id = request.headers.get("x-request-id") or str(uuid.uuid4())
    request.state.request_id = request_id
    response = await call_next(request)
    response.headers["X-Request-Id"] = request_id
    return response


def problem(status_code: int, code: str, detail: str, request: Request) -> JSONResponse:
    request_id = getattr(request.state, "request_id", "unavailable")
    return JSONResponse(
        status_code=status_code,
        content={
            "type": f"https://demo.local/errors/{code}",
            "title": code.replace("_", " "),
            "status": status_code,
            "code": code,
            "detail": detail,
            "request_id": request_id,
        },
        media_type="application/problem+json",
    )


@app.get("/health/live", tags=["system"])
def live() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/health/ready", tags=["system"])
def ready() -> dict[str, Any]:
    catalog = load_catalog()
    return {
        "status": "ok",
        "mode": "development-demo",
        "dataset": catalog["dataset"]["id"],
        "checks": {"catalog": "loaded", "database": "not_configured", "payments": "mock_only"},
    }


@app.get("/api/v1/storefront/products", tags=["storefront"])
def products(request: Request, q: str | None = None, category: str | None = None) -> dict[str, Any]:
    catalog = load_catalog()
    rows = list_products(query=q, category=category)
    return {
        "data": [
            {
                "id": product["id"],
                "slug": product["slug"],
                "name": product["name"],
                "category": product["category"],
                "short_description": product["shortDescription"],
                "price": product["price"],
                "currency": catalog["dataset"]["currency"],
                "variants": product["variants"],
            }
            for product in rows
        ],
        "meta": {
            "count": len(rows),
            "dataset": catalog["dataset"]["id"],
            "kind": catalog["dataset"]["kind"],
            "notice": catalog["dataset"]["notice"],
        },
    }


@app.get("/api/v1/storefront/products/{slug}", tags=["storefront"], response_model=None)
def product_detail(slug: str, request: Request) -> dict[str, Any] | JSONResponse:
    product = get_product(slug)
    if product is None:
        return problem(404, "product_not_found", "No demo product exists with this slug.", request)
    return {"data": product, "meta": {"kind": "synthetic_demo"}}
