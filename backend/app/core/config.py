"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/core/config.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Application configuration and environment variable loading
WHY: Centralizes settings, JWT secrets, database connection URLs,
     CORS rules, and optional OpenAI/NVIDIA AI API credentials.
USED BY: backend/app/main.py, backend/app/core/security.py,
         backend/app/core/database.py, backend/app/services/*.py
═══════════════════════════════════════════════════════════════════
"""

import os
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


def _default_secret_key() -> str:
    env_key = os.getenv("SECRET_KEY")
    if env_key:
        return env_key
    if os.getenv("ENVIRONMENT", "development").lower() == "production":
        raise RuntimeError("SECRET_KEY must be configured when ENVIRONMENT=production.")
    return "smartprocure-dev-secret-key-change-in-production-vit-group-12"


class Settings(BaseSettings):
    """
    Core application settings loaded from environment variables or safe dev defaults.
    """

    PROJECT_NAME: str = "SmartProcure AI"
    TAGLINE: str = "AI Procurement Intelligence & Supplier Analytics Platform"
    INSTITUTION: str = "Vishwakarma Institute of Technology"
    GROUP: str = "Group 12"
    GUIDE: str = "Prof. Amruta Mankawade"
    VERSION: str = "2.0.0"
    API_V1_STR: str = "/api"

    # Environment & Demo Governance
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    DEMO_MODE: bool = os.getenv("DEMO_MODE", "true").lower() in ("1", "true", "yes")
    SEED_DEMO_USERS: bool = os.getenv("SEED_DEMO_USERS", "").lower() in ("1", "true", "yes")
    SEED_SYNTHETIC_DATA: bool = os.getenv("SEED_SYNTHETIC_DATA", "").lower() in ("1", "true", "yes")
    ENABLE_API_DOCS: bool = os.getenv(
        "ENABLE_API_DOCS", "false" if os.getenv("ENVIRONMENT", "development").lower() == "production" else "true"
    ).lower() in ("1", "true", "yes")

    # Security & JWT Tokens
    SECRET_KEY: str = _default_secret_key()
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", str(60 * 24)))
    LOGIN_MAX_ATTEMPTS: int = int(os.getenv("LOGIN_MAX_ATTEMPTS", "5"))
    LOGIN_WINDOW_SECONDS: int = int(os.getenv("LOGIN_WINDOW_SECONDS", "300"))
    LOGIN_LOCKOUT_SECONDS: int = int(os.getenv("LOGIN_LOCKOUT_SECONDS", "60"))

    # Database Configuration (SQLite default with PostgreSQL support)
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./smartprocure.db")

    # Production-only initial demo users; required only when SEED_DEMO_USERS=true.
    OWNER_INITIAL_PASSWORD: str = os.getenv("OWNER_INITIAL_PASSWORD", "")
    MANAGER_DEMO_PASSWORD: str = os.getenv("MANAGER_DEMO_PASSWORD", "")
    ANALYST_DEMO_PASSWORD: str = os.getenv("ANALYST_DEMO_PASSWORD", "")
    WORKER_DEMO_PASSWORD: str = os.getenv("WORKER_DEMO_PASSWORD", "")

    # Optional OpenAI / NVIDIA AI-compatible API Configuration
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    OPENAI_BASE_URL: str = os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1")
    OPENAI_MODEL: str = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
    NVIDIA_API_KEY: str = os.getenv("NVIDIA_API_KEY", "")
    NVIDIA_BASE_URL: str = "https://integrate.api.nvidia.com/v1"
    NVIDIA_MODEL: str = "meta/llama-3.1-70b-instruct"

    # File Storage Paths
    UPLOAD_DIR: str = os.getenv(
        "UPLOAD_DIR",
        os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "data", "uploads"),
    )
    BASE_DATA_DIR: str = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "data", "base")

    # Restricted CORS Allowed Origins
    FRONTEND_URL: str = os.getenv("FRONTEND_URL", "")
    CORS_ORIGINS: str = os.getenv("CORS_ORIGINS", "")

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT.lower() == "production"

    @property
    def allow_demo_features(self) -> bool:
        return (not self.is_production) and self.DEMO_MODE

    @property
    def cors_origins_list(self) -> List[str]:
        configured = [origin.strip().rstrip("/") for origin in self.CORS_ORIGINS.split(",") if origin.strip()]
        if self.FRONTEND_URL.strip():
            configured.append(self.FRONTEND_URL.strip().rstrip("/"))
        if not self.is_production:
            configured.extend([
                "http://localhost:5173",
                "http://127.0.0.1:5173",
                "http://localhost:3000",
                "http://127.0.0.1:3000",
                "http://localhost:8000",
                "http://127.0.0.1:8000",
            ])
        return list(dict.fromkeys(configured))

    @property
    def seed_demo_users(self) -> bool:
        return self.SEED_DEMO_USERS or (not self.is_production and self.DEMO_MODE)

    @property
    def seed_synthetic_data(self) -> bool:
        return self.SEED_SYNTHETIC_DATA or (not self.is_production and self.DEMO_MODE)


settings = Settings()

os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
os.makedirs(settings.BASE_DATA_DIR, exist_ok=True)
