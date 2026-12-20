import { expect, test, type Page } from '@playwright/test'

const origin = process.env.TEST_BASE_URL ?? `http://127.0.0.1:${process.env.TEST_WEB_PORT ?? '5174'}`

async function createIncident(page: Page) {
  const title = `QA response ${Date.now()}-${Math.random().toString(16).slice(2, 6)}`
  const response = await page.request.post(`${origin}/api/incidents`, {
    data: { title, location: 'Northstar test range', priority: 'HIGH' },
  })
  if (!response.ok()) throw new Error(`Incident setup failed (${response.status()}): ${await response.text()}`)
  return (await response.json()).incident as { id: string; title: string }
}

async function joinRoom(page: Page, incident: { id: string; title: string }, name: string) {
  await page.goto('/')
  await page.getByRole('button', { name: `Join ${incident.title}` }).click()
  await page.getByLabel('Responder name').fill(name)
  await page.getByRole('button', { name: 'Join incident' }).click()
  await expect(page.getByRole('heading', { name: incident.title, level: 1 })).toBeVisible()
  await expect(page.getByTestId('incident-map')).toBeVisible()
}

test('a commander can open an incident and enter its synchronized room', async ({ page }) => {
  const title = `UI rehearsal ${Date.now()}`
  await page.goto('/')
  await page.getByRole('button', { name: 'Open an incident' }).click()
  await page.getByLabel('Incident name').fill(title)
  await page.getByLabel('Location').fill('Pier 9, north yard')
  await page.getByLabel('Priority').selectOption('CRITICAL')
  await page.getByRole('button', { name: 'Create incident' }).click()
  await expect(page.getByRole('heading', { name: 'Join operations room' })).toBeVisible()
  await page.getByLabel('Responder name').fill('Incident Commander')
  await page.getByRole('button', { name: 'Join incident' }).click()
  await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible()
  await expect(page.getByText('CRITICAL PRIORITY')).toBeVisible()
})

test('responder identity remains unique after an idempotent rejoin', async ({ page }) => {
  const incident = await createIncident(page)
  await joinRoom(page, incident, 'Field Medic')
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const response = await page.request.post(`${origin}/api/incidents/${incident.id}/join`, {
      data: { name: 'Field Medic' },
    })
    expect(response.ok()).toBeTruthy()
  }
  const response = await page.request.get(`${origin}/api/incidents/${incident.id}`)
  const snapshot = await response.json()
  const names = snapshot.participants.map((participant: { name: string }) => participant.name)
  expect(new Set(names).size).toBe(names.length)
})

test('leaving clears active presence and the responder can rejoin', async ({ page }) => {
  const incident = await createIncident(page)
  await joinRoom(page, incident, 'Returning Responder')
  await page.getByRole('button', { name: 'Leave incident' }).click()
  await expect(page.getByRole('heading', { name: 'Incidents in the field' })).toBeVisible()
  const afterLeave = await page.request.get(`${origin}/api/incidents/${incident.id}`)
  expect((await afterLeave.json()).participants).toHaveLength(0)
  await page.getByRole('button', { name: `Join ${incident.title}` }).click()
  await page.getByRole('button', { name: 'Join incident' }).click()
  await expect(page.getByRole('heading', { name: incident.title, level: 1 })).toBeVisible()
  const afterRejoin = await page.request.get(`${origin}/api/incidents/${incident.id}`)
  expect((await afterRejoin.json()).participants.map((participant: { name: string }) => participant.name))
    .toEqual(['Returning Responder'])
})

test('map markers match the simulator position for every drone', async ({ page }) => {
  const incident = await createIncident(page)
  await joinRoom(page, incident, 'Map Observer')
  const response = await page.request.get(`${origin}/api/drones`)
  const { drones } = await response.json()
  await expect(page.getByTestId('drone-marker')).toHaveCount(drones.length)
  for (const actual of drones) {
    const byId = page.locator(`[data-testid="drone-marker"][data-drone-id="${actual.id}"]`)
    const displayedLatitude = Number(await byId.getAttribute('data-latitude'))
    const displayedLongitude = Number(await byId.getAttribute('data-longitude'))
    const renderedLatitude = Number(await byId.getAttribute('data-position-latitude'))
    const renderedLongitude = Number(await byId.getAttribute('data-position-longitude'))
    expect(Math.abs(displayedLatitude - renderedLatitude)).toBeLessThan(0.0001)
    expect(Math.abs(displayedLongitude - renderedLongitude)).toBeLessThan(0.0001)
    expect(Math.abs(renderedLatitude - actual.position.latitude)).toBeLessThan(0.0004)
    expect(Math.abs(renderedLongitude - actual.position.longitude)).toBeLessThan(0.0004)
  }
})

test('telemetry older than the freshness window is not represented as current', async ({ page }) => {
  const incident = await createIncident(page)
  await joinRoom(page, incident, 'Telemetry Observer')
  const response = await page.request.get(`${origin}/api/drones`)
  const { drones } = await response.json()
  const selected = drones[0]
  const age = Date.now() - Date.parse(selected.lastTelemetryAt)
  const status = page.getByTestId('telemetry-status')
  if (age > 10_000) {
    await expect(status).toContainText('STALE')
  } else {
    await expect(status).toContainText('CURRENT')
  }
})

test('a live video stream advances and remains mapped to its selected drone', async ({ page }) => {
  const incident = await createIncident(page)
  await joinRoom(page, incident, 'Camera Observer')
  const selectedCard = page.getByTestId('drone-card').filter({ hasText: 'DR-02' })
  await selectedCard.click()
  const frame = page.getByTestId('video-frame')
  await expect(frame).toHaveAttribute('data-selected-drone', 'DR-02')
  await expect(frame).toHaveAttribute('data-video-drone', 'DR-02')
  await expect(frame.getByText('LIVE')).toBeVisible()
  const frameAtStart = Number(await frame.getAttribute('data-frame-counter'))
  await expect.poll(async () => Number(await frame.getAttribute('data-frame-counter')), { timeout: 3500 })
    .toBeGreaterThan(frameAtStart)
})

test('shared messages reach a second user exactly once', async ({ page, context }) => {
  const incident = await createIncident(page)
  await joinRoom(page, incident, 'Dispatch Lead')
  const secondPage = await context.newPage()
  await joinRoom(secondPage, incident, 'Field Partner')
  await expect(page.getByText('CONNECTED', { exact: true })).toBeVisible()
  await expect(secondPage.getByText('CONNECTED', { exact: true })).toBeVisible()
  const text = `Perimeter check ${Date.now()}`
  await page.getByRole('textbox', { name: 'Message to incident channel' }).fill(text)
  await page.getByRole('button', { name: 'Send message' }).click()
  const deliveredMessage = secondPage.getByTestId('message-list').getByText(text, { exact: true })
  await expect(deliveredMessage.first()).toBeVisible()
  await page.waitForTimeout(450)
  await expect(deliveredMessage).toHaveCount(1)
})

test('shared annotations survive a late join', async ({ page, context }) => {
  const incident = await createIncident(page)
  await joinRoom(page, incident, 'Map Coordinator')
  await page.getByRole('button', { name: 'Mark location' }).click()
  await page.getByTestId('incident-map').click({ position: { x: 180, y: 170 } })
  await page.getByLabel('Marker label').fill('North access blocked')
  await page.getByRole('button', { name: 'Save marker' }).click()
  await expect(page.getByTestId('incident-map').getByText('North access blocked')).toBeVisible()

  const lateJoiner = await context.newPage()
  await joinRoom(lateJoiner, incident, 'Relief Team')
  await expect(lateJoiner.getByTestId('incident-map').getByText('North access blocked')).toBeVisible()
})

test('incident history is ordered newest first', async ({ page }) => {
  const incident = await createIncident(page)
  await joinRoom(page, incident, 'History Observer')
  const eventTimes = await page.getByTestId('event-list').locator('[data-event-time]').evaluateAll(
    (nodes) => nodes.map((node) => Date.parse(node.getAttribute('data-event-time') ?? '')),
  )
  expect(eventTimes.length).toBeGreaterThan(1)
  for (let index = 1; index < eventTimes.length; index += 1) {
    expect(eventTimes[index - 1]).toBeGreaterThanOrEqual(eventTimes[index])
  }
})

test('ending an incident closes it and rejects further operational updates', async ({ page }) => {
  const incident = await createIncident(page)
  await joinRoom(page, incident, 'Incident Commander')
  await page.getByRole('button', { name: 'End incident' }).click()
  await expect(page.getByText('CLOSED', { exact: true })).toBeVisible()
  const details = await page.request.get(`${origin}/api/incidents/${incident.id}`)
  expect((await details.json()).incident.status).toBe('CLOSED')
  const messageResponse = await page.request.post(`${origin}/api/incidents/${incident.id}/messages`, {
    data: { author: 'Incident Commander', body: 'This update should be rejected.' },
  })
  expect(messageResponse.status()).toBe(409)
})

test('incident updates arrive promptly to another connected user', async ({ page, context }) => {
  const incident = await createIncident(page)
  await joinRoom(page, incident, 'Response Lead')
  const secondPage = await context.newPage()
  await joinRoom(secondPage, incident, 'Response Observer')
  await expect(secondPage.getByText('CONNECTED', { exact: true })).toBeVisible()
  const text = `Synchronization check ${Date.now()}`
  const started = Date.now()
  await page.getByRole('textbox', { name: 'Message to incident channel' }).fill(text)
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(secondPage.getByTestId('message-list').getByText(text)).toBeVisible({ timeout: 5000 })
  expect(Date.now() - started).toBeLessThan(1800)
})

test('the operations room remains usable at a mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const incident = await createIncident(page)
  await joinRoom(page, incident, 'Mobile Responder')
  await expect(page.getByTestId('incident-map')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Message to incident channel' })).toBeVisible()
  const width = await page.evaluate(() => document.documentElement.scrollWidth)
  expect(width).toBeLessThanOrEqual(390)
})
