from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_and_catalog_ready() -> None:
    response = client.get("/health/ready")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["dataset"] == "demo-2026-12-16"
    assert body["checks"]["database"] == "not_configured"


def test_product_list_and_search() -> None:
    response = client.get("/api/v1/storefront/products")
    assert response.status_code == 200
    body = response.json()
    assert body["meta"]["count"] == 12
    assert body["meta"]["kind"] == "synthetic_demo"
    assert body["data"][0]["price"] == "34.99"
    assert isinstance(body["data"][0]["price"], str)

    search = client.get("/api/v1/storefront/products", params={"q": "adhesive cable"})
    assert search.status_code == 200
    slugs = [item["slug"] for item in search.json()["data"]]
    assert slugs == ["desk-cable-management-kit"]


def test_parent_category_includes_children() -> None:
    response = client.get("/api/v1/storefront/products", params={"category": "home-living"})
    assert response.status_code == 200
    assert response.json()["meta"]["count"] == 3


def test_product_detail_and_problem_error() -> None:
    response = client.get("/api/v1/storefront/products/bamboo-cutting-board-set")
    assert response.status_code == 200
    assert response.json()["data"]["name"] == "Bamboo Cutting Board Set"

    missing = client.get("/api/v1/storefront/products/not-found")
    assert missing.status_code == 404
    assert missing.headers["content-type"].startswith("application/problem+json")
    assert missing.json()["code"] == "product_not_found"
    assert missing.json()["request_id"] == missing.headers["x-request-id"]


def test_request_id_is_echoed() -> None:
    response = client.get("/health/live", headers={"X-Request-Id": "req-test-123"})
    assert response.status_code == 200
    assert response.headers["x-request-id"] == "req-test-123"


def test_openapi_contains_catalog_contract() -> None:
    response = client.get("/openapi.json")
    assert response.status_code == 200
    paths = response.json()["paths"]
    assert "/api/v1/storefront/products" in paths
    assert "/api/v1/storefront/products/{slug}" in paths
