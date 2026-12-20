import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { spawnSync } from 'node:child_process'

const faultCases = [
  { flag: 'FAULT_DUPLICATE_PARTICIPANT', value: 'true', scenario: 'responder identity', expectedFailure: /Expected:.*2[\s\S]*Received:.*1/ },
  { flag: 'FAULT_MAP_POSITION', value: 'true', scenario: 'map markers match', expectedFailure: /Received:\s+0\.003/ },
  { flag: 'FAULT_FROZEN_VIDEO_LIVE', value: 'true', scenario: 'a live video stream advances', expectedFailure: /Expected:.*>.*0[\s\S]*Received:\s+0/ },
  { flag: 'FAULT_STALE_TELEMETRY', value: 'true', scenario: 'telemetry older than', expectedFailure: /TELEMETRY CURRENT/ },
  { flag: 'FAULT_DUPLICATE_CHAT', value: 'true', scenario: 'shared messages reach', expectedFailure: /Expected:.*1[\s\S]*Received:.*2/ },
  { flag: 'FAULT_LOST_ANNOTATIONS', value: 'true', scenario: 'shared annotations survive', expectedFailure: /element\(s\) not found/ },
  { flag: 'FAULT_HISTORY_ORDER', value: 'true', scenario: 'incident history is ordered', expectedFailure: /Expected:.*>=/ },
  { flag: 'FAULT_DELAYED_SYNC_MS', value: '2500', scenario: 'incident updates arrive promptly', expectedFailure: /Expected:.*<.*1800/ },
  { flag: 'FAULT_DRONE_VIDEO_MAPPING', value: 'true', scenario: 'a live video stream advances', expectedFailure: /Expected:.*DR-02[\s\S]*Received:.*DR-03/ },
]
const faultFlags = faultCases.map(({ flag }) => flag)
const cli = resolve('node_modules/@playwright/test/cli.js')
const runStamp = new Date().toISOString().replaceAll(/[:.]/g, '-')
const evidenceRoot = resolve('artifacts/fault-evidence', runStamp)
const results = []

function findScenario(suites, scenario) {
  for (const suite of suites ?? []) {
    for (const spec of suite.specs ?? []) {
      if (!spec.title.toLowerCase().includes(scenario.toLowerCase())) continue
      return spec.tests?.at(-1)?.results?.at(-1)
    }
    const nested = findScenario(suite.suites, scenario)
    if (nested) return nested
  }
  return null
}

for (const item of faultCases) {
  const evidenceDirectory = resolve(evidenceRoot, item.flag.toLowerCase())
  const env = {
    ...process.env,
    RUN_FAULT_CHECKS: 'true',
    DATABASE_PATH: 'data/fault-testing.sqlite',
    PLAYWRIGHT_ARTIFACTS_DIR: evidenceDirectory,
  }
  mkdirSync(evidenceDirectory, { recursive: true })
  for (const flag of faultFlags) env[flag] = flag === item.flag ? item.value : flag === 'FAULT_DELAYED_SYNC_MS' ? '0' : 'false'
  const run = spawnSync(process.execPath, [
    cli, 'test', '--workers=1', `--grep=${item.scenario}`,
  ], { encoding: 'utf8', env, maxBuffer: 8 * 1024 * 1024 })
  if (run.error) {
    console.error(`Could not run Playwright for ${item.flag}: ${run.error.message}`)
    results.push({ ...item, status: 'inconclusive', error: run.error.message })
    continue
  }

  const output = `${run.stdout ?? ''}\n${run.stderr ?? ''}`
  const concise = output.split(/\r?\n/).filter((line) => /passed|failed|Error:|Expected:|Received:|Error Context/i.test(line)).slice(-8)
  let testResult = null
  try {
    const report = JSON.parse(readFileSync(resolve(evidenceDirectory, 'playwright-results.json'), 'utf8'))
    testResult = findScenario(report.suites, item.scenario)
  } catch (error) {
    results.push({ ...item, status: 'inconclusive', error: `No parseable Playwright report: ${error.message}` })
    continue
  }

  const error = (testResult?.error?.message ?? '').replace(/\u001b\[[0-9;]*m/g, '')
  const isAssertionFailure = /Error: expect\(/i.test(error)
  const isInfrastructure = !isAssertionFailure
    || /test timeout|tearing down|ECONNREFUSED|ERR_CONNECTION|net::|Incident setup failed/i.test(error)
  const detected = testResult?.status === 'failed' && !isInfrastructure && item.expectedFailure.test(error)
  const status = detected ? 'detected' : isInfrastructure || !testResult ? 'inconclusive' : 'not detected'
  results.push({ ...item, status, error, output: concise.join('\n') })
}

const detected = results.filter((item) => item.status === 'detected').length
const lines = [
  '# Fault-detection verification',
  '',
  `- **Run at:** ${new Date().toISOString()}`,
  `- **Outcome:** ${detected}/${faultCases.length} fault scenarios detected independently`,
  '- Each run enables only the listed fault; tests evaluate behavior and do not read fault settings.',
  '',
  '| Injected behavior | Browser invariant | Result | Evidence |',
  '|---|---|---:|---|',
]
for (const item of results) {
  const evidence = `fault-evidence/${runStamp}/${item.flag.toLowerCase()}`
  const link = item.status === 'detected' ? `[failure trace and screenshot](${evidence})` : '—'
  lines.push(`| ${item.flag} | ${item.scenario} | ${item.status.toUpperCase()} | ${link} |`)
}
for (const item of results.filter((entry) => entry.error)) {
  lines.push('', `## ${item.flag}`, '', '```text', item.error.split(/\r?\n/).slice(0, 8).join('\n'), '```')
}
lines.push('', `Evidence directory: \`fault-evidence/${runStamp}/\`.`, '')
mkdirSync(resolve('artifacts'), { recursive: true })
writeFileSync(resolve('artifacts/fault-detection-report.md'), lines.join('\n'), 'utf8')
console.log(`${detected}/${faultCases.length} injected faults detected. Report: artifacts/fault-detection-report.md`)
if (detected !== faultCases.length) process.exitCode = 1
