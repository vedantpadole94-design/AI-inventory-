"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/main.py
═══════════════════════════════════════════════════════════════════
PURPOSE: FastAPI Main Application Entrypoint
WHY: Initializes database tables & migrations, mounts restricted CORS,
     registers all routers, and triggers idempotent non-prod seeding.
USED BY: uvicorn app.main:app, Dockerfile, Production Runners
═══════════════════════════════════════════════════════════════════
"""

import os
import sys
import logging
from pathlib import Path
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi import HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from backend.app.core.config import settings
from backend.app.core.database import Base, SessionLocal, engine, run_schema_migrations
from backend.app.services.seed_service import seed_database

from backend.app.routers.auth import router as auth_router
from backend.app.routers.dashboard import router as dashboard_router
from backend.app.routers.custom_data import router as custom_data_router
from backend.app.routers.admin import router as admin_router
from backend.app.routers.manager import router as manager_router
from backend.app.routers.suppliers import router as suppliers_router
from backend.app.routers.orders import router as orders_router
from backend.app.routers.inventory import router as inventory_router
from backend.app.routers.risk import router as risk_router
from backend.app.routers.analytics import router as analytics_router
from backend.app.routers.forecasting import router as forecasting_router
from backend.app.routers.copilot import router as copilot_router
from backend.app.routers.settings import router as settings_router
from backend.app.routers.reports import router as reports_router

logger = logging.getLogger("smartprocure")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Creates tables, applies additive migrations, and idempotently seeds demo data."""
    logger.info("%s initializing database tables and migrations", settings.PROJECT_NAME)
    Base.metadata.create_all(bind=engine)
    run_schema_migrations(engine)

    db = SessionLocal()
    try:
        seed_database(db)
    except Exception:
        if settings.is_production:
            raise
        logger.exception("%s database seed failed", settings.PROJECT_NAME)
    finally:
        db.close()

    logger.info("%s ready for requests (%s)", settings.PROJECT_NAME, settings.ENVIRONMENT)
    yield
    logger.info("%s shutting down cleanly", settings.PROJECT_NAME)


app = FastAPI(
    title=settings.PROJECT_NAME,
    description=(
        f"{settings.TAGLINE}\n\n"
        f"Academic Capstone: {settings.INSTITUTION} | {settings.GROUP} | {settings.GUIDE}"
    ),
    version=settings.VERSION,
    lifespan=lifespan,
    docs_url="/docs" if settings.ENABLE_API_DOCS else None,
    redoc_url="/redoc" if settings.ENABLE_API_DOCS else None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

if os.path.exists(settings.UPLOAD_DIR):
    app.mount("/static/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

app.include_router(auth_router, prefix=settings.API_V1_STR)
app.include_router(dashboard_router, prefix=settings.API_V1_STR)
app.include_router(custom_data_router, prefix=settings.API_V1_STR)
app.include_router(admin_router, prefix=settings.API_V1_STR)
app.include_router(manager_router, prefix=settings.API_V1_STR)
app.include_router(suppliers_router, prefix=settings.API_V1_STR)
app.include_router(orders_router, prefix=settings.API_V1_STR)
app.include_router(inventory_router, prefix=settings.API_V1_STR)
app.include_router(risk_router, prefix=settings.API_V1_STR)
app.include_router(analytics_router, prefix=settings.API_V1_STR)
app.include_router(forecasting_router, prefix=settings.API_V1_STR)
app.include_router(copilot_router, prefix=settings.API_V1_STR)
app.include_router(settings_router, prefix=settings.API_V1_STR)
app.include_router(reports_router, prefix=settings.API_V1_STR)


@app.get("/")
def root_health_check():
    """System health check and attribution metadata."""
    return {
        "status": "online",
        "platform": settings.PROJECT_NAME,
        "tagline": settings.TAGLINE,
        "institution": settings.INSTITUTION,
        "group": settings.GROUP,
        "guide": settings.GUIDE,
        "environment": settings.ENVIRONMENT,
        "demo_mode": settings.allow_demo_features,
        "docs": "/docs" if settings.ENABLE_API_DOCS else None,
        "version": settings.VERSION,
    }


@app.get("/health")
def health_check():
    """Container and load-balancer probe, including database connectivity."""
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except Exception as exc:
        logger.exception("Health check database connection failed")
        raise HTTPException(status_code=503, detail="Database unavailable") from exc
    return {"status": "healthy", "version": settings.VERSION, "database": "connected"}
