# ═══════════════════════════════════════════════════════════════════
# FILE: backend/Dockerfile
# ═══════════════════════════════════════════════════════════════════
# PURPOSE: Production Docker container build for FastAPI backend
# WHY: Packages Python runtime, ML libraries, and uvicorn server.
# USED BY: docker-compose.yml, Cloud Deployment
# ═══════════════════════════════════════════════════════════════════

FROM python:3.11-slim

WORKDIR /workspace

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy dependency specifications
COPY requirements.txt ./backend/requirements.txt

# Install dependencies
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r backend/requirements.txt

# Copy application source
COPY . ./backend

# Expose API port
EXPOSE 8000

# Launch server
CMD ["uvicorn", "backend.app.main:app", "--host", "0.0.0.0", "--port", "8000"]
