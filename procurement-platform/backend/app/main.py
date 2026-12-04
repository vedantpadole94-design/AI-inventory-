"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/main.py
═══════════════════════════════════════════════════════════════════
PURPOSE: FastAPI Main Application Entrypoint
WHY: Initializes database tables, mounts CORS middleware, registers all
     10 REST and ML routers, mounts static uploads, and triggers demo
     seeding on application startup.
USED BY: uvicorn app.main:app, Dockerfile, Production Runners
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Imports and Configuration
# ═══════════════════════════════════════════════════════════════════

import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.core.database import Base, engine, SessionLocal
from app.services.seed_service import seed_database

# Import all routers
from app.routers.auth import router as auth_router
from app.routers.custom_data import router as custom_data_router
from app.routers.admin import router as admin_router
from app.routers.manager import router as manager_router
from app.routers.suppliers import router as suppliers_router
from app.routers.orders import router as orders_router
from app.routers.inventory import router as inventory_router
from app.routers.analytics import router as analytics_router
from app.routers.forecasting import router as forecasting_router
from app.routers.copilot import router as copilot_router
from app.routers.settings import router as settings_router


# ═══════════════════════════════════════════════════════════════════
# SECTION: Application Lifespan (Startup & Shutdown)
# ═══════════════════════════════════════════════════════════════════

@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Application lifespan context manager:
    - Creates database tables if not existing
    - Automatically seeds demo accounts and multi-tier enterprise data
    """
    print(f"[{settings.PROJECT_NAME}] Initializing database tables...")
    Base.metadata.create_all(bind=engine)

    # Seed demo data in transaction
    db = SessionLocal()
    try:
        seed_database(db)
    except Exception as e:
        print(f"[{settings.PROJECT_NAME}] Warning during database seed: {e}")
    finally:
        db.close()

    print(f"[{settings.PROJECT_NAME}] Ready for requests.")
    yield
    print(f"[{settings.PROJECT_NAME}] Shutting down cleanly.")


# ═══════════════════════════════════════════════════════════════════
# SECTION: FastAPI App Definition & Middleware
# ═══════════════════════════════════════════════════════════════════

app = FastAPI(
    title=settings.PROJECT_NAME,
    description=(
        f"{settings.TAGLINE}\n\n"
        f"Academic Capstone: {settings.INSTITUTION} | {settings.GROUP} | {settings.GUIDE}"
    ),
    version=settings.VERSION,
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc"
)

# Configure CORS for modern web frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static uploads directory for file previews
if os.path.exists(settings.UPLOAD_DIR):
    app.mount("/static/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")


# ═══════════════════════════════════════════════════════════════════
# SECTION: Router Registration
# ═══════════════════════════════════════════════════════════════════

app.include_router(auth_router, prefix=settings.API_V1_STR)
app.include_router(custom_data_router, prefix=settings.API_V1_STR)
app.include_router(admin_router, prefix=settings.API_V1_STR)
app.include_router(manager_router, prefix=settings.API_V1_STR)
app.include_router(suppliers_router, prefix=settings.API_V1_STR)
app.include_router(orders_router, prefix=settings.API_V1_STR)
app.include_router(inventory_router, prefix=settings.API_V1_STR)
app.include_router(analytics_router, prefix=settings.API_V1_STR)
app.include_router(forecasting_router, prefix=settings.API_V1_STR)
app.include_router(copilot_router, prefix=settings.API_V1_STR)
app.include_router(settings_router, prefix=settings.API_V1_STR)


# ═══════════════════════════════════════════════════════════════════
# SECTION: Root Health Check
# ═══════════════════════════════════════════════════════════════════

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
        "docs": "/docs",
        "version": settings.VERSION
    }
