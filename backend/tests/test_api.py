"""API regression tests using a temporary SQLite database."""

import os
import sys
import tempfile
from pathlib import Path

from fastapi.testclient import TestClient
import pytest


PROJECT_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(PROJECT_ROOT))

# Keep tests isolated from either checked-in/demo database in the workspace.
_TEST_DB_DIR = tempfile.TemporaryDirectory(prefix="smartprocure-tests-")
os.environ["DATABASE_URL"] = f"sqlite:///{Path(_TEST_DB_DIR.name) / 'test.db'}"
os.environ["ENVIRONMENT"] = "development"
os.environ["DEMO_MODE"] = "true"
os.environ["SECRET_KEY"] = "test-only-secret-key"
os.environ["OPENAI_API_KEY"] = ""
os.environ["NVIDIA_API_KEY"] = ""

from backend.app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as test_client:
        yield test_client
    _TEST_DB_DIR.cleanup()


@pytest.fixture(scope="session")
def auth_headers(client):
    credentials = {
        "owner": ("owner@smartprocure.ai", "owner123"),
        "manager": ("manager@smartprocure.ai", "manager123"),
        "analyst": ("analyst@smartprocure.ai", "analyst123"),
        "worker": ("worker@smartprocure.ai", "worker123"),
    }
    result = {}
    for role, (email, password) in credentials.items():
        response = client.post("/api/auth/login", json={"email": email, "password": password})
        assert response.status_code == 200
        token = response.json()["access_token"]
        result[role] = {"Authorization": f"Bearer {token}"}
    return result


def test_health_and_demo_authentication(client, auth_headers):
    assert client.get("/health").status_code == 200
    for role, headers in auth_headers.items():
        response = client.get("/api/auth/me", headers=headers)
        assert response.status_code == 200
        expected_role = "DATA_ANALYST" if role == "analyst" else role.upper()
        assert response.json()["role"] == expected_role
    assert client.post(
        "/api/auth/login",
        json={"email": "owner@smartprocure.ai", "password": "invalid"},
    ).status_code == 401


def test_role_restrictions_and_worker_data_scope(client, auth_headers):
    assert client.get("/api/admin/users", headers=auth_headers["manager"]).status_code == 403
    assert client.get("/api/risk/overview", headers=auth_headers["worker"]).status_code == 403
    assert client.get("/api/forecasting/commodities", headers=auth_headers["worker"]).status_code == 403
    assert client.get("/api/suppliers/paginated", headers=auth_headers["worker"]).status_code == 403
    assert client.get("/api/reports/export", headers=auth_headers["worker"]).status_code == 403

    dashboard = client.get("/api/dashboard/summary", headers=auth_headers["worker"])
    assert dashboard.status_code == 200
    assert dashboard.json()["role"] == "WORKER"
    inventory = client.get("/api/inventory", headers=auth_headers["worker"])
    assert inventory.status_code == 200
    assert all(item["unit_price"] == 0 for item in inventory.json())


def test_supplier_create_update_and_duplicate_guard(client, auth_headers):
    name = "Regression Test Supplier"
    created = client.post("/api/suppliers", headers=auth_headers["manager"], json={"name": name})
    assert created.status_code == 201
    supplier_id = created.json()["id"]
    assert client.post("/api/suppliers", headers=auth_headers["manager"], json={"name": name}).status_code == 400

    updated = client.put(
        f"/api/suppliers/{supplier_id}",
        headers=auth_headers["manager"],
        json={"quality_score": 96.0},
    )
    assert updated.status_code == 200
    assert updated.json()["quality_score"] == 96.0
    assert client.post("/api/suppliers", headers=auth_headers["analyst"], json={"name": "Analyst Cannot Create"}).status_code == 403


def test_purchase_order_approval_and_operational_transitions(client, auth_headers):
    supplier = client.get("/api/suppliers?limit=1", headers=auth_headers["manager"]).json()[0]
    base = {"supplier_id": supplier["id"], "item_name": "Regression PO", "quantity": 10, "unit_price": 4, "total_usd": 40}

    assert client.post("/api/orders", headers=auth_headers["manager"], json={**base, "status": "Approved"}).status_code == 400
    created = client.post("/api/orders", headers=auth_headers["manager"], json={**base, "status": "Draft"})
    assert created.status_code == 201
    order_id = created.json()["id"]
    assert client.patch(f"/api/orders/{order_id}/status", headers=auth_headers["manager"], json={"status": "Approved"}).status_code == 400
    assert client.patch(f"/api/orders/{order_id}/status", headers=auth_headers["manager"], json={"status": "Pending Approval"}).status_code == 200
    assert client.post(f"/api/orders/{order_id}/approve", headers=auth_headers["manager"]).status_code == 200
    assert client.patch(f"/api/orders/{order_id}/status", headers=auth_headers["worker"], json={"status": "Delivered"}).status_code == 400
    assert client.patch(f"/api/orders/{order_id}/status", headers=auth_headers["worker"], json={"status": "In Transit"}).status_code == 200
    delivered = client.patch(f"/api/orders/{order_id}/status", headers=auth_headers["worker"], json={"status": "Delivered"})
    assert delivered.status_code == 200
    assert delivered.json()["status"] == "Delivered"
    assert client.patch(f"/api/orders/{order_id}/status", headers=auth_headers["manager"], json={"status": "In Transit"}).status_code == 400


def test_order_edits_and_terminal_transitions_keep_supplier_spend_consistent(client, auth_headers):
    supplier = client.post("/api/suppliers", headers=auth_headers["manager"], json={"name": "Spend Sync Supplier"}).json()
    headers = auth_headers["manager"]
    order = client.post(
        "/api/orders",
        headers=headers,
        json={"supplier_id": supplier["id"], "item_name": "Spend Sync Lot", "quantity": 10, "unit_price": 4, "total_usd": 40, "status": "Draft"},
    )
    assert order.status_code == 201
    order_id = order.json()["id"]
    assert client.get(f"/api/suppliers/{supplier['id']}", headers=headers).json()["spend_usd"] == 0

    updated = client.put(f"/api/orders/{order_id}", headers=headers, json={"quantity": 20, "unit_price": 4})
    assert updated.status_code == 200
    assert updated.json()["total_usd"] == 80
    assert client.patch(f"/api/orders/{order_id}/status", headers=headers, json={"status": "Pending Approval"}).status_code == 200
    assert client.get(f"/api/suppliers/{supplier['id']}", headers=headers).json()["spend_usd"] == 80

    assert client.post(f"/api/orders/{order_id}/approve", headers=headers).status_code == 200
    assert client.post(f"/api/orders/{order_id}/cancel", headers=headers).status_code == 200
    assert client.get(f"/api/suppliers/{supplier['id']}", headers=headers).json()["spend_usd"] == 0


def test_inventory_adjustments_are_transactional_and_never_negative(client, auth_headers):
    created = client.post(
        "/api/inventory",
        headers=auth_headers["manager"],
        json={"item_name": "Regression Material", "stock_level": 20, "reorder_point": 5, "unit_price": 2, "category": "Test", "warehouse_location": "QA-1"},
    )
    assert created.status_code == 201
    item_id = created.json()["id"]
    out = client.post(f"/api/inventory/{item_id}/adjust", headers=auth_headers["worker"], json={"movement_type": "OUT", "quantity": 4})
    assert out.status_code == 200
    assert out.json()["item"]["stock_level"] == 16
    assert client.post(f"/api/inventory/{item_id}/adjust", headers=auth_headers["worker"], json={"movement_type": "OUT", "quantity": 99}).status_code == 400
    assert client.post(f"/api/inventory/{item_id}/adjust", headers=auth_headers["analyst"], json={"movement_type": "IN", "quantity": 1}).status_code == 403


@pytest.mark.parametrize(("days", "periods"), [(30, 1), (60, 2), (90, 3)])
def test_commodity_forecast_accepts_ui_horizons(client, auth_headers, days, periods):
    response = client.get(
        f"/api/forecasting/commodity-trend?commodity=Lithium%20Carbonate&horizon={days}",
        headers=auth_headers["analyst"],
    )
    assert response.status_code == 200
    payload = response.json()
    assert len(payload["forecast"]) == periods
    assert payload["evaluation"]["validation_strategy"].startswith("Chronological")


def test_copilot_uses_database_data_without_an_api_key(client, auth_headers):
    supplier_count = len(client.get("/api/suppliers", headers=auth_headers["analyst"]).json())
    response = client.post("/api/copilot/query", headers=auth_headers["analyst"], json={"prompt": "How many suppliers are available?"})
    assert response.status_code == 200
    assert str(supplier_count) in response.json()["answer"]


@pytest.mark.parametrize(
    ("report_format", "content_type", "signature"),
    [("csv", "text/csv", b"SmartProcure AI"), ("xlsx", "spreadsheetml", b"PK"), ("pdf", "application/pdf", b"%PDF")],
)
def test_filtered_reports_export_as_csv_xlsx_and_pdf(client, auth_headers, report_format, content_type, signature):
    response = client.get(f"/api/reports/export?format={report_format}", headers=auth_headers["analyst"])
    assert response.status_code == 200
    assert content_type in response.headers["content-type"]
    assert response.content.startswith(signature)
