"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/services/seed_service.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Enterprise Database & Demo Data Seeder
WHY: Automatically populates the platform with realistic multi-industry
     suppliers, orders, inventory items, risk assessments, market prices,
     and demo user credentials for all 4 RBAC roles.
USED BY: backend/app/main.py (startup event)
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Imports and Setup
# ═══════════════════════════════════════════════════════════════════

import os
import json
import pandas as pd
from datetime import datetime, timezone, timedelta
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import get_password_hash
from app.models.user import User
from app.models.supplier import Supplier
from app.models.order import PurchaseOrder
from app.models.customer import Customer
from app.models.inventory import Inventory
from app.models.risk import RiskAssessment
from app.models.performance import SupplierPerformance
from app.models.market import MarketPrice
from app.models.edit_request import EditRequest
from app.models.settings import Settings


# ═══════════════════════════════════════════════════════════════════
# SECTION: Seeding Logic
# ═══════════════════════════════════════════════════════════════════

def seed_database(db: Session):
    """
    Seeds database with all necessary initial data if not already present.
    """
    # 1. Seed System Settings
    existing_settings = db.query(Settings).first()
    if not existing_settings:
        default_settings = Settings(
            company_name="SmartProcure AI Enterprise",
            currency="USD",
            theme="light",
            logo_url=None,
            allow_manager_uploads=True,
            ai_model_name="meta/llama-3.1-70b-instruct",
            institution="Vishwakarma Institute of Technology",
            group_info="Group 12 | Guide: Prof. Amruta Mankawade"
        )
        db.add(default_settings)
        db.commit()

    # 2. Seed Demo RBAC Users
    users_data = [
        {
            "email": "owner@smartprocure.ai",
            "password": "Admin@123",
            "full_name": "Dr. Sarah Chen (Owner & Chief Procurement Officer)",
            "role": "OWNER",
        },
        {
            "email": "manager@smartprocure.ai",
            "password": "Manager@123",
            "full_name": "Marcus Vance (Procurement Operations Manager)",
            "role": "MANAGER",
        },
        {
            "email": "analyst@smartprocure.ai",
            "password": "Analyst@123",
            "full_name": "Priya Sharma (Senior Supply Chain Analyst)",
            "role": "DATA_ANALYST",
        },
        {
            "email": "worker@smartprocure.ai",
            "password": "Worker@123",
            "full_name": "David Miller (Warehouse Floor Specialist)",
            "role": "WORKER",
        },
    ]

    for u in users_data:
        existing = db.query(User).filter(User.email == u["email"]).first()
        if not existing:
            new_user = User(
                email=u["email"],
                password_hash=get_password_hash(u["password"]),
                full_name=u["full_name"],
                role=u["role"],
                is_active=True,
                created_at=datetime.now(timezone.utc)
            )
            db.add(new_user)
    db.commit()

    # 3. Seed Suppliers
    if db.query(Supplier).count() == 0:
        suppliers_seed = [
            Supplier(
                name="Apex Silicon Technologies",
                country_code="TW",
                industry="Semiconductors",
                tier="Tier 1",
                quality_score=96.4,
                delivery_score=94.2,
                risk_level="Low",
                spend_usd=1240000.0,
                lead_time_days=21,
                status="Active",
                contact_email="supply@apexsilicon.tw"
            ),
            Supplier(
                name="Nordic Precision Metals",
                country_code="SE",
                industry="Raw Materials",
                tier="Tier 1",
                quality_score=98.1,
                delivery_score=91.5,
                risk_level="Low",
                spend_usd=890000.0,
                lead_time_days=14,
                status="Active",
                contact_email="orders@nordicprecision.se"
            ),
            Supplier(
                name="Shenzhen Micro-Optics Corp",
                country_code="CN",
                industry="Electronics",
                tier="Tier 2",
                quality_score=89.5,
                delivery_score=83.0,
                risk_level="Medium",
                spend_usd=620000.0,
                lead_time_days=28,
                status="Active",
                contact_email="b2b@sz-microoptics.com"
            ),
            Supplier(
                name="Bavarian Dynamic Motors",
                country_code="DE",
                industry="Mechanical",
                tier="Tier 1",
                quality_score=97.0,
                delivery_score=96.8,
                risk_level="Low",
                spend_usd=1450000.0,
                lead_time_days=12,
                status="Active",
                contact_email="sales@bavarian-motors.de"
            ),
            Supplier(
                name="Pacific Polymer Packaging",
                country_code="VN",
                industry="Packaging",
                tier="Tier 2",
                quality_score=84.2,
                delivery_score=78.5,
                risk_level="High",
                spend_usd=310000.0,
                lead_time_days=35,
                status="Active",
                contact_email="contact@pacificpolymer.vn"
            ),
            Supplier(
                name="Solaria Rare Earth Elements",
                country_code="AU",
                industry="Raw Materials",
                tier="Tier 2",
                quality_score=93.8,
                delivery_score=89.0,
                risk_level="Medium",
                spend_usd=780000.0,
                lead_time_days=24,
                status="Active",
                contact_email="procurement@solariaree.com.au"
            ),
        ]
        db.add_all(suppliers_seed)
        db.commit()

        # Save base CSV for suppliers
        supp_data = [s.to_dict() for s in suppliers_seed]
        pd.DataFrame(supp_data).to_csv(os.path.join(settings.BASE_DATA_DIR, "base_suppliers.csv"), index=False)

    # 4. Seed Purchase Orders
    if db.query(PurchaseOrder).count() == 0:
        supps = db.query(Supplier).all()
        po_seed = [
            PurchaseOrder(
                supplier_id=supps[0].id,
                item_name="3nm FinFET Wafer Cartridge",
                quantity=450,
                total_usd=315000.0,
                status="Delivered",
                order_date=datetime.now(timezone.utc) - timedelta(days=25),
                expected_delivery=datetime.now(timezone.utc) - timedelta(days=5)
            ),
            PurchaseOrder(
                supplier_id=supps[1].id,
                item_name="Aircraft Grade Titanium Ingot",
                quantity=120,
                total_usd=168000.0,
                status="Shipped",
                order_date=datetime.now(timezone.utc) - timedelta(days=10),
                expected_delivery=datetime.now(timezone.utc) + timedelta(days=4)
            ),
            PurchaseOrder(
                supplier_id=supps[2].id,
                item_name="Infrared Lidar Sensor Array",
                quantity=800,
                total_usd=96000.0,
                status="Processing",
                order_date=datetime.now(timezone.utc) - timedelta(days=4),
                expected_delivery=datetime.now(timezone.utc) + timedelta(days=18)
            ),
            PurchaseOrder(
                supplier_id=supps[3].id,
                item_name="High-Torque Servo Actuator Module",
                quantity=300,
                total_usd=285000.0,
                status="Pending",
                order_date=datetime.now(timezone.utc) - timedelta(days=1),
                expected_delivery=datetime.now(timezone.utc) + timedelta(days=11)
            ),
            PurchaseOrder(
                supplier_id=supps[4].id,
                item_name="ESD Protective Composite Trays",
                quantity=5000,
                total_usd=35000.0,
                status="Delayed",
                order_date=datetime.now(timezone.utc) - timedelta(days=20),
                expected_delivery=datetime.now(timezone.utc) - timedelta(days=3)
            ),
        ]
        db.add_all(po_seed)
        db.commit()

        # Save base CSV for orders
        pd.DataFrame([p.to_dict() for p in po_seed]).to_csv(
            os.path.join(settings.BASE_DATA_DIR, "base_orders.csv"), index=False
        )

    # 5. Seed Inventory
    if db.query(Inventory).count() == 0:
        inv_seed = [
            Inventory(item_name="3nm FinFET Wafer Cartridge", stock_level=340, reorder_point=100, unit_price=700.0, category="Electronics", warehouse_location="Warehouse A-01", status="In Stock"),
            Inventory(item_name="Aircraft Grade Titanium Ingot", stock_level=42, reorder_point=50, unit_price=1400.0, category="Raw Materials", warehouse_location="Warehouse B-12", status="Reorder Required"),
            Inventory(item_name="Infrared Lidar Sensor Array", stock_level=125, reorder_point=200, unit_price=120.0, category="Electronics", warehouse_location="Warehouse A-08", status="Low Stock"),
            Inventory(item_name="High-Torque Servo Actuator Module", stock_level=180, reorder_point=80, unit_price=950.0, category="Mechanical", warehouse_location="Warehouse C-03", status="In Stock"),
            Inventory(item_name="ESD Protective Composite Trays", stock_level=1200, reorder_point=1500, unit_price=7.0, category="Packaging", warehouse_location="Warehouse D-05", status="Low Stock"),
            Inventory(item_name="Lithium Hexafluorophosphate (Battery Salt)", stock_level=60, reorder_point=80, unit_price=2200.0, category="Chemicals", warehouse_location="Hazmat Bay 2", status="Low Stock"),
            Inventory(item_name="Oxygen-Free High Conductivity Copper Bar", stock_level=410, reorder_point=120, unit_price=350.0, category="Raw Materials", warehouse_location="Warehouse B-04", status="In Stock"),
        ]
        db.add_all(inv_seed)
        db.commit()

        # Save base CSV for inventory
        pd.DataFrame([i.to_dict() for i in inv_seed]).to_csv(
            os.path.join(settings.BASE_DATA_DIR, "base_inventory.csv"), index=False
        )

    # 6. Seed Customers
    if db.query(Customer).count() == 0:
        cust_seed = [
            Customer(company_name="Tesla Motors Corp", industry="Automotive", tier="Enterprise", total_spend=3200000.0, satisfaction_score=97.5),
            Customer(company_name="Siemens Industrial Energy", industry="Industrial Automation", tier="Enterprise", total_spend=2150000.0, satisfaction_score=95.0),
            Customer(company_name="AeroDefense Systems", industry="Aerospace", tier="Enterprise", total_spend=1850000.0, satisfaction_score=98.2),
            Customer(company_name="Quantum Robotics Inc", industry="Robotics", tier="Mid-Market", total_spend=640000.0, satisfaction_score=92.0),
        ]
        db.add_all(cust_seed)
        db.commit()

    # 7. Seed Risk Assessments
    if db.query(RiskAssessment).count() == 0:
        supps = db.query(Supplier).all()
        risk_seed = [
            RiskAssessment(supplier_id=supps[0].id, financial_risk=15.0, operational_risk=12.0, geopolitical_risk=38.0, overall_risk_score=21.0, mitigation_plan="Buffer safety stock of wafers by 30 days due to regional maritime congestion."),
            RiskAssessment(supplier_id=supps[1].id, financial_risk=12.0, operational_risk=18.0, geopolitical_risk=10.0, overall_risk_score=14.5, mitigation_plan="Renewed multi-year titanium price hedging contract."),
            RiskAssessment(supplier_id=supps[2].id, financial_risk=32.0, operational_risk=44.0, geopolitical_risk=48.0, overall_risk_score=42.0, mitigation_plan="Initiate secondary supplier onboarding in Southeast Asia."),
            RiskAssessment(supplier_id=supps[3].id, financial_risk=18.0, operational_risk=10.0, geopolitical_risk=8.0, overall_risk_score=12.5, mitigation_plan="Maintain dedicated logistics corridor with Munich depot."),
            RiskAssessment(supplier_id=supps[4].id, financial_risk=58.0, operational_risk=62.0, geopolitical_risk=40.0, overall_risk_score=54.5, mitigation_plan="Place contract on performance improvement review."),
        ]
        db.add_all(risk_seed)
        db.commit()

    # 8. Seed Supplier Performance History
    if db.query(SupplierPerformance).count() == 0:
        supps = db.query(Supplier).all()
        perf_records = []
        months = ["2025-08", "2025-09", "2025-10", "2025-11", "2025-12", "2026-01"]
        for s in supps[:4]:
            for i, m in enumerate(months):
                perf_records.append(SupplierPerformance(
                    supplier_id=s.id,
                    month=m,
                    quality_score=min(100.0, s.quality_score + (i * 0.4) - 1.0),
                    delivery_score=min(100.0, s.delivery_score + (i * 0.3) - 0.8),
                    compliance_rate=98.5,
                    cost_variance=round(1.5 - (i * 0.2), 2)
                ))
        db.add_all(perf_records)
        db.commit()

    # 9. Seed Commodity Market Prices
    if db.query(MarketPrice).count() == 0:
        market_seed = [
            MarketPrice(commodity="Lithium Carbonate", price_usd=18500.0, unit="USD/MT", change_pct=-2.4),
            MarketPrice(commodity="Semiconductor Silicon", price_usd=2800.0, unit="USD/MT", change_pct=3.1),
            MarketPrice(commodity="Copper Cathode", price_usd=9650.0, unit="USD/MT", change_pct=1.4),
            MarketPrice(commodity="High Purity Aluminum", price_usd=2420.0, unit="USD/MT", change_pct=-0.8),
            MarketPrice(commodity="Rare Earth Neodymium", price_usd=72000.0, unit="USD/MT", change_pct=5.6),
        ]
        db.add_all(market_seed)
        db.commit()

    # 10. Seed an initial pending Edit Request from Manager for Owner review demonstration
    if db.query(EditRequest).count() == 0:
        manager = db.query(User).filter(User.role == "MANAGER").first()
        supp = db.query(Supplier).first()
        if manager and supp:
            edit_req = EditRequest(
                manager_id=manager.id,
                target_entity="supplier",
                target_id=supp.id,
                action_type="UPDATE",
                requested_changes=json.dumps({
                    "lead_time_days": 18,
                    "delivery_score": 96.0,
                    "reason": "Expedited maritime corridor contract negotiated"
                }),
                reason="Supplier improved transit logistics with dedicated air freight option.",
                status="PENDING",
                created_at=datetime.now(timezone.utc) - timedelta(hours=3)
            )
            db.add(edit_req)
            db.commit()

    print("[SeedService] Database initialization & demo seed complete.")
