"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/core/database.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Database connection engine, session factory, and schema migration helper
WHY: Provides declarative SQLAlchemy Base, dependency-injected database
     sessions, and safe additive migrations for existing SQLite/PostgreSQL DBs.
USED BY: backend/app/models/*.py, backend/app/routers/*.py,
         backend/app/main.py
═══════════════════════════════════════════════════════════════════
"""

from typing import Generator
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from backend.app.core.config import settings

def normalize_database_url(url: str) -> str:
    """Normalize provider PostgreSQL URLs to the installed psycopg 3 driver."""
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://"):]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://"):]
    return url


database_url = normalize_database_url(settings.DATABASE_URL)
is_sqlite = database_url.startswith("sqlite")
connect_args = {"check_same_thread": False} if is_sqlite else {}
engine_options = {
    "connect_args": connect_args,
    "echo": False,
    "pool_pre_ping": True,
}
if not is_sqlite:
    engine_options.update({"pool_size": 5, "max_overflow": 2, "pool_recycle": 300})

engine = create_engine(database_url, **engine_options)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db() -> Generator[Session, None, None]:
    """
    FastAPI dependency yielding a SQLAlchemy session per request and closing safely.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def run_schema_migrations(target_engine=None) -> None:
    """
    Applies safe additive column migrations so existing databases remain compatible
    with new fields introduced across platform upgrades.
    """
    eng = target_engine or engine
    inspector = inspect(eng)
    existing_tables = set(inspector.get_table_names())

    additive_columns = {
        "users": [
            ("last_login", "TIMESTAMP"),
        ],
        "suppliers": [
            ("country_name", "VARCHAR(100) DEFAULT 'United States'"),
            ("commodity", "VARCHAR(100) DEFAULT 'Semiconductor Silicon'"),
            ("capacity_units", "INTEGER DEFAULT 10000"),
            ("updated_at", "DATETIME"),
        ],
        "purchase_orders": [
            ("commodity", "VARCHAR(100) DEFAULT 'Semiconductor Silicon'"),
            ("unit_price", "FLOAT DEFAULT 0.0"),
            ("actual_delivery", "DATETIME"),
            ("payment_status", "VARCHAR(50) DEFAULT 'Pending'"),
            ("approved_by", "INTEGER"),
            ("approved_at", "DATETIME"),
            ("notes", "TEXT"),
        ],
        "inventory": [
            ("supplier_id", "INTEGER"),
            ("commodity", "VARCHAR(100) DEFAULT 'Semiconductor Silicon'"),
            ("available_stock", "INTEGER DEFAULT 0"),
            ("reserved_quantity", "INTEGER DEFAULT 0"),
            ("avg_daily_demand", "FLOAT DEFAULT 5.0"),
            ("reorder_quantity", "INTEGER DEFAULT 100"),
        ],
    }

    with eng.begin() as conn:
        for table_name, columns in additive_columns.items():
            if table_name not in existing_tables:
                continue
            current_cols = {col["name"] for col in inspector.get_columns(table_name)}
            for col_name, col_def in columns:
                if col_name not in current_cols:
                    conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_def}"))
