# SmartProcure AI deployment guide

This guide prepares the existing app for GitHub, Neon PostgreSQL, Render, and Vercel. It does not migrate the local SQLite data. The local databases and backups remain local and must not be uploaded or overwritten as part of deployment.

## 1. Put the project in a GitHub repository

Create or select a private GitHub repository, then commit the project without `.env` files, database files, uploaded user data, or credentials. The supplied `.gitignore` excludes these. This workspace currently has no Git remote, so it needs to be connected to the intended repository before either host can deploy it.

## 2. Create the Neon PostgreSQL database

Create a Neon project and copy its pooled connection string. Store the string as Render's `DATABASE_URL` secret; keep `sslmode=require` in the URL. The backend normalizes `postgres://` and `postgresql://` URLs to the installed psycopg 3 driver. A fresh database is initialized at backend startup using SQLAlchemy `create_all` and the project's additive migration helper. There is no Alembic migration history yet.

The deployment does not import `smartprocure.db` or its backup. If local records must be transferred, plan and validate a separate SQLite-to-PostgreSQL migration before directing users to the hosted database.

## 3. Deploy the backend on Render

Connect the repository to Render and use the included `render.yaml` blueprint, or configure the same values manually:

- Runtime: Python; root directory: `backend`
- Build: `pip install -r requirements.txt`
- Start: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Health check: `/health`
- Persistent disk: `/var/data`; uploads: `/var/data/uploads`
- Set `DATABASE_URL` to the Neon pooled URL.
- Set `FRONTEND_URL` and `CORS_ORIGINS` to the exact Vercel origin, without a trailing slash. For multiple origins, separate them in `CORS_ORIGINS` with commas.
- Set `OWNER_INITIAL_PASSWORD`, `MANAGER_DEMO_PASSWORD`, `ANALYST_DEMO_PASSWORD`, and `WORKER_DEMO_PASSWORD` to unique randomly generated values of at least 24 characters. These initialize missing role accounts; they do not reset an existing account's password.
- Render generates `SECRET_KEY` in the blueprint. Keep it stable across restarts and deploys; changing it invalidates existing JWTs.
- Keep `ENVIRONMENT=production`, `DEMO_MODE=false`, and `ENABLE_API_DOCS=false`.

The blueprint enables initial synthetic data and demo-account creation in a newly provisioned database. Production seeding refuses to replace procurement tables when any already contain data. To disable either seed behavior, set `SEED_SYNTHETIC_DATA=false` or `SEED_DEMO_USERS=false` before first startup. Do not set a production seed password to a local demo password.

## 4. Deploy the frontend on Vercel

Import the same GitHub repository in Vercel and set the root directory to `frontend`. Use the Vite framework preset, build command `npm run build`, and output directory `dist`. Add `VITE_API_URL` as the Render service origin, for example `https://your-api.onrender.com` (omit `/api`; the client adds it). `frontend/vercel.json` provides the SPA fallback rewrite from that project root.

After the Vercel domain is assigned, update Render's `FRONTEND_URL` and `CORS_ORIGINS` to that exact origin, save, and redeploy the API.

## 5. Verify and operate

1. Confirm Render reports the service healthy and `GET /health` returns status `healthy` with database `connected`.
2. Open the Vercel URL, sign in with the selected production role account, and check the dashboard and one read-only API-backed screen.
3. Confirm an unapproved origin cannot make credentialed API requests, docs are disabled, and uploads persist after an API restart.
4. Review Render logs for startup, migration, or seed errors. Configure Neon backups/restore procedures before relying on the service for important records.

The Render disk is suitable for a single service instance. If running multiple instances, move uploaded files to shared object storage. Use a managed database backup and test restore process; the app's startup schema helper is additive but is not a substitute for versioned migrations.

## Local environment

Copy `.env.example` to `.env`, set a private `SECRET_KEY`, then run Docker Compose. `.env` is ignored by Git. The default compose database points at the existing mounted root SQLite file; do not use that setting as a hosted production database configuration.
