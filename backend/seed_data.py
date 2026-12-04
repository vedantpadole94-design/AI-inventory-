"""Create database tables, run additive migrations, and seed SmartProcure datasets."""

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend.app.core.config import settings
from backend.app.core.database import Base, SessionLocal, engine, run_schema_migrations
from backend.app.core.security import verify_password
from backend.app.models import (  # noqa: F401
    AuditLog,
    Customer,
    EditRequest,
    Inventory,
    InventoryMovement,
    MarketPrice,
    PurchaseOrder,
    RiskAssessment,
    Settings,
    Supplier,
    SupplierPerformance,
    UploadedDataset,
    User,
)
from backend.app.services.seed_service import DEMO_USERS, reset_demo_passwords, seed_database


def main() -> None:
    parser = argparse.ArgumentParser(description="SmartProcure AI Database Initializer & Seeder")
    parser.add_argument(
        "--reset-demo-passwords",
        action="store_true",
        help="Development-only flag to reset the 4 demo account passwords back to documented defaults.",
    )
    parser.add_argument(
        "--reseed-datasets",
        action="store_true",
        help="Regenerate and reload the deterministic synthetic procurement datasets.",
    )
    args = parser.parse_args()

    Base.metadata.create_all(bind=engine)
    run_schema_migrations(engine)

    with SessionLocal() as db:
        report = seed_database(db, force_full_dataset=args.reseed_datasets)
        print(f"Dataset status: {report}")

        if args.reset_demo_passwords:
            reset_demo_passwords(db)
            print("Demo passwords reset for development environment.")

        if settings.allow_demo_features:
            for demo_user in DEMO_USERS:
                user = db.query(User).filter(User.email == demo_user["email"]).one_or_none()
                if user and verify_password(demo_user["password"], user.password_hash):
                    print(f"Verified demo account: {user.email} ({user.role})")
                elif user:
                    print(f"Demo account exists with custom password: {user.email} ({user.role})")


if __name__ == "__main__":
    main()
