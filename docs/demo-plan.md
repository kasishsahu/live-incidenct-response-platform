# Demonstration video plan — 4:30

| Time | Segment | What to show |
|---|---|---|
| 0:00–0:35 | Architecture | Explain React, Express, Socket.IO, SQLite, the simulator, and the Playwright invariant runner. Call out simulated map/video and name-only local identity. |
| 0:35–1:20 | Open an incident | Create a critical incident, join as Incident Commander, and show its identifier, status, participants, map, and activity history. |
| 1:20–2:10 | Shared operations room | Open a second browser, join as a responder, send a radio-channel update, add a map marker, and show the second client receiving both. |
| 2:10–2:45 | Aerial assets | Select multiple drones and show the changing simulated map positions, altitude, speed, battery, telemetry timestamp, and the clearly marked simulated camera panel. |
| 2:45–3:10 | Test system | Run `npm test`; explain that the scenarios navigate the real app and compare user-visible state with API and second-browser observations. |
| 3:10–4:00 | Injected defect | Restart with `FAULT_MAP_POSITION=true`, rerun the browser suite, and show the semantic map-position assertion fail with its screenshot/trace. Optionally repeat with `FAULT_FROZEN_VIDEO_LIVE=true`. |
| 4:00–4:30 | Evidence and reset | Generate `artifacts/test-report.md`, explain the detected defect and evidence, then stop and restart with fault variables unset to restore healthy behavior. |

Use local test data only. Do not present simulated telemetry/video as a real drone connection or imply this prototype is suitable for operational emergency response.
