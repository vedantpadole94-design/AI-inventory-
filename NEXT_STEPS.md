# SmartProcure AI — Next Steps

1. **Complete runtime verification:** Start Docker Desktop, then run `docker compose build`. For container startup verification, use an isolated database copy or temporary volume so the existing root and backend SQLite files remain untouched.
2. **Finish browser UAT:** The redesigned dashboard and primary operational routes have been smoke-checked at 476px and 1440px with no page-wide horizontal overflow. Complete role-specific Analytics, Copilot, Administration, and Settings flows, then exercise order edit/approval/cancellation, stock-in/out/adjustment, admin lifecycle, CSV upload, filters, exports, theme persistence, and logout.
3. **Validate operational data constraints:** Check that reserved inventory never exceeds stock, that updates maintain available-stock invariants, and that supplier/order totals remain consistent for every status transition.
4. **Review model quality:** Replace or clearly retain synthetic labels as demo-only; evaluate supplier risk, delay, and price models against independently sourced and time-appropriate data before claiming real-world accuracy.
5. **Persist model artifacts:** If models are needed across restarts or multiple workers, add reproducible artifact versions and invalidate/retrain on relevant data changes.
6. **Address quality warnings:** Migrate Pydantic schemas from class-based `Config` to `ConfigDict`; split the large Three.js globe chunk; add a frontend automated test command and tests for role routes and high-value forms.
7. **Clarify source control:** Initialize or reconnect the workspace to its intended Git repository before relying on status/diff-based handoff; the current workspace root has no `.git` directory.

## Commands used

Run the canonical backend from the workspace root:

```bash
./backend/.venv/bin/uvicorn backend.app.main:app --reload --port 8001
```

Run the frontend through the canonical backend on port 8001:

```bash
cd frontend
VITE_API_PROXY_TARGET=http://127.0.0.1:8001 npm run dev -- --host 127.0.0.1 --port 5174 --strictPort
```

Run checks:

```bash
./backend/.venv/bin/pytest -q backend/tests
cd frontend && npm run build
docker compose config --quiet
```

The `docker compose build` command was attempted but could not connect to the Docker daemon.
