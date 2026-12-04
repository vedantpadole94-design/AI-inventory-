# 🚀 SmartProcure AI
### Intelligent Procurement & Supplier Analytics Platform

> **Institution:** Vishwakarma Institute of Technology (VIT Pune)  
> **Group:** Group 12  
> **Project Guide:** Prof. Amruta Mankawade  
> **Standard:** Final-Year Enterprise Capstone ($5,000/month SaaS Grade)

---

## 🌟 Executive Overview

**SmartProcure AI** is an academic procurement and supply-chain demonstration platform. It includes supplier scorecards, seeded synthetic commodity history, CSV data blending, procurement forecasting and risk models, and a data-grounded Copilot. An OpenAI-compatible service such as NVIDIA Nemotron can optionally polish Copilot responses; deterministic database-grounded answers work without an API key.

The active application is in the root `backend/` and `frontend/` directories. The nested `procurement-platform/` directory is an older partial copy. Local SQLite databases are already present; keep them and their backups when working with the demo.

---

## 💎 Design System & Aesthetic Standard

- **Theme & Palette:** Linear / Vercel / Stripe design language.
  - Background: `#FAFAF9`
  - Cards & Surfaces: `#FFFFFF`
  - Primary Accent: `#4F46E5` (Indigo)
  - Success / High Yield: `#059669` (Emerald)
  - Operational / Info: `#2563EB` (Blue)
  - Alert / High Risk: `#E11D48` (Rose)
- **Typography:** Inter (headings/body) + JetBrains Mono (metrics, currencies, IDs).
- **Motion & 3D:** 60fps Framer Motion transitions, active menu tab slide with `layoutId`, and a **React Three Fiber 3D interactive global supply chain network**.

---

## 🛡️ Strict Role-Based Access Control (RBAC)

The platform enforces 4 isolated access tiers across API middleware and UI routing:

| Role | Permissions & Operational Scope |
| :--- | :--- |
| **OWNER (Admin)** | Full administrative privileges. Direct editing/deletion of suppliers, orders, inventory, and system settings. Approves or rejects Manager Edit Requests with automatic database write execution. Manages user roles. |
| **MANAGER** | Full visibility of operations, analytics, forecasting, and CSV uploads. **Cannot directly modify core tables.** Submits formal **Edit Requests** (with justification) to the Owner's approval queue. |
| **DATA ANALYST** | Read-only analytical access across all dashboards, forecasting models, risk matrices, and the AI Copilot. Cannot mutate records or access admin settings. |
| **WORKER** | Restricted access to physical **Warehouse Inventory & Stock Counts** only. All financial data, supplier scorecards, analytics, and AI Copilot queries are strictly blocked (`403 Forbidden`). |

---

## 👥 Demo Evaluation Accounts

Click any account on the `/login` screen or use the **Demo Role Switcher** in the top navigation bar:

| Role | Demo Email |
| :--- | :--- | :--- |
| **OWNER** | `owner@smartprocure.ai` |
| **MANAGER** | `manager@smartprocure.ai` |
| **DATA ANALYST** | `analyst@smartprocure.ai` |
| **WORKER** | `worker@smartprocure.ai` |

Local seeded demo passwords are for evaluation only. Production demo accounts, when explicitly enabled, require separate strong passwords supplied through deployment secrets. Never reuse local demo passwords in a public deployment.

---

## 🧠 7 Operational Machine Learning Models

1. **Delivery Delay Predictor:** Supervised regression estimating shipment lag (days) and probability based on lead time, vendor reliability, and geopolitical risk.
2. **Commodity Price Forecaster:** Ridge regression using lagged prices and a rolling mean, with chronological validation against a naive persistence baseline. Seeded history is synthetic.
3. **Supplier Risk:** A transparent weighted risk score and a Random Forest classifier evaluated against the seeded risk labels.
4. **Procurement Anomaly Detector:** Unsupervised Isolation Forest identifying irregular purchase quantities and price deviations.
5. **Supplier Strategic Clustering:** K-Means clustering classifying vendors into Strategic Core, Operational Preferred, and Tactical tiers.
6. **Inventory Reorder Planning:** Reorder-point and safety-stock calculations based on recorded demand and supplier lead time.
7. **Cost Optimization:** Heuristic bundle analysis for potential volume consolidation savings.

---

## 📂 CSV Data Upload & AI Blending Workflow

1. Navigate to `/upload` or use **Blend CSV in Chat** directly inside `/copilot`.
2. Drag and drop any CSV file (or use sample CSVs in `backend/data/sample_uploads/`).
3. Client-side **PapaParse** instantly parses headers and displays a live 5-row preview.
4. Select Blending Strategy:
   - **CUSTOM DATASET:** Cached as an isolated analytical source available to Copilot.
   - **APPEND ROWS:** Blends new vendor or stock rows into active tables.
   - **REPLACE TABLE:** Atomically updates the entire target schema.
5. In **AI Copilot**, queries like *"How many suppliers do we have?"* immediately reflect the combined count of base records plus uploaded CSV records.

---

## 🛠️ Tech Stack Architecture

- **Backend:**
  - Python 3.11+ / FastAPI
  - SQLAlchemy 2.0 ORM + SQLite / PostgreSQL
  - JWT Authentication (`python-jose` + `passlib[bcrypt]`)
  - Pandas, NumPy, Scikit-Learn
  - OpenAI SDK configured for NVIDIA Nemotron LLM endpoints
- **Frontend:**
  - React 18 + TypeScript + Vite
  - TailwindCSS + Framer Motion
  - React Three Fiber (`@react-three/fiber`, `@react-three/drei`, `three`)
  - TanStack Query v5 + Zustand State Management
  - Recharts + PapaParse + Lucide React + Sonner
- **Containerization:**
  - Docker + Docker Compose

---

## 🚀 Quickstart & Local Setup

### Terminal 1 — Backend
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
*API Swagger Documentation will be live at `http://localhost:8000/docs`.*

### Terminal 2 — Frontend
```bash
cd frontend
npm install
npm run dev
```
*Frontend will launch at `http://localhost:5173`.*

---

## 🐳 Docker Compose Launch

To run the complete platform inside isolated production containers:
```bash
docker compose up --build
```
- Frontend UI: `http://localhost:3000`
- Backend API: `http://localhost:8000`
- Swagger Docs: `http://localhost:8000/docs`

Docker Compose uses the root `smartprocure.db` file and the backend data directory for persistence. Set `SECRET_KEY` to a private, strong value before using the stack outside a local demo.

---

## 🏛️ Academic Attribution
- **Institution:** Vishwakarma Institute of Technology, Pune
- **Capstone Project:** Group 12
- **Faculty Guide:** Prof. Amruta Mankawade
- **Semester:** Term V / Final Year Capstone
