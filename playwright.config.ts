import { defineConfig, devices } from '@playwright/test'

const webPort = Number(process.env.TEST_WEB_PORT ?? 5174)
const baseURL = process.env.TEST_BASE_URL ?? `http://127.0.0.1:${webPort}`
const artifactsDir = process.env.PLAYWRIGHT_ARTIFACTS_DIR ?? 'artifacts'

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  retries: 0,
  workers: 2,
  timeout: 60_000,
  reporter: [['list'], ['json', { outputFile: `${artifactsDir}/playwright-results.json` }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'npm run dev',
    url: baseURL,
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      DATABASE_PATH: process.env.DATABASE_PATH ?? 'data/playwright.sqlite',
      API_PORT: process.env.API_PORT ?? '3002',
      HOST: process.env.HOST ?? '127.0.0.1',
      VITE_PORT: String(webPort),
      FAULT_DUPLICATE_PARTICIPANT: process.env.FAULT_DUPLICATE_PARTICIPANT ?? 'false',
      FAULT_MAP_POSITION: process.env.FAULT_MAP_POSITION ?? 'false',
      FAULT_FROZEN_VIDEO_LIVE: process.env.FAULT_FROZEN_VIDEO_LIVE ?? 'false',
      FAULT_STALE_TELEMETRY: process.env.FAULT_STALE_TELEMETRY ?? 'false',
      FAULT_DUPLICATE_CHAT: process.env.FAULT_DUPLICATE_CHAT ?? 'false',
      FAULT_LOST_ANNOTATIONS: process.env.FAULT_LOST_ANNOTATIONS ?? 'false',
      FAULT_HISTORY_ORDER: process.env.FAULT_HISTORY_ORDER ?? 'false',
      FAULT_DELAYED_SYNC_MS: process.env.FAULT_DELAYED_SYNC_MS ?? '0',
      FAULT_DRONE_VIDEO_MAPPING: process.env.FAULT_DRONE_VIDEO_MAPPING ?? 'false',
    },
  },
  outputDir: `${artifactsDir}/test-results`,
})
