"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/services/seed_service.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Enterprise Database & Demo Data Seeder
WHY: Idempotently seeds local demo accounts (non-production only, without
     resetting existing passwords on startup) and populates validated
     synthetic enterprise procurement datasets.
USED BY: backend/app/main.py, backend/seed_data.py
═══════════════════════════════════════════════════════════════════
"""

import json
from datetime import datetime, timezone, timedelta
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.security import get_password_hash, verify_password
from backend.app.models.user import User
from backend.app.models.supplier import Supplier
from backend.app.models.order import PurchaseOrder
from backend.app.models.customer import Customer
from backend.app.models.inventory import Inventory
from backend.app.models.inventory_movement import InventoryMovement
from backend.app.models.risk import RiskAssessment
from backend.app.models.performance import SupplierPerformance
from backend.app.models.market import MarketPrice
from backend.app.models.edit_request import EditRequest
from backend.app.models.settings import Settings
from backend.app.models.audit_log import AuditLog
from backend.app.services.dataset_generator import generate_synthetic_datasets, export_base_csvs


DEMO_USERS = [
    {
        "email": "owner@smartprocure.ai",
        "password": "owner123",
        "full_name": "Alex Morgan",
        "role": "OWNER",
    },
    {
        "email": "manager@smartprocure.ai",
        "password": "manager123",
        "full_name": "Jordan Lee",
        "role": "MANAGER",
    },
    {
        "email": "analyst@smartprocure.ai",
        "password": "analyst123",
        "full_name": "Taylor Singh",
        "role": "DATA_ANALYST",
    },
    {
        "email": "worker@smartprocure.ai",
        "password": "worker123",
        "full_name": "Casey Patel",
        "role": "WORKER",
    },
]


def seed_demo_users(db: Session, reset_passwords: bool = False) -> None:
    """
    Idempotently creates missing local demo accounts in non-production mode.
    Does NOT overwrite existing user passwords on normal application startup.
    """
    if not settings.seed_demo_users:
        return

    user_data_list = DEMO_USERS
    if settings.is_production:
        production_passwords = [
            settings.OWNER_INITIAL_PASSWORD,
            settings.MANAGER_DEMO_PASSWORD,
            settings.ANALYST_DEMO_PASSWORD,
            settings.WORKER_DEMO_PASSWORD,
        ]
        if any(len(password) < 24 for password in production_passwords):
            raise RuntimeError(
                "SEED_DEMO_USERS requires OWNER_INITIAL_PASSWORD, MANAGER_DEMO_PASSWORD, "
                "ANALYST_DEMO_PASSWORD, and WORKER_DEMO_PASSWORD to each contain at least 24 characters."
            )
        user_data_list = [
            {**user_data, "password": password}
            for user_data, password in zip(DEMO_USERS, production_passwords)
        ]

    for user_data in user_data_list:
        user = db.query(User).filter(User.email == user_data["email"]).first()
        if user is None:
            user = User(
                email=user_data["email"],
                password_hash=get_password_hash(user_data["password"]),
                full_name=user_data["full_name"],
                role=user_data["role"],
                is_active=True,
                created_at=datetime.now(timezone.utc),
            )
            db.add(user)
        elif reset_passwords:
            user.password_hash = get_password_hash(user_data["password"])
            user.role = user_data["role"]
            user.full_name = user_data["full_name"]
            user.is_active = True

    db.commit()


def reset_demo_passwords(db: Session) -> None:
    """Development-only helper to reset the 4 local demo account passwords."""
    if settings.is_production:
        raise RuntimeError("Demo password reset is strictly forbidden in production.")
    seed_demo_users(db, reset_passwords=True)


def seed_database(db: Session, force_full_dataset: bool = False) -> dict:
    """
    Idempotently initializes system settings, demo accounts (dev/demo mode),
    and the validated synthetic procurement datasets.
    """
    # 1. Seed System Settings
    if db.query(Settings).count() == 0:
        db.add(Settings(
            company_name="SmartProcure AI Enterprise",
            currency="USD",
            theme="light",
            logo_url=None,
            allow_manager_uploads=True,
            ai_model_name=settings.NVIDIA_MODEL,
            institution=settings.INSTITUTION,
            group_info=f"{settings.GROUP} | Guide: {settings.GUIDE}",
        ))
        db.commit()

    # 2. Seed Demo Accounts (idempotent, never resets existing passwords)
    seed_demo_users(db, reset_passwords=False)

    # 3. Seed synthetic rows only when enabled. Production never replaces a partial dataset.
    supp_count = db.query(Supplier).count()
    order_count = db.query(PurchaseOrder).count()
    procurement_tables = (Supplier, PurchaseOrder, Inventory, Customer, MarketPrice, InventoryMovement, RiskAssessment, SupplierPerformance)
    has_any_procurement_data = any(db.query(model).count() > 0 for model in procurement_tables)
    if settings.is_production and force_full_dataset:
        raise RuntimeError("Full dataset reseeding is disabled in production.")
    needs_dataset_seed = settings.seed_synthetic_data and (
        (force_full_dataset or supp_count < 50 or order_count < 100)
        and (not settings.is_production or not has_any_procurement_data)
    )

    validation_report = {"valid": True, "counts": {"suppliers": supp_count, "orders": order_count}}

    if needs_dataset_seed:
        generated = generate_synthetic_datasets(seed=42)
        ds = generated["datasets"]
        validation_report = generated["validation"]
        if not validation_report["valid"]:
            raise RuntimeError(f"Generated dataset failed validation: {validation_report['errors']}")

        # Clear old partial seed tables cleanly in FK order before bulk seeding
        db.query(InventoryMovement).delete()
        db.query(RiskAssessment).delete()
        db.query(SupplierPerformance).delete()
        db.query(PurchaseOrder).delete()
        db.query(Inventory).delete()
        db.query(Customer).delete()
        db.query(MarketPrice).delete()
        db.query(Supplier).delete()
        db.commit()

        # Bulk insert in dependency order
        db.bulk_insert_mappings(Supplier, ds["suppliers"])
        db.bulk_insert_mappings(Customer, ds["customers"])
        db.bulk_insert_mappings(MarketPrice, ds["market_prices"])
        db.bulk_insert_mappings(Inventory, ds["inventory"])
        db.bulk_insert_mappings(PurchaseOrder, ds["orders"])
        db.bulk_insert_mappings(InventoryMovement, ds["inventory_movements"])
        db.bulk_insert_mappings(RiskAssessment, ds["risk_assessments"])
        db.bulk_insert_mappings(SupplierPerformance, ds["supplier_performances"])
        db.commit()

        export_base_csvs(ds, settings.BASE_DATA_DIR)

    # 4. Seed initial Manager Edit Request if none exists
    if db.query(EditRequest).count() == 0:
        manager = db.query(User).filter(User.role == "MANAGER").first()
        supp = db.query(Supplier).first()
        if manager and supp:
            db.add(EditRequest(
                manager_id=manager.id,
                target_entity="supplier",
                target_id=supp.id,
                action_type="UPDATE",
                requested_changes=json.dumps({
                    "lead_time_days": max(7, supp.lead_time_days - 3),
                    "delivery_score": min(99.0, round(supp.delivery_score + 1.5, 1)),
                }),
                reason="Supplier negotiated dedicated expedited air freight corridor.",
                status="PENDING",
                created_at=datetime.now(timezone.utc) - timedelta(hours=3),
            ))
            db.commit()

    # 5. Seed initial Audit Log entry if empty
    if db.query(AuditLog).count() == 0:
        db.add(AuditLog(
            user_email="system@smartprocure.ai",
            user_role="SYSTEM",
            action="DATABASE_INITIALIZED",
            entity_type="system",
            entity_id="seed",
            details="Initialized SmartProcure AI validated synthetic procurement datasets.",
            created_at=datetime.now(timezone.utc),
        ))
        db.commit()

    return validation_report
