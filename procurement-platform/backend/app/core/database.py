"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/core/database.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Database connection engine and session factory
WHY: Provides declarative SQLAlchemy Base and a safe dependency-injected
     database session generator for FastAPI endpoints.
USED BY: backend/app/models/*.py, backend/app/routers/*.py,
         backend/app/main.py
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Imports and Database Engine Setup
# ═══════════════════════════════════════════════════════════════════

from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from typing import Generator
from app.core.config import settings

# Configure SQLite engine with check_same_thread=False for multi-threaded FastAPI
connect_args = {"check_same_thread": False} if settings.DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(
    settings.DATABASE_URL,
    connect_args=connect_args,
    echo=False
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Declarative Base for all 11 models
Base = declarative_base()


# ═══════════════════════════════════════════════════════════════════
# SECTION: Database Dependency
# ═══════════════════════════════════════════════════════════════════

def get_db() -> Generator[Session, None, None]:
    """
    FastAPI dependency that yields a SQLAlchemy database session per request
    and guarantees safe closure upon completion or error.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
