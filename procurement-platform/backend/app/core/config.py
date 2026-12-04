"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/core/config.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Application configuration and environment variable loading
WHY: Centralizes settings, JWT secrets, database connection URLs,
     and NVIDIA AI API credentials with validation using Pydantic.
USED BY: backend/app/main.py, backend/app/core/security.py,
         backend/app/core/database.py, backend/app/services/*.py
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Imports and Environment Setup
# ═══════════════════════════════════════════════════════════════════

from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List
import os


# ═══════════════════════════════════════════════════════════════════
# SECTION: Settings Definition
# ═══════════════════════════════════════════════════════════════════

class Settings(BaseSettings):
    """
    Core application settings loaded from environment or default fallbacks.
    Provides type-safe configuration across the SmartProcure AI backend.
    """

    # Project Identity
    PROJECT_NAME: str = "SmartProcure AI"
    TAGLINE: str = "Intelligent Procurement & Supplier Analytics Platform"
    INSTITUTION: str = "Vishwakarma Institute of Technology"
    GROUP: str = "Group 12"
    GUIDE: str = "Prof. Amruta Mankawade"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api"

    # Security & JWT Tokens
    SECRET_KEY: str = "smartprocure-super-secret-key-vit-group-12-enterprise-grade-2025"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days for development/demo ease

    # Database Configuration (SQLite default with PostgreSQL support)
    DATABASE_URL: str = "sqlite:///./smartprocure.db"

    # NVIDIA AI / OpenAI-compatible API Configuration
    NVIDIA_API_KEY: str = os.getenv("NVIDIA_API_KEY", "")
    NVIDIA_BASE_URL: str = "https://integrate.api.nvidia.com/v1"
    NVIDIA_MODEL: str = "meta/llama-3.1-70b-instruct"

    # File Storage Paths
    UPLOAD_DIR: str = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "data", "uploads")
    BASE_DATA_DIR: str = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "data", "base")

    # CORS Allowed Origins
    CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://localhost:8000",
        "*"
    ]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )


# Instantiate singleton settings object
settings = Settings()

# Ensure required runtime directories exist
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
os.makedirs(settings.BASE_DATA_DIR, exist_ok=True)
