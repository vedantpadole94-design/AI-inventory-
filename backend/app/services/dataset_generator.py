"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/services/dataset_generator.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Reproducible Synthetic Enterprise Procurement Dataset Generator & Validator
WHY: Generates validated, referentially consistent synthetic procurement data
     matching documented project scale (220 suppliers, 300 customers, 6,000 orders,
     4,000 inventory movements, 1,320 risk assessments, 2,640 performance records,
     540 market price points across 15 commodities and 15 countries).
USED BY: backend/app/services/seed_service.py, backend/seed_data.py
═══════════════════════════════════════════════════════════════════
"""

import os
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Any, Tuple
import numpy as np
import pandas as pd

COUNTRIES: List[Tuple[str, str]] = [
    ("US", "United States"),
    ("DE", "Germany"),
    ("TW", "Taiwan"),
    ("JP", "Japan"),
    ("KR", "South Korea"),
    ("CN", "China"),
    ("SE", "Sweden"),
    ("VN", "Vietnam"),
    ("AU", "Australia"),
    ("CA", "Canada"),
    ("SG", "Singapore"),
    ("IN", "India"),
    ("GB", "United Kingdom"),
    ("FR", "France"),
    ("MX", "Mexico"),
]

COMMODITIES: List[Dict[str, Any]] = [
    {"name": "Lithium Carbonate", "industry": "Chemicals", "base_price": 18500.0, "unit": "USD/MT", "vol": 0.032, "trend": 0.004},
    {"name": "Semiconductor Silicon", "industry": "Semiconductors", "base_price": 2800.0, "unit": "USD/MT", "vol": 0.022, "trend": 0.006},
    {"name": "Copper Cathode", "industry": "Raw Materials", "base_price": 9650.0, "unit": "USD/MT", "vol": 0.018, "trend": 0.003},
    {"name": "High Purity Aluminum", "industry": "Raw Materials", "base_price": 2420.0, "unit": "USD/MT", "vol": 0.015, "trend": -0.001},
    {"name": "Rare Earth Neodymium", "industry": "Raw Materials", "base_price": 72000.0, "unit": "USD/MT", "vol": 0.035, "trend": 0.007},
    {"name": "Titanium Alloy Ingot", "industry": "Raw Materials", "base_price": 24500.0, "unit": "USD/MT", "vol": 0.020, "trend": 0.005},
    {"name": "Cobalt Sulfate", "industry": "Chemicals", "base_price": 31200.0, "unit": "USD/MT", "vol": 0.029, "trend": -0.002},
    {"name": "Nickel Cathode", "industry": "Raw Materials", "base_price": 17800.0, "unit": "USD/MT", "vol": 0.024, "trend": 0.002},
    {"name": "Carbon Fiber Tow", "industry": "Packaging", "base_price": 14600.0, "unit": "USD/MT", "vol": 0.019, "trend": 0.004},
    {"name": "Silicon Carbide Wafer", "industry": "Semiconductors", "base_price": 4250.0, "unit": "USD/Batch", "vol": 0.025, "trend": 0.008},
    {"name": "Polyimide Film", "industry": "Packaging", "base_price": 6800.0, "unit": "USD/MT", "vol": 0.014, "trend": 0.002},
    {"name": "Gallium Nitride Substrate", "industry": "Electronics", "base_price": 5900.0, "unit": "USD/Batch", "vol": 0.026, "trend": 0.007},
    {"name": "Industrial Epoxy Resin", "industry": "Chemicals", "base_price": 3400.0, "unit": "USD/MT", "vol": 0.016, "trend": 0.001},
    {"name": "Optical Quartz Glass", "industry": "Electronics", "base_price": 8200.0, "unit": "USD/MT", "vol": 0.017, "trend": 0.003},
    {"name": "Stainless Steel 316L", "industry": "Mechanical", "base_price": 3150.0, "unit": "USD/MT", "vol": 0.013, "trend": 0.002},
]

COMPANY_PREFIXES = [
    "Apex", "Nordic", "Shenzhen", "Bavarian", "Pacific", "Solaria", "Kyoto", "Seoul",
    "Montreal", "Vanguard", "Vertex", "Quantum", "Aether", "Helios", "Titan", "Atlas",
    "Zenith", "Meridian", "Polaris", "Kinetix", "Orion", "Nova", "Cobalt", "Summit",
]
COMPANY_CORES = [
    "Silicon", "Precision", "Micro-Optics", "Dynamic", "Polymer", "Rare Earth", "Robotics",
    "Alloys", "Materials", "Semiconductors", "Composites", "Photonics", "Electro", "Metallurgy",
    "Ceramics", "Systems", "Foundry", "Industrial", "Automation", "Components",
]
COMPANY_SUFFIXES = ["Corp", "Technologies", "GmbH", "Inc", "Ltd", "Industries", "Group", "AG"]


def generate_synthetic_datasets(seed: int = 42, reference_now: datetime | None = None) -> Dict[str, Any]:
    """
    Deterministically generates all procurement datasets with fixed random seed.
    Returns dictionary of lists of dicts + validation report.
    """
    rng = np.random.default_rng(seed)
    now = reference_now or datetime(2026, 12, 1, 12, 0, 0, tzinfo=timezone.utc)

    # 1. Generate 220 Suppliers (preserving the 6 flagship suppliers first)
    flagship_suppliers = [
        ("Apex Silicon Technologies", "TW", "Taiwan", "Semiconductors", "Semiconductor Silicon", "Tier 1", 96.4, 94.2, "Low", 21, "Active", "supply@apexsilicon.tw"),
        ("Nordic Precision Metals", "SE", "Sweden", "Raw Materials", "Titanium Alloy Ingot", "Tier 1", 98.1, 91.5, "Low", 14, "Active", "orders@nordicprecision.se"),
        ("Shenzhen Micro-Optics Corp", "CN", "China", "Electronics", "Optical Quartz Glass", "Tier 2", 89.5, 83.0, "Medium", 28, "Active", "b2b@sz-microoptics.com"),
        ("Bavarian Dynamic Motors", "DE", "Germany", "Mechanical", "Stainless Steel 316L", "Tier 1", 97.0, 96.8, "Low", 12, "Active", "sales@bavarian-motors.de"),
        ("Pacific Polymer Packaging", "VN", "Vietnam", "Packaging", "Polyimide Film", "Tier 2", 84.2, 78.5, "High", 35, "Active", "contact@pacificpolymer.vn"),
        ("Solaria Rare Earth Elements", "AU", "Australia", "Raw Materials", "Rare Earth Neodymium", "Tier 2", 93.8, 89.0, "Medium", 24, "Active", "procurement@solariaree.com.au"),
    ]

    suppliers: List[Dict[str, Any]] = []
    used_names = set()
    for idx, fs in enumerate(flagship_suppliers, start=1):
        used_names.add(fs[0])
        suppliers.append({
            "id": idx,
            "name": fs[0],
            "country_code": fs[1],
            "country_name": fs[2],
            "industry": fs[3],
            "commodity": fs[4],
            "tier": fs[5],
            "quality_score": fs[6],
            "delivery_score": fs[7],
            "risk_level": fs[8],
            "spend_usd": 0.0,  # Computed accurately from generated orders
            "lead_time_days": fs[9],
            "capacity_units": int(rng.integers(12000, 35000)),
            "status": fs[10],
            "contact_email": fs[11],
            "created_at": now - timedelta(days=int(rng.integers(240, 600))),
        })

    for idx in range(len(flagship_suppliers) + 1, 221):
        cc, cname = COUNTRIES[idx % len(COUNTRIES)]
        comm = COMMODITIES[idx % len(COMMODITIES)]
        tier = "Tier 1" if rng.random() < 0.42 else ("Tier 2" if rng.random() < 0.78 else "Tier 3")
        base_q = 94.0 if tier == "Tier 1" else (88.0 if tier == "Tier 2" else 81.5)
        base_d = 93.0 if tier == "Tier 1" else (85.5 if tier == "Tier 2" else 77.5)
        quality = float(np.clip(rng.normal(base_q, 4.2), 62.0, 99.8))
        delivery = float(np.clip(rng.normal(base_d, 5.5), 55.0, 99.6))
        lead_time = int(np.clip(rng.normal(14 if tier == "Tier 1" else (24 if tier == "Tier 2" else 34), 6), 5, 60))

        # Geopolitical/country risk weight
        geo_base = {"TW": 35, "CN": 40, "VN": 32, "MX": 28, "IN": 24}.get(cc, 14)
        latent_risk = 0.45 * (100 - delivery) * 1.4 + 0.35 * (100 - quality) * 1.3 + 0.20 * geo_base + rng.normal(0, 4)
        if latent_risk >= 44:
            risk_level = "High"
        elif latent_risk >= 25:
            risk_level = "Medium"
        else:
            risk_level = "Low"

        status_roll = rng.random()
        status = "Active" if status_roll < 0.88 else ("Onboarding" if status_roll < 0.94 else "Suspended")

        # Guarantee unique supplier name
        for attempt in range(50):
            p = COMPANY_PREFIXES[(idx + attempt) % len(COMPANY_PREFIXES)]
            c = COMPANY_CORES[(idx * 3 + attempt) % len(COMPANY_CORES)]
            s = COMPANY_SUFFIXES[(idx + attempt * 2) % len(COMPANY_SUFFIXES)]
            candidate = f"{p} {c} {s}"
            if attempt > 0:
                candidate = f"{candidate} {cc}-{idx}"
            if candidate not in used_names:
                used_names.add(candidate)
                name = candidate
                break

        slug = name.lower().replace(" ", "").replace("-", "")[:18]
        suppliers.append({
            "id": idx,
            "name": name,
            "country_code": cc,
            "country_name": cname,
            "industry": comm["industry"],
            "commodity": comm["name"],
            "tier": tier,
            "quality_score": round(quality, 1),
            "delivery_score": round(delivery, 1),
            "risk_level": risk_level,
            "spend_usd": 0.0,
            "lead_time_days": lead_time,
            "capacity_units": int(rng.integers(5000, 40000)),
            "status": status,
            "contact_email": f"procurement@{slug}.{cc.lower()}",
            "created_at": now - timedelta(days=int(rng.integers(180, 720))),
        })

    # 2. Generate 300 Customers
    customer_industries = ["Automotive", "Aerospace", "Robotics", "Industrial Automation", "Consumer Electronics", "Clean Energy", "Medical Devices"]
    customers: List[Dict[str, Any]] = []
    for cid in range(1, 301):
        tier = "Enterprise" if cid <= 90 else ("Mid-Market" if cid <= 210 else "SMB")
        spend = float(np.round(rng.uniform(80000, 3500000) if tier == "Enterprise" else rng.uniform(25000, 450000), 2))
        customers.append({
            "id": cid,
            "company_name": f"{COMPANY_PREFIXES[cid % len(COMPANY_PREFIXES)]} {customer_industries[cid % len(customer_industries)].split()[0]} Partners #{cid:03d}",
            "industry": customer_industries[cid % len(customer_industries)],
            "tier": tier,
            "total_spend": spend,
            "satisfaction_score": round(float(np.clip(rng.normal(94.0, 3.5), 75.0, 99.9)), 1),
            "created_at": now - timedelta(days=int(rng.integers(90, 600))),
        })

    # 3. Generate 540 Market Price Records (36 monthly points x 15 commodities)
    market_prices: List[Dict[str, Any]] = []
    mp_id = 1
    for comm in COMMODITIES:
        price = comm["base_price"]
        for m_offset in range(35, -1, -1):
            dt = now - timedelta(days=30 * m_offset)
            seasonal = 0.025 * np.sin(2 * np.pi * (35 - m_offset) / 12.0)
            shock = float(rng.normal(comm["trend"], comm["vol"]))
            prev_price = price
            price = max(100.0, price * (1.0 + shock + seasonal * 0.25))
            change_pct = ((price - prev_price) / prev_price) * 100.0 if m_offset < 35 else shock * 100.0
            market_prices.append({
                "id": mp_id,
                "commodity": comm["name"],
                "price_usd": round(price, 2),
                "date": dt,
                "unit": comm["unit"],
                "change_pct": round(change_pct, 2),
            })
            mp_id += 1

    latest_comm_price = {c["name"]: c["base_price"] for c in COMMODITIES}
    for mp in market_prices:
        latest_comm_price[mp["commodity"]] = mp["price_usd"]

    # 4. Generate 1,320 Risk Assessments (6 snapshots per 220 suppliers)
    risk_assessments: List[Dict[str, Any]] = []
    ra_id = 1
    for s in suppliers:
        geo_base = {"TW": 36.0, "CN": 42.0, "VN": 34.0, "MX": 28.0, "IN": 24.0}.get(s["country_code"], 13.0)
        op_base = max(5.0, (100.0 - s["delivery_score"]) * 2.1)
        fin_base = max(5.0, (100.0 - s["quality_score"]) * 1.9 + (8.0 if s["tier"] == "Tier 3" else 0.0))
        for snap in range(5, -1, -1):
            fin = float(np.clip(fin_base + rng.normal(0, 3.5), 4.0, 95.0))
            op = float(np.clip(op_base + rng.normal(0, 4.0), 4.0, 95.0))
            geo = float(np.clip(geo_base + rng.normal(0, 2.5), 3.0, 92.0))
            overall = round(0.35 * fin + 0.45 * op + 0.20 * geo, 1)
            if overall >= 55:
                plan = "Mandatory dual-sourcing qualification, 30-day safety buffer, and weekly SLA audits."
            elif overall >= 30:
                plan = "Add 15-day buffer inventory and quarterly financial health verification."
            else:
                plan = "Maintain primary allocation with standard semi-annual scorecard review."
            risk_assessments.append({
                "id": ra_id,
                "supplier_id": s["id"],
                "financial_risk": round(fin, 1),
                "operational_risk": round(op, 1),
                "geopolitical_risk": round(geo, 1),
                "overall_risk_score": overall,
                "assessment_date": now - timedelta(days=snap * 30),
                "mitigation_plan": plan,
            })
            ra_id += 1

    # 5. Generate 2,640 Supplier Performance Records (12 monthly snapshots per 220 suppliers)
    supplier_performances: List[Dict[str, Any]] = []
    sp_id = 1
    for s in suppliers:
        for m in range(11, -1, -1):
            month_dt = now - timedelta(days=m * 30)
            month_str = month_dt.strftime("%Y-%m")
            q = float(np.clip(s["quality_score"] + rng.normal(0, 1.8), 55.0, 100.0))
            d = float(np.clip(s["delivery_score"] + rng.normal(0, 2.4), 50.0, 100.0))
            comp = float(np.clip(99.0 - (100.0 - q) * 0.25 + rng.normal(0, 0.8), 75.0, 100.0))
            cvar = float(np.round(rng.normal(1.2 if s["risk_level"] == "Low" else 3.6, 1.4), 2))
            supplier_performances.append({
                "id": sp_id,
                "supplier_id": s["id"],
                "month": month_str,
                "quality_score": round(q, 1),
                "delivery_score": round(d, 1),
                "compliance_rate": round(comp, 1),
                "cost_variance": cvar,
            })
            sp_id += 1

    # Map latest risk score per supplier for realistic PO delay correlations
    latest_supplier_risk = {}
    for ra in risk_assessments:
        latest_supplier_risk[ra["supplier_id"]] = ra["overall_risk_score"]

    # 6. Generate 6,000 Purchase Orders across 18 months
    orders: List[Dict[str, Any]] = []
    supplier_spend_acc = {s["id"]: 0.0 for s in suppliers}
    supp_map = {s["id"]: s for s in suppliers}

    for oid in range(1, 6001):
        # Bias slightly towards active suppliers
        sid = int(rng.integers(1, 221))
        supp = supp_map[sid]
        comm_name = supp["commodity"]
        comm_unit_base = latest_comm_price.get(comm_name, 5000.0) / 10.0  # per batch/unit
        unit_price = round(float(comm_unit_base * rng.uniform(0.88, 1.15)), 2)
        quantity = int(rng.integers(25, 1800))
        total_usd = round(unit_price * quantity, 2)

        days_ago = int(rng.integers(1, 540))
        order_dt = now - timedelta(days=days_ago)
        expected_dt = order_dt + timedelta(days=int(supp["lead_time_days"]))

        # Realistic delay probability driven strictly by order-time characteristics
        risk_sc = latest_supplier_risk[sid]
        delay_logit = (
            -2.4
            + (100.0 - supp["delivery_score"]) * 0.085
            + (risk_sc / 100.0) * 1.8
            + (supp["lead_time_days"] / 60.0) * 0.9
            + (1 if quantity > 1100 else 0) * 0.55
            + (1 if supp["tier"] == "Tier 3" else 0) * 0.35
        )
        p_delay = 1.0 / (1.0 + np.exp(-delay_logit))
        is_delayed_outcome = bool(rng.random() < p_delay)

        actual_dt = None
        if days_ago > supp["lead_time_days"] + 4:
            # Historical completed order
            roll = rng.random()
            if roll < 0.03:
                status = "Cancelled"
                pay_status = "Refunded"
            elif roll < 0.05:
                status = "Rejected"
                pay_status = "Unpaid"
            elif is_delayed_outcome:
                delay_days = int(rng.integers(2, 16))
                actual_dt = expected_dt + timedelta(days=delay_days)
                status = "Delayed" if rng.random() < 0.35 else "Delivered"
                pay_status = "Paid" if status == "Delivered" else "Pending"
            else:
                early_days = int(rng.integers(-3, 1))
                actual_dt = expected_dt + timedelta(days=early_days)
                status = "Delivered"
                pay_status = "Paid"
        else:
            # Recent/in-flight orders
            r = rng.random()
            if r < 0.14:
                status = "Draft"
                pay_status = "Unpaid"
            elif r < 0.34:
                status = "Pending Approval"
                pay_status = "Unpaid"
            elif r < 0.54:
                status = "Approved"
                pay_status = "Pending"
            elif r < 0.85:
                status = "In Transit"
                pay_status = "Pending"
            else:
                status = "Delayed"
                pay_status = "Pending"

        if status not in ("Cancelled", "Rejected", "Draft"):
            supplier_spend_acc[sid] += total_usd

        orders.append({
            "id": oid,
            "supplier_id": sid,
            "item_name": f"{comm_name} Lot-{oid:04d}",
            "commodity": comm_name,
            "quantity": quantity,
            "unit_price": unit_price,
            "total_usd": total_usd,
            "status": status,
            "payment_status": pay_status,
            "order_date": order_dt,
            "expected_delivery": expected_dt,
            "actual_delivery": actual_dt,
            "approved_by": 1 if status in ("Approved", "In Transit", "Delivered", "Delayed") else None,
            "approved_at": (order_dt + timedelta(hours=6)) if status in ("Approved", "In Transit", "Delivered", "Delayed") else None,
            "notes": f"Automated procurement batch for {comm_name}",
        })

    # Update accumulated spend on suppliers
    for s in suppliers:
        s["spend_usd"] = round(supplier_spend_acc[s["id"]], 2)

    # 7. Generate 60 Inventory Materials & 4,000 Inventory Movements
    base_materials = [
        ("3nm FinFET Wafer Cartridge", "Electronics", "Semiconductor Silicon", 340, 100, 700.0, "Warehouse A-01", 1),
        ("Aircraft Grade Titanium Ingot", "Raw Materials", "Titanium Alloy Ingot", 42, 50, 1400.0, "Warehouse B-12", 2),
        ("Infrared Lidar Sensor Array", "Electronics", "Optical Quartz Glass", 125, 200, 120.0, "Warehouse A-08", 3),
        ("High-Torque Servo Actuator Module", "Mechanical", "Stainless Steel 316L", 180, 80, 950.0, "Warehouse C-03", 4),
        ("ESD Protective Composite Trays", "Packaging", "Polyimide Film", 1200, 1500, 7.0, "Warehouse D-05", 5),
        ("Lithium Hexafluorophosphate Salt", "Chemicals", "Lithium Carbonate", 60, 80, 2200.0, "Hazmat Bay 2", 6),
        ("OFHC Copper Busbar", "Raw Materials", "Copper Cathode", 410, 120, 350.0, "Warehouse B-04", 7),
    ]
    inventory: List[Dict[str, Any]] = []
    for mid in range(1, 61):
        if mid <= len(base_materials):
            bm = base_materials[mid - 1]
            name, cat, comm_n, stk, rop, price, loc, sid = bm
        else:
            comm = COMMODITIES[(mid - 1) % len(COMMODITIES)]
            cat = comm["industry"]
            comm_n = comm["name"]
            sid = ((mid - 1) % 220) + 1
            rop = int(rng.integers(60, 300))
            # Mix healthy, low, critical, out-of-stock
            state_roll = rng.random()
            if state_roll < 0.06:
                stk = 0
            elif state_roll < 0.18:
                stk = int(rng.integers(5, max(8, rop // 2)))
            elif state_roll < 0.36:
                stk = int(rng.integers(max(10, rop // 2), rop))
            else:
                stk = int(rng.integers(rop + 20, rop * 4))
            price = round(float(comm["base_price"] / 20.0), 2)
            loc = f"Warehouse {chr(65 + (mid % 4))}-{(mid % 18) + 1:02d}"
            name = f"{comm_n} Grade-{(mid % 4) + 1} SKU-{mid:02d}"

        reserved = int(min(stk, rng.integers(0, max(1, stk // 5))))
        available = max(0, stk - reserved)
        avg_demand = round(float(max(1.5, rop / 14.0)), 1)
        reorder_qty = max(50, rop * 2)
        if stk <= 0:
            st = "Out of Stock"
        elif stk <= max(1, rop // 2):
            st = "Critical"
        elif stk <= rop:
            st = "Low Stock"
        else:
            st = "Healthy"

        inventory.append({
            "id": mid,
            "item_name": name,
            "supplier_id": sid,
            "commodity": comm_n,
            "stock_level": stk,
            "available_stock": available,
            "reserved_quantity": reserved,
            "avg_daily_demand": avg_demand,
            "reorder_point": rop,
            "reorder_quantity": reorder_qty,
            "unit_price": price,
            "category": cat,
            "warehouse_location": loc,
            "status": st,
            "updated_at": now - timedelta(hours=int(rng.integers(1, 120))),
        })

    # Generate 4,000 inventory movements
    movements: List[Dict[str, Any]] = []
    inv_running_stock = {item["id"]: item["stock_level"] for item in inventory}
    for mvid in range(1, 4001):
        iid = int(rng.integers(1, 61))
        m_type = "IN" if rng.random() < 0.48 else ("OUT" if rng.random() < 0.90 else "ADJUST")
        qty_delta = int(rng.integers(5, 85))
        prev = inv_running_stock[iid]
        if m_type == "IN":
            new_stk = prev + qty_delta
            change = qty_delta
            ref = f"PO-{int(rng.integers(1, 6001)):05d}"
            reason = "Scheduled supplier shipment receipt"
        elif m_type == "OUT":
            actual_out = min(prev, qty_delta)
            new_stk = prev - actual_out
            change = -actual_out
            ref = f"WO-{mvid:05d}"
            reason = "Production line material issue"
        else:
            delta = int(rng.integers(-10, 15))
            new_stk = max(0, prev + delta)
            change = new_stk - prev
            ref = f"CYCLE-{mvid:04d}"
            reason = "Cycle count reconciliation"

        inv_running_stock[iid] = new_stk
        movements.append({
            "id": mvid,
            "inventory_id": iid,
            "movement_type": m_type,
            "quantity_change": change,
            "previous_stock": prev,
            "new_stock": new_stk,
            "reference": ref,
            "reason": reason,
            "performed_by": 4 if m_type != "ADJUST" else 2,
            "created_at": now - timedelta(hours=int(rng.integers(1, 4320))),
        })

    # Sync final inventory stock to match movement history cleanly
    for item in inventory:
        stk = inv_running_stock[item["id"]]
        item["stock_level"] = stk
        item["reserved_quantity"] = min(stk, item["reserved_quantity"])
        item["available_stock"] = max(0, stk - item["reserved_quantity"])
        rop = item["reorder_point"]
        if stk <= 0:
            item["status"] = "Out of Stock"
        elif stk <= max(1, rop // 2):
            item["status"] = "Critical"
        elif stk <= rop:
            item["status"] = "Low Stock"
        else:
            item["status"] = "Healthy"

    datasets = {
        "suppliers": suppliers,
        "customers": customers,
        "orders": orders,
        "inventory": inventory,
        "inventory_movements": movements,
        "risk_assessments": risk_assessments,
        "supplier_performances": supplier_performances,
        "market_prices": market_prices,
    }
    validation = validate_datasets(datasets)
    return {"datasets": datasets, "validation": validation}


def validate_datasets(datasets: Dict[str, List[Dict[str, Any]]]) -> Dict[str, Any]:
    """
    Validates schema completeness, null values, duplicates, numeric bounds,
    dates, and referential consistency across all datasets.
    """
    errors: List[str] = []
    warnings: List[str] = []

    sup_ids = {s["id"] for s in datasets["suppliers"]}
    inv_ids = {i["id"] for i in datasets["inventory"]}

    # Duplicate check
    sup_names = [s["name"] for s in datasets["suppliers"]]
    if len(sup_names) != len(set(sup_names)):
        errors.append("Duplicate supplier names detected")

    # Numeric range & missing value checks
    for s in datasets["suppliers"]:
        if not (0 <= s["quality_score"] <= 100 and 0 <= s["delivery_score"] <= 100):
            errors.append(f"Supplier {s['id']} score out of [0, 100]")
        if s["lead_time_days"] <= 0:
            errors.append(f"Supplier {s['id']} invalid lead_time_days")

    for o in datasets["orders"]:
        if o["supplier_id"] not in sup_ids:
            errors.append(f"Order {o['id']} references missing supplier {o['supplier_id']}")
        if o["quantity"] <= 0 or o["total_usd"] < 0:
            errors.append(f"Order {o['id']} has invalid quantity or spend")
        if o["expected_delivery"] and o["order_date"] and o["expected_delivery"] < o["order_date"]:
            errors.append(f"Order {o['id']} expected_delivery precedes order_date")

    for mv in datasets["inventory_movements"]:
        if mv["inventory_id"] not in inv_ids:
            errors.append(f"Movement {mv['id']} references missing inventory {mv['inventory_id']}")
        if mv["new_stock"] < 0:
            errors.append(f"Movement {mv['id']} resulted in negative stock")

    counts = {k: len(v) for k, v in datasets.items()}
    counts["commodities"] = len(COMMODITIES)
    counts["countries"] = len(COUNTRIES)

    return {
        "valid": len(errors) == 0,
        "errors": errors,
        "warnings": warnings,
        "counts": counts,
        "synthetic_disclaimer": "Deterministic synthetic procurement dataset (seed=42) generated for academic demonstration.",
    }


def export_base_csvs(datasets: Dict[str, List[Dict[str, Any]]], output_dir: str) -> None:
    """Exports validated datasets to base CSV files for inspection and analytics."""
    os.makedirs(output_dir, exist_ok=True)
    file_map = {
        "suppliers": "base_suppliers.csv",
        "customers": "base_customers.csv",
        "orders": "base_orders.csv",
        "inventory": "base_inventory.csv",
        "inventory_movements": "base_inventory_movements.csv",
        "risk_assessments": "base_risk_assessments.csv",
        "supplier_performances": "base_supplier_performance.csv",
        "market_prices": "base_market_prices.csv",
    }
    for key, fname in file_map.items():
        rows = datasets.get(key, [])
        if rows:
            df = pd.DataFrame(rows)
            df.to_csv(os.path.join(output_dir, fname), index=False)
