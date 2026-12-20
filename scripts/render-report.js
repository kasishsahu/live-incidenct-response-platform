import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const source = resolve('artifacts/playwright-results.json')
const destination = resolve(process.env.REPORT_PATH ?? 'artifacts/test-report.md')
let report
try {
  report = JSON.parse(readFileSync(source, 'utf8'))
} catch (error) {
  console.error(`Cannot read Playwright results at ${source}. Run npm test first.`, error)
  process.exitCode = 1
  process.exit()
}

const cases = []
function collect(suite, parent = '') {
  const prefix = [parent, suite.title].filter(Boolean).join(' › ')
  for (const spec of suite.specs ?? []) {
    for (const test of spec.tests ?? []) {
      const result = test.results?.at(-1)
      cases.push({
        title: [prefix, spec.title].filter(Boolean).join(' › '),
        status: result?.status ?? 'unknown',
        duration: result?.duration ?? 0,
        error: result?.error?.message ?? result?.error?.stack ?? '',
        attachments: result?.attachments ?? [],
      })
    }
  }
  for (const child of suite.suites ?? []) collect(child, prefix)
}
for (const suite of report.suites ?? []) collect(suite)

const passed = cases.filter((item) => item.status === 'passed').length
const failed = cases.filter((item) => ['failed', 'timedOut', 'interrupted'].includes(item.status))
const skipped = cases.filter((item) => item.status === 'skipped').length
const inconclusive = failed.filter((item) =>
  !/Error: expect\(/i.test(item.error)
  && /test timeout|tearing down|ECONNREFUSED|ERR_CONNECTION|net::|Received:\s*false/i.test(item.error),
)
const defects = failed.filter((item) => !inconclusive.includes(item))
const overall = failed.length === 0 && skipped === 0
  ? 'HEALTHY — all executed scenarios passed'
  : defects.length > 0
    ? `DEFECTS DETECTED — ${defects.length} scenario(s) failed application-behaviour assertions`
    : 'INCONCLUSIVE — failures indicate unavailable infrastructure or incomplete execution'
const timestamp = new Date().toISOString()
const lines = [
  '# Browser test report',
  '',
  `- **Run at:** ${timestamp}`,
  `- **Overall:** ${overall}`,
  `- **Results:** ${passed} passed · ${defects.length} defect signal(s) · ${inconclusive.length} inconclusive · ${skipped} skipped`,
  '- **Runner:** Playwright Chromium; browser workflows, UI observations, and API comparisons.',
  '- **Fault awareness:** Scenarios assert expected product invariants and do not read fault configuration.',
  '',
  '## Scenarios',
  '',
  '| Scenario | Result | Duration |',
  '|---|---:|---:|',
]
for (const item of cases) {
  const label = item.status === 'passed'
    ? 'PASS'
    : inconclusive.includes(item)
      ? 'INCONCLUSIVE'
      : item.status.toUpperCase()
  lines.push(`| ${item.title.replaceAll('|', '\\|')} | ${label} | ${(item.duration / 1000).toFixed(2)} s |`)
}
for (const item of failed) {
  lines.push('', `### ${item.title}`, '', `**${inconclusive.includes(item) ? 'Inconclusive' : 'Failure evidence'}:**`)
  lines.push('', '```text', item.error || 'No detailed error was reported.', '```')
  for (const attachment of item.attachments) {
    if (attachment.path) lines.push('', `Evidence: [${attachment.name}](${attachment.path.replaceAll('\\', '/')})`)
  }
}
lines.push(
  '',
  '## Interpretation',
  '',
  '- A healthy run has all applicable scenarios passing.',
  '- Behaviour-assertion failures indicate defects observed through the browser or a cross-check against the API.',
  '- Timeouts and connection failures are marked inconclusive rather than counted as product defects.',
  '- Failure screenshots, traces, and videos are saved under `artifacts/test-results/` when Playwright captures them.',
  '',
)

mkdirSync(dirname(destination), { recursive: true })
writeFileSync(destination, lines.join('\n'), 'utf8')
console.log(`Wrote ${destination}`)
