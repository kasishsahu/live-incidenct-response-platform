# Fieldroom design

## Product and architecture

Fieldroom models an incident response room rather than a CRUD dashboard. The incident board creates and lists open/closed incidents; an active room combines a synchronized map, aerial-unit status, responder presence, chat, shared markers, and an audit timeline. A late join receives the persisted snapshot before its live subscription is established.

The React/TypeScript client communicates with an Express API and Socket.IO server. The same Node process owns the simulator, SQLite database, HTTP routes, and event rooms. This keeps local startup and deployment simple and avoids inventing or replacing any unavailable starter infrastructure. The database stores incidents, participants, chat, annotations, and timeline events; the three drones are deterministic simulator records with periodic telemetry. In production the server serves the Vite build; local development uses the Vite proxy.

## Agentic testing and orchestration

Playwright opens the running UI, drives real incident workflows, observes rendered state and data attributes, compares drone markers with the API, and opens multiple pages for realtime scenarios. Invariants cover unique participation, geographic consistency, freshness, advancing video, stream identity, exactly-once chat display, annotation persistence, event ordering, and synchronization latency. Failure screenshots, traces, and videos are retained; a report generator labels behavior assertion failures separately from likely infrastructure/timeouts.

The test runner does not inspect fault variables or branch on expected faults. It has no remote LLM dependency: the selected checks are deterministic and semantic comparisons, where model judgment would add flakiness without improving correctness. A future exploratory agent could be added behind a separate interface for ambiguous visual/usability review. Implementation and review occurred in the current Copilot session; no parallel agents or external models were used.

## Decisions and simplifications

- Responder identity is a normalized display name for local demos. It is not authentication and is not safe for real emergency use.
- The map is a stylized local grid with approximate simulator coordinates, not a GIS basemap.
- Camera panels explicitly say **SIMULATED CAMERA FEED**. Frames are animated UI output, not transmitted media.
- SQLite and a single Node process favor a runnable local prototype over a distributed system. Socket.IO reconnects; reconnecting clients receive the latest snapshot.
- Private messages, hardware integrations, geocoding, and production-grade authorization are excluded rather than presented as working features.

## Faults and evidence

Nine independent switches are documented in `.env.example`: duplicate participants, shifted map coordinates, frozen-but-LIVE video, stale-but-current telemetry, duplicated chat delivery, unpersisted annotations, reversed history, delayed synchronization, and incorrect drone/feed identity. Each is opt-in and off by default. Playwright checks product invariants without consulting these flags. Run output and generated reports live under `artifacts/`; failed browser scenarios retain screenshots and traces.

## Cost, reliability, and next steps

There are no model tokens or external service calls in the test path. Browser tests use explicit state assertions and bounded latency expectations; infrastructure timeouts are inconclusive, not defects. The starter repository was empty, so no existing backend, simulator, or supplied Docker setup could be inspected or preserved.

With two more weeks: replace the synthetic map and video panel with a licensed GIS layer and simulator-backed WebRTC/RTSP gateway; introduce real identity/role permissions, private messaging, durable reconnect cursors, and load testing; then validate accessibility and security with operational stakeholders before any field use.
