# Fieldroom — Live Incident Response

Fieldroom is a local-first incident operations room for coordinating responders and simulated aerial assets. The React dashboard, SQLite-backed Node API, and Socket.IO event channel share incident state across browser sessions.

> **Prototype boundary:** Drone telemetry, positions, and camera imagery are simulated. The camera panel is an animated visual placeholder, not a real video stream. Name-based responder identification is not authentication; do not use this prototype for real emergency response or sensitive data.

## Architecture

- **Web:** React 19 + TypeScript + Vite. Responsive control-room interface with an SVG/grid simulated map, selected-drone telemetry, simulated camera view, responder list, chat, shared annotations, and event history.
- **API and realtime:** Express 5 + Socket.IO. REST validates incident and collaboration inputs; Socket.IO synchronizes updates in incident rooms and broadcasts the drone simulator's telemetry.
- **Persistence:** SQLite via Node 24's built-in `node:sqlite`; incidents, participants, messages, annotations, and audit events survive restarts. The default DB is `data/incidents.sqlite`.
- **Browser testing:** Playwright Chromium runs observable workflows and invariant checks against the visible UI and API. It does not read the fault configuration. The checks are deterministic assertions; no remote LLM is required, avoiding model cost, nondeterminism, and credential/network dependencies.
- **AI workflow:** Implementation and review were performed in the current Copilot session. No additional subagents or external models were used. Tests are reviewed as code and run against the actual app; failure screenshots, traces, and videos are retained by Playwright.

## Prerequisites

- Node.js 24+ and npm 11+
- For Docker: Docker Engine/Desktop with Compose
- For browser testing: Playwright Chromium (`npx playwright install chromium`)

## Run locally

```powershell
npm install
npm run dev
```

Open <http://127.0.0.1:5173>. Vite serves the UI and proxies `/api` and `/socket.io` to the API on port `3001`. The API creates a demo incident the first time its database is empty.

Run a production build and serve it from the API:

```powershell
npm run build
npm start
```

Open <http://127.0.0.1:3001>.

Run with Docker:

```powershell
docker compose up --build
```

Open <http://localhost:3001>. SQLite data persists in the `fieldroom-data` volume. Use `docker compose down` to stop the service; the volume is retained.

## Configuration

Copy `.env.example` to `.env` for reference. Node does not automatically load `.env`; export variables in the shell before starting the API. In PowerShell:

```powershell
$env:DATABASE_PATH = "data/incidents.sqlite"
$env:API_PORT = "3001"
npm run dev
```

| Variable | Default | Description |
|---|---:|---|
| `API_PORT` | `3001` | API and production web-server port |
| `HOST` | `127.0.0.1` | Bind address; Docker sets `0.0.0.0` |
| `DATABASE_PATH` | `data/incidents.sqlite` | SQLite database file |
| `FAULT_DUPLICATE_PARTICIPANT` | `false` | Duplicate a participant in the incident snapshot |
| `FAULT_MAP_POSITION` | `false` | Shift displayed drone coordinates away from telemetry |
| `FAULT_FROZEN_VIDEO_LIVE` | `false` | Stop simulated video frames while retaining LIVE status |
| `FAULT_STALE_TELEMETRY` | `false` | Freeze telemetry and incorrectly report it as current |
| `FAULT_DUPLICATE_CHAT` | `false` | Broadcast a chat event twice |
| `FAULT_LOST_ANNOTATIONS` | `false` | Accept a marker without persisting it |
| `FAULT_HISTORY_ORDER` | `false` | Return history oldest first instead of newest first |
| `FAULT_DELAYED_SYNC_MS` | `0` | Delay incident-room broadcasts, capped at 30,000 ms |
| `FAULT_DRONE_VIDEO_MAPPING` | `false` | Associate a selected drone with another drone's feed |

Faults are read at server startup. To enable one, stop the app, set only its variable to `true` (or a non-zero delay), then restart. For example:

```powershell
$env:FAULT_MAP_POSITION = "true"
npm run dev
```

To disable it, stop the app, set it to `false` or remove the variable, and restart. Return to healthy defaults by removing all `FAULT_*` variables. With Compose, put the desired values in `.env`, then run `docker compose up --build`.

## Testing and report

```powershell
npx playwright install chromium
npm test
npm run test:report
```

The report is generated at `artifacts/test-report.md`; raw Playwright output is `artifacts/playwright-results.json`, and failure traces/screenshots/videos are under `artifacts/test-results/`. Tests exercise incident creation/joining, idempotent participation, API-to-map position consistency, telemetry freshness, stream progression and identity, two-user chat, late-join annotation persistence, history ordering, and sync latency.

To test a fault, set one `FAULT_*` variable before starting the app, then run `npm test`. The suite is intentionally not fault-specific: it evaluates user-visible invariants and uses API data where needed. A behavior assertion failure is evidence of a detected defect; connection and timeout failures are classified as inconclusive by the report generator.

Run the independent fault matrix (stop any existing dev server first):

```powershell
npm run test:faults
```

This command launches a fresh app for each switch, enables only that fault, runs its generic invariant test, and writes `artifacts/fault-detection-report.md` with screenshots/traces under `artifacts/fault-evidence/`. It exits non-zero if any configured fault is not detected or a run is inconclusive.

## Core API

- `GET /api/health`, `GET /api/incidents`, `POST /api/incidents`
- `GET /api/incidents/:id`, `POST /api/incidents/:id/join`, `/leave`, `/end`
- `POST /api/incidents/:id/messages`, `/annotations`, `/location`
- `GET /api/drones`

Sockets join `incident:<id>` after a valid active participant joins. Events include `incident:sync`, `participants:changed`, `message:new`, `annotation:new`, `event:new`, `incident:closed`, and `drones:update`.

## Known limitations

- Name-based identity has no authentication, authorization, roles, or private-message support.
- This is a local demonstration; map rendering is a synthetic site grid, not a geocoded basemap.
- Drone movement and thermal imagery are simulated. No real drone hardware, RTSP/WebRTC feed, or external simulator is connected.
- SQLite is suitable for the single-host prototype, not high availability or multi-node deployment.
- Geolocation sharing requires browser permission and a secure context (localhost qualifies).
- Socket.IO reconnects automatically; active incident state is fetched again on reconnect. Delivery under arbitrary network partitions is not guaranteed.
