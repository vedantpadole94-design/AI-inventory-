# ═══════════════════════════════════════════════════════════════════
# FILE: backend/Dockerfile
# ═══════════════════════════════════════════════════════════════════
# PURPOSE: Production Docker container build for FastAPI backend
# WHY: Packages Python runtime, ML libraries, and uvicorn server.
# USED BY: docker-compose.yml, Cloud Deployment
# ═══════════════════════════════════════════════════════════════════

FROM python:3.11-slim

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy dependency specifications
COPY requirements.txt .

# Install dependencies
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# Copy application source
COPY . .

# Expose API port
EXPOSE 8000

# Launch server
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
