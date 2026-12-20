# Browser test report

- **Run at:** 2026-12-20T06:31:07.415Z
- **Overall:** HEALTHY — all executed scenarios passed
- **Results:** 12 passed · 0 defect signal(s) · 0 inconclusive · 0 skipped
- **Runner:** Playwright Chromium; browser workflows, UI observations, and API comparisons.
- **Fault awareness:** Scenarios assert expected product invariants and do not read fault configuration.

## Scenarios

| Scenario | Result | Duration |
|---|---:|---:|
| semantic.spec.ts › a commander can open an incident and enter its synchronized room | PASS | 3.04 s |
| semantic.spec.ts › responder identity remains unique after an idempotent rejoin | PASS | 2.30 s |
| semantic.spec.ts › leaving clears active presence and the responder can rejoin | PASS | 2.90 s |
| semantic.spec.ts › map markers match the simulator position for every drone | PASS | 2.02 s |
| semantic.spec.ts › telemetry older than the freshness window is not represented as current | PASS | 1.49 s |
| semantic.spec.ts › a live video stream advances and remains mapped to its selected drone | PASS | 2.72 s |
| semantic.spec.ts › shared messages reach a second user exactly once | PASS | 3.95 s |
| semantic.spec.ts › shared annotations survive a late join | PASS | 4.59 s |
| semantic.spec.ts › incident history is ordered newest first | PASS | 2.13 s |
| semantic.spec.ts › ending an incident closes it and rejects further operational updates | PASS | 1.87 s |
| semantic.spec.ts › incident updates arrive promptly to another connected user | PASS | 3.39 s |
| semantic.spec.ts › the operations room remains usable at a mobile viewport | PASS | 1.98 s |

## Interpretation

- A healthy run has all applicable scenarios passing.
- Behaviour-assertion failures indicate defects observed through the browser or a cross-check against the API.
- Timeouts and connection failures are marked inconclusive rather than counted as product defects.
- Failure screenshots, traces, and videos are saved under `artifacts/test-results/` when Playwright captures them.
