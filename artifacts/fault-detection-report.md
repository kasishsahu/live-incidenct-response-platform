# Fault-detection verification

- **Run at:** 2026-12-20T06:23:32.966Z
- **Outcome:** 9/9 fault scenarios detected independently
- Each run enables only the listed fault; tests evaluate behavior and do not read fault settings.

| Injected behavior | Browser invariant | Result | Evidence |
|---|---|---:|---|
| FAULT_DUPLICATE_PARTICIPANT | responder identity | DETECTED | [failure trace and screenshot](fault-evidence/2026-12-20T06-22-07-930Z/fault_duplicate_participant) |
| FAULT_MAP_POSITION | map markers match | DETECTED | [failure trace and screenshot](fault-evidence/2026-12-20T06-22-07-930Z/fault_map_position) |
| FAULT_FROZEN_VIDEO_LIVE | a live video stream advances | DETECTED | [failure trace and screenshot](fault-evidence/2026-12-20T06-22-07-930Z/fault_frozen_video_live) |
| FAULT_STALE_TELEMETRY | telemetry older than | DETECTED | [failure trace and screenshot](fault-evidence/2026-12-20T06-22-07-930Z/fault_stale_telemetry) |
| FAULT_DUPLICATE_CHAT | shared messages reach | DETECTED | [failure trace and screenshot](fault-evidence/2026-12-20T06-22-07-930Z/fault_duplicate_chat) |
| FAULT_LOST_ANNOTATIONS | shared annotations survive | DETECTED | [failure trace and screenshot](fault-evidence/2026-12-20T06-22-07-930Z/fault_lost_annotations) |
| FAULT_HISTORY_ORDER | incident history is ordered | DETECTED | [failure trace and screenshot](fault-evidence/2026-12-20T06-22-07-930Z/fault_history_order) |
| FAULT_DELAYED_SYNC_MS | incident updates arrive promptly | DETECTED | [failure trace and screenshot](fault-evidence/2026-12-20T06-22-07-930Z/fault_delayed_sync_ms) |
| FAULT_DRONE_VIDEO_MAPPING | a live video stream advances | DETECTED | [failure trace and screenshot](fault-evidence/2026-12-20T06-22-07-930Z/fault_drone_video_mapping) |

## FAULT_DUPLICATE_PARTICIPANT

```text
Error: expect(received).toBe(expected) // Object.is equality

Expected: 2
Received: 1
```

## FAULT_MAP_POSITION

```text
Error: expect(received).toBeLessThan(expected)

Expected: < 0.0001
Received:   0.0030000000000001137
```

## FAULT_FROZEN_VIDEO_LIVE

```text
Error: expect(received).toBeGreaterThan(expected)

Expected: > 0
Received:   0

Call Log:
- Timeout 3500ms exceeded while waiting on the predicate
```

## FAULT_STALE_TELEMETRY

```text
Error: expect(locator).toContainText(expected) failed

Locator: getByTestId('telemetry-status')
Expected substring: "STALE"
Received string:    " TELEMETRY CURRENT"
Timeout: 5000ms

Call log:
```

## FAULT_DUPLICATE_CHAT

```text
Error: expect(locator).toHaveCount(expected) failed

Locator:  getByTestId('message-list').getByText('Perimeter check 1797747765828', { exact: true })
Expected: 1
Received: 2
Timeout:  5000ms

Call log:
```

## FAULT_LOST_ANNOTATIONS

```text
Error: expect(locator).toBeVisible() failed

Locator: getByTestId('incident-map').getByText('North access blocked')
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
```

## FAULT_HISTORY_ORDER

```text
Error: expect(received).toBeGreaterThanOrEqual(expected)

Expected: >= 1797747790731
Received:    1797747790054
```

## FAULT_DELAYED_SYNC_MS

```text
Error: expect(received).toBeLessThan(expected)

Expected: < 1800
Received:   3204
```

## FAULT_DRONE_VIDEO_MAPPING

```text
Error: expect(locator).toHaveAttribute(expected) failed

Locator:  getByTestId('video-frame')
Expected: "DR-02"
Received: "DR-03"
Timeout:  5000ms

Call log:
```

Evidence directory: `fault-evidence/2026-12-20T06-22-07-930Z/`.
