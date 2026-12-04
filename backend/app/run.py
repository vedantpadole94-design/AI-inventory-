"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/run.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Direct execution entrypoint for backend server
WHY: Allows simple zero-configuration launch via:
     python -m app.run or python backend/app/run.py
USED BY: Developer terminal launch, Docker startup
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Server Startup
# ═══════════════════════════════════════════════════════════════════

import os
import sys
import uvicorn

# Ensure parent directory is in sys.path
current_dir = os.path.dirname(os.path.abspath(__file__))
backend_dir = os.path.dirname(current_dir)
project_root = os.path.dirname(backend_dir)
if project_root not in sys.path:
    sys.path.insert(0, project_root)
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

if __name__ == "__main__":
    uvicorn.run("backend.app.main:app", host="0.0.0.0", port=8000, reload=True)
