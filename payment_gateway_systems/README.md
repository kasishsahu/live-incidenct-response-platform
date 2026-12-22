# Payflow — Payment Gateway Simulation

A portfolio-quality, **simulated** payment platform demonstrating transactional API design, authentication, idempotency, auditability, refunds, webhook verification, and a connected React dashboard.

> **This is not a payment processor.** It does not process real money, connect to a real provider, accept card data, or store card numbers/CVVs. Choose a deterministic simulated approval or decline instead.

## Architecture

```mermaid
flowchart LR
  Browser["React + Vite dashboard"] -->|"JWT / JSON"| API["FastAPI REST API"]
  API --> ORM["SQLAlchemy domain services"]
  ORM --> PG[("PostgreSQL\nsource of truth")]
  API -. "best-effort cache + rate limits" .-> Redis[("Redis")]
  ORM --> Audit["Transaction audit log"]
  ORM --> Events["Signed webhook events + delivery schedule"]
  API --> Docs["OpenAPI / Swagger"]
```

```text
payment_gateway_systems/
├── backend/
│   ├── app/
│   │   ├── api/v1/       # versioned route handlers and dependencies
│   │   ├── core/         # settings, JWT/password security, Redis
│   │   ├── db/           # SQLAlchemy base and sessions
│   │   ├── models/       # normalized relational entities and enums
│   │   ├── schemas/      # Pydantic request/response validation
│   │   ├── services/     # state transitions, idempotency helpers, webhooks
│   │   ├── cli.py        # secure administrator bootstrap
│   │   └── main.py       # FastAPI app, middleware, error handlers, health
│   ├── alembic/          # versioned schema migrations
│   └── tests/            # isolated SQLite API tests
├── frontend/
│   ├── src/api/          # Axios API client
│   ├── src/components/   # layout, loading, status, access guards
│   ├── src/context/      # session auth and toast notifications
│   └── src/pages/        # login, dashboard, payments, refunds, webhooks, admin
├── compose.yaml
└── .env.example
```

## Features

- Argon2 password hashing, expiring JWT access tokens, `USER`/`ADMIN` authorization.
- Payment lifecycle `CREATED → PROCESSING → SUCCESS | FAILED`, unique UUID transaction IDs, failure simulation, and separately tracked failed-payment retries.
- PostgreSQL idempotency records scoped to the caller, storing a canonical request hash and original payment; identical retries return the same transaction, conflicting payloads receive `409`.
- Atomic SQLAlchemy transactions, guarded state transitions, row locking for refunds, database uniqueness constraints, and append-only state-transition audit entries.
- Partial/full refunds with per-payment balance validation and idempotent refund requests.
- HMAC-SHA256 signed events, a five-minute timestamp window, unique event IDs, stored delivery attempts, and exponential retry scheduling (2, 4, 8, 16, 32 seconds; maximum five attempts).
- Redis-backed status caching and per-IP rate limiting. Redis failures are logged and fail open; PostgreSQL remains authoritative.
- Role-protected operational analytics, transaction/refund views, and webhook-delivery monitoring.
- Responsive dashboard pages are connected to the API; no sample-only transaction data is displayed.
- Centralized JSON errors, input validation, strict CORS origins, database readiness checks, Alembic migrations, and Docker health checks.

### Transaction and idempotency flow

1. Authenticated client sends a positive decimal amount, supported ISO currency, simulation outcome, and an `Idempotency-Key`.
2. The API hashes the normalized request and checks the caller/key pair. A matching request returns the stored payment; a differing hash returns `409 Conflict`.
3. One database transaction creates the payment and idempotency row, records `CREATED → PROCESSING → terminal` audit entries, and stores the signed event and pending delivery record.
4. The unique `(user_id, key)` constraint arbitrates concurrent duplicates. A losing request reads and returns the winning payment.
5. Refunds lock the original payment row and validate the remaining successful-refund balance before committing.

Payment outcomes in this project are synchronous and deterministic by user choice; no provider call or real settlement occurs.

## Database

Alembic creates these normalized PostgreSQL tables:

| Table | Purpose and key constraints |
|---|---|
| `users` | Unique email, Argon2 hash, role, timestamps |
| `payments` | Amount/currency/status, attempt chain, owner FK, positive amount checks and status/owner indexes |
| `idempotency_keys` | Unique `(user_id, key)`, canonical request hash, associated payment FK |
| `refunds` | Payment/owner FKs, positive amount, request hash, unique `(user_id, idempotency_key)` |
| `webhook_events` | Unique provider event ID, JSON payload, signature, optional payment FK |
| `webhook_deliveries` | Event/owner FKs, status, attempt count, retry timestamp, last result |
| `transaction_audit_logs` | Payment/actor FKs, previous/new state, detail and timestamp |

`payments.parent_payment_id` records retry ancestry. Refund amounts are stored against the original payment and are not mixed across currencies in analytics; volume is reported **per currency**, without inventing exchange rates.

## API

Interactive OpenAPI docs: `http://localhost:8000/docs`

All business routes are under `/api/v1`.

| Method | Path | Access |
|---|---|---|
| `POST` | `/auth/register`, `/auth/login` | Public, rate limited |
| `GET` | `/auth/me` | Authenticated |
| `POST` | `/payments` | Authenticated; requires `Idempotency-Key` |
| `GET` | `/payments`, `/payments/{id}`, `/payments/{id}/audit` | Owner |
| `POST` | `/payments/{id}/retry` | Owner; requires `Idempotency-Key` |
| `POST` | `/payments/{id}/refund` | Owner; requires `Idempotency-Key` |
| `GET` | `/refunds` | Owner |
| `POST` | `/webhooks/test` | Authenticated, signed simulated provider event |
| `GET` | `/webhooks/events`, `/webhooks/deliveries` | Owner |
| `POST` | `/webhooks/deliveries/{id}/retry` | Owner |
| `GET` | `/dashboard/summary` | Authenticated |
| `GET` | `/admin/analytics`, `/admin/transactions`, `/admin/refunds`, `/admin/webhook-deliveries` | Admin |
| `GET` | `/health`, `/health/ready` | Public |

Errors use `{"error":{"code":<status>,"message":"..."}}`; validation responses also include field details. Payment creation returns `201` initially and `200` for an identical idempotent replay.

`POST /webhooks/test` accepts `event_id`, Unix `timestamp`, and a JSON `payload`. In simulator mode, omitting `signature` asks the server to sign the test event; a supplied signature is verified. For integrations, the signing input is `timestamp.event_id.SHA256(canonical_json(payload))`, HMAC-SHA256 with `WEBHOOK_SECRET`. Event IDs are unique and timestamps outside ±300 seconds are rejected.

## Local setup

### Docker Compose (recommended)

From this directory:

```powershell
Copy-Item .env.example .env
# Replace SECRET_KEY and WEBHOOK_SECRET with independent random values before use.
docker compose up --build
```

Open the dashboard at `http://localhost:5173`, API docs at `http://localhost:8000/docs`, and readiness at `http://localhost:8000/health/ready`. Compose starts PostgreSQL and password-protected Redis, runs Alembic before the API, and persists both data stores in named volumes.

To create an administrator, use the interactive command (password is prompted, not supplied on the command line):

```powershell
docker compose exec backend python -m app.cli create-admin admin@example.com
```

### Backend tests / local development

Python 3.11+ is recommended. From `backend`:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
$env:SECRET_KEY = (python -c "import secrets; print(secrets.token_urlsafe(48))")
$env:WEBHOOK_SECRET = (python -c "import secrets; print(secrets.token_urlsafe(48))")
$env:DATABASE_URL = "sqlite:///./payment_gateway.db"
python -m alembic upgrade head
python -m pytest
```

Tests create an isolated SQLite database per test. For a live PostgreSQL/Redis development environment, run `docker compose up -d postgres redis`, then from `backend` set `SECRET_KEY`, `WEBHOOK_SECRET`, `DATABASE_URL` (host port `5433`), `REDIS_URL` (host port `6380`), and `FRONTEND_ORIGINS` in the current shell before starting `uvicorn app.main:app --reload`. Set the frontend's `VITE_API_URL` (see `frontend/.env.example`) and run `npm ci; npm run dev` from `frontend`.

### Dashboard checks

```powershell
cd frontend
npm ci
npm run build
npm run dev
```

## Environment variables

Copy `.env.example` to `.env`. The example's database/Redis passwords are **local-only samples**; replace them and both signing secrets before sharing or deploying.

| Variable | Purpose |
|---|---|
| `APP_ENV` | Environment label |
| `SECRET_KEY` | JWT signing secret; generate a strong, independent secret |
| `WEBHOOK_SECRET` | HMAC webhook secret; keep separate from the JWT secret |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Local Compose database credentials |
| `DATABASE_URL` | SQLAlchemy PostgreSQL URL (`postgresql+psycopg://...`) |
| `REDIS_PASSWORD`, `REDIS_URL` | Local Compose Redis credentials / connection URL |
| `FRONTEND_ORIGINS` | Comma-separated exact browser origins permitted by CORS |
| `ACCESS_TOKEN_MINUTES` | JWT access-token lifetime |
| `PAYMENT_PROCESSING_DELAY_SECONDS` | Simulated provider delay |
| `VITE_API_URL` | Browser-visible API base URL, ending in `/api/v1` |

Never commit `.env`; do not put production secrets in Vite variables (all `VITE_*` values are public in the browser bundle).

## Deployment

### Frontend on Vercel

1. Import the repository and set the project root to `payment_gateway_systems/frontend`.
2. Use the Vite preset, build command `npm run build`, and output directory `dist`.
3. Set `VITE_API_URL=https://<your-api-host>/api/v1`.
4. Add the exact Vercel production URL to backend `FRONTEND_ORIGINS`; add preview origins only if needed.

### Backend on Render (or another Docker-capable host)

1. Provision managed PostgreSQL and managed Redis. Keep both private to the application where supported.
2. Create a Docker web service with repository root `payment_gateway_systems`, Dockerfile `backend/Dockerfile`, and Docker build context `backend`.
3. Set `APP_ENV=production`, `DATABASE_URL` (SQLAlchemy/psycopg URL), `REDIS_URL` (TLS `rediss://` when required by the provider), `SECRET_KEY`, `WEBHOOK_SECRET`, `FRONTEND_ORIGINS`, and `ACCESS_TOKEN_MINUTES` in the host's secret environment settings.
4. Configure health checks to `GET /health/ready`. The container applies Alembic migrations on startup; use a one-off migration job in platforms where multiple replicas can start concurrently.
5. Set the frontend's `VITE_API_URL` to the public API origin and deploy. Create the first admin interactively with `python -m app.cli create-admin <email>` through the provider shell/one-off job.
6. Use provider-managed TLS, backups, network controls, log retention, and secret rotation. Do not expose PostgreSQL or Redis publicly.

For multi-instance production, replace the simple Redis fixed-window limiter with a shared atomic sliding-window/token-bucket strategy, run migrations as a release job, and use a durable webhook worker/queue and configured destinations rather than the manual delivery simulator in this project.

## Testing

The current pytest suite covers registration/login and protected access, successful and failed payments, identical/conflicting idempotency requests, parallel duplicate requests, retry state rules, partial/full and excess refunds, webhook HMAC/replay protection, and Redis-unavailable behavior.

Run `python -m pytest` from `backend`. Do not treat the SQLite concurrency test as a substitute for load testing the production PostgreSQL isolation/connection configuration.

## Screenshots

Capture the dashboard, transaction detail/timeline, refund history, webhook panel, and admin console after running the application. No screenshots are included yet.

## Limitations and future improvements

- Payment outcomes, refunds, and webhook delivery are simulation-only; there is no real processor or settlement.
- The simulator never accepts or stores PAN, CVV, bank credentials, or other payment secrets.
- Webhook destinations are not configured and no outbound HTTP request is made. Delivery rows and backoff schedule are simulated and retried explicitly from the UI/API.
- Failed payment retry is a new payment attempt linked to its parent; there is no card-token or provider credential model.
- The current status cache is short-lived and Redis is optional; database reads and writes remain authoritative.
- Further production work: async durable webhook worker, configurable merchant endpoints with SSRF-safe egress controls, PostgreSQL integration/load tests, observability/metrics, key rotation, refresh-token/session revocation, and real provider integration behind a separately audited boundary.
