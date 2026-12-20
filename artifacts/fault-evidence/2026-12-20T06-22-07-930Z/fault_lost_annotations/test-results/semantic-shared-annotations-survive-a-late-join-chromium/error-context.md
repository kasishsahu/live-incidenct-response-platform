# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: semantic.spec.ts >> shared annotations survive a late join
- Location: tests\semantic.spec.ts:132:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByTestId('incident-map').getByText('North access blocked')
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByTestId('incident-map').getByText('North access blocked') with timeout 5000ms
  - waiting for getByTestId('incident-map').getByText('North access blocked')

```

```yaml
- main:
  - text: FIELDROOM OPERATIONS ROOM CONNECTED RE Relief Team
  - button "Incident board"
  - text: IR-261220-AD0ED
  - button "Mark location"
  - button "Share my location"
  - button "End incident"
  - button "Leave incident"
  - text: ACTIVE HIGH PRIORITY
  - heading "QA response 1797747778258-03ac" [level=1]
  - paragraph: Northstar test range · IR-261220-AD0ED
  - text: OPENED
  - strong: 11:52 AM
  - text: RESPONSE TIME
  - strong: 6s ago
  - text: ASSETS
  - strong: 3 DRONES
  - heading "Airspace overview" [level=2]
  - text: LIVE
  - paragraph: Mountain View response zone · 1.4 km radius
  - text: 37.4215° N 122.0838° W
  - button "Center map"
  - text: NORTHSTAR FACILITY SHORELINE BLVD RESPONSE ZONE / 1.4 KM
  - button "DR-01 drone at 37.42144848750356, -122.0838674610188": DR-01 IN FLIGHT
  - button "DR-02 drone at 37.422210622797095, -122.08278319447975": DR-02 IN FLIGHT
  - button "DR-03 drone at 37.420859078893976, -122.08307188804149": DR-03 HOVERING
  - text: 250 m SIMULATED FIELD MAP AERIAL UNIT RESPONDER SHARED MARKER
  - button "ADD FIELD MARKER"
  - complementary:
    - heading "Air assets" [level=2]
    - text: 3 ACTIVE
    - paragraph: Telemetry and camera feeds
    - button "More air asset options"
    - button "DR-01 Sparrow 01 IN FLIGHT":
      - strong: DR-01
      - text: Sparrow 01 IN FLIGHT
    - button "DR-02 Sparrow 02 IN FLIGHT":
      - strong: DR-02
      - text: Sparrow 02 IN FLIGHT
    - button "DR-03 Sparrow 03 HOVERING":
      - strong: DR-03
      - text: Sparrow 03 HOVERING
    - text: SELECTED UNIT
    - strong: DR-01
    - text: TRACKING ALTITUDE
    - strong: 43 m
    - text: AIR SPEED
    - strong: 8.2 m/s
    - text: BATTERY
    - strong: 84%
    - text: POSITION
    - strong: 37.42145 N
    - strong: 122.08387 W
    - text: TELEMETRY CURRENT 0s ago LIVE DR-01 / CAM-01 THERMAL · 1080P F00004 SIMULATED CAMERA FEED LINK STABLE UPDATED 11:53 AM
  - heading "On the ground" [level=2]
  - text: "02"
  - paragraph: Responders in this incident
  - button "Share location"
  - text: M
  - strong: Map Coordinator
  - text: Responder ON SCENE R
  - strong: Relief Team YOU
  - text: Responder ON SCENE
  - heading "Incident channel" [level=2]
  - text: SHARED
  - paragraph: Team coordination and updates
  - button "Message options"
  - text: No messages yet. Send the first field update.
  - textbox "Message to incident channel":
    - /placeholder: Send an update to the team...
  - button "Send message" [disabled]
  - heading "Activity log" [level=2]
  - text: AUDIT
  - paragraph: Incident history · latest first
  - button "View all activity"
  - strong: RESPONDER JOINED
  - time: 11:53 AM
  - paragraph: Joined the operations room
  - text: Relief Team
  - strong: RESPONDER JOINED
  - time: 11:52 AM
  - paragraph: Joined the operations room
  - text: Map Coordinator
  - strong: INCIDENT CREATED
  - time: 11:52 AM
  - paragraph: QA response 1797747778258-03ac opened at Northstar test range
  - text: System REAL-TIME LINK ACTIVE DATA REFRESHED 11:53:04 AM FIELDROOM RESPONSE SYSTEM · LOCAL SIMULATION
```

# Test source

```ts
  43  |       data: { name: 'Field Medic' },
  44  |     })
  45  |     expect(response.ok()).toBeTruthy()
  46  |   }
  47  |   const response = await page.request.get(`${origin}/api/incidents/${incident.id}`)
  48  |   const snapshot = await response.json()
  49  |   const names = snapshot.participants.map((participant: { name: string }) => participant.name)
  50  |   expect(new Set(names).size).toBe(names.length)
  51  | })
  52  | 
  53  | test('leaving clears active presence and the responder can rejoin', async ({ page }) => {
  54  |   const incident = await createIncident(page)
  55  |   await joinRoom(page, incident, 'Returning Responder')
  56  |   await page.getByRole('button', { name: 'Leave incident' }).click()
  57  |   await expect(page.getByRole('heading', { name: 'Incidents in the field' })).toBeVisible()
  58  |   const afterLeave = await page.request.get(`${origin}/api/incidents/${incident.id}`)
  59  |   expect((await afterLeave.json()).participants).toHaveLength(0)
  60  |   await page.getByRole('button', { name: `Join ${incident.title}` }).click()
  61  |   await page.getByRole('button', { name: 'Join incident' }).click()
  62  |   await expect(page.getByRole('heading', { name: incident.title, level: 1 })).toBeVisible()
  63  |   const afterRejoin = await page.request.get(`${origin}/api/incidents/${incident.id}`)
  64  |   expect((await afterRejoin.json()).participants.map((participant: { name: string }) => participant.name))
  65  |     .toEqual(['Returning Responder'])
  66  | })
  67  | 
  68  | test('map markers match the simulator position for every drone', async ({ page }) => {
  69  |   const incident = await createIncident(page)
  70  |   await joinRoom(page, incident, 'Map Observer')
  71  |   const response = await page.request.get(`${origin}/api/drones`)
  72  |   const { drones } = await response.json()
  73  |   await expect(page.getByTestId('drone-marker')).toHaveCount(drones.length)
  74  |   for (const actual of drones) {
  75  |     const byId = page.locator(`[data-testid="drone-marker"][data-drone-id="${actual.id}"]`)
  76  |     const displayedLatitude = Number(await byId.getAttribute('data-latitude'))
  77  |     const displayedLongitude = Number(await byId.getAttribute('data-longitude'))
  78  |     const renderedLatitude = Number(await byId.getAttribute('data-position-latitude'))
  79  |     const renderedLongitude = Number(await byId.getAttribute('data-position-longitude'))
  80  |     expect(Math.abs(displayedLatitude - renderedLatitude)).toBeLessThan(0.0001)
  81  |     expect(Math.abs(displayedLongitude - renderedLongitude)).toBeLessThan(0.0001)
  82  |     expect(Math.abs(renderedLatitude - actual.position.latitude)).toBeLessThan(0.0004)
  83  |     expect(Math.abs(renderedLongitude - actual.position.longitude)).toBeLessThan(0.0004)
  84  |   }
  85  | })
  86  | 
  87  | test('telemetry older than the freshness window is not represented as current', async ({ page }) => {
  88  |   const incident = await createIncident(page)
  89  |   await joinRoom(page, incident, 'Telemetry Observer')
  90  |   const response = await page.request.get(`${origin}/api/drones`)
  91  |   const { drones } = await response.json()
  92  |   const selected = drones[0]
  93  |   const age = Date.now() - Date.parse(selected.lastTelemetryAt)
  94  |   const status = page.getByTestId('telemetry-status')
  95  |   if (age > 10_000) {
  96  |     await expect(status).toContainText('STALE')
  97  |   } else {
  98  |     await expect(status).toContainText('CURRENT')
  99  |   }
  100 | })
  101 | 
  102 | test('a live video stream advances and remains mapped to its selected drone', async ({ page }) => {
  103 |   const incident = await createIncident(page)
  104 |   await joinRoom(page, incident, 'Camera Observer')
  105 |   const selectedCard = page.getByTestId('drone-card').filter({ hasText: 'DR-02' })
  106 |   await selectedCard.click()
  107 |   const frame = page.getByTestId('video-frame')
  108 |   await expect(frame).toHaveAttribute('data-selected-drone', 'DR-02')
  109 |   await expect(frame).toHaveAttribute('data-video-drone', 'DR-02')
  110 |   await expect(frame.getByText('LIVE')).toBeVisible()
  111 |   const frameAtStart = Number(await frame.getAttribute('data-frame-counter'))
  112 |   await expect.poll(async () => Number(await frame.getAttribute('data-frame-counter')), { timeout: 3500 })
  113 |     .toBeGreaterThan(frameAtStart)
  114 | })
  115 | 
  116 | test('shared messages reach a second user exactly once', async ({ page, context }) => {
  117 |   const incident = await createIncident(page)
  118 |   await joinRoom(page, incident, 'Dispatch Lead')
  119 |   const secondPage = await context.newPage()
  120 |   await joinRoom(secondPage, incident, 'Field Partner')
  121 |   await expect(page.getByText('CONNECTED', { exact: true })).toBeVisible()
  122 |   await expect(secondPage.getByText('CONNECTED', { exact: true })).toBeVisible()
  123 |   const text = `Perimeter check ${Date.now()}`
  124 |   await page.getByRole('textbox', { name: 'Message to incident channel' }).fill(text)
  125 |   await page.getByRole('button', { name: 'Send message' }).click()
  126 |   const deliveredMessage = secondPage.getByTestId('message-list').getByText(text, { exact: true })
  127 |   await expect(deliveredMessage.first()).toBeVisible()
  128 |   await page.waitForTimeout(450)
  129 |   await expect(deliveredMessage).toHaveCount(1)
  130 | })
  131 | 
  132 | test('shared annotations survive a late join', async ({ page, context }) => {
  133 |   const incident = await createIncident(page)
  134 |   await joinRoom(page, incident, 'Map Coordinator')
  135 |   await page.getByRole('button', { name: 'Mark location' }).click()
  136 |   await page.getByTestId('incident-map').click({ position: { x: 180, y: 170 } })
  137 |   await page.getByLabel('Marker label').fill('North access blocked')
  138 |   await page.getByRole('button', { name: 'Save marker' }).click()
  139 |   await expect(page.getByTestId('incident-map').getByText('North access blocked')).toBeVisible()
  140 | 
  141 |   const lateJoiner = await context.newPage()
  142 |   await joinRoom(lateJoiner, incident, 'Relief Team')
> 143 |   await expect(lateJoiner.getByTestId('incident-map').getByText('North access blocked')).toBeVisible()
      |                                                                                          ^ Error: expect(locator).toBeVisible() failed
  144 | })
  145 | 
  146 | test('incident history is ordered newest first', async ({ page }) => {
  147 |   const incident = await createIncident(page)
  148 |   await joinRoom(page, incident, 'History Observer')
  149 |   const eventTimes = await page.getByTestId('event-list').locator('[data-event-time]').evaluateAll(
  150 |     (nodes) => nodes.map((node) => Date.parse(node.getAttribute('data-event-time') ?? '')),
  151 |   )
  152 |   expect(eventTimes.length).toBeGreaterThan(1)
  153 |   for (let index = 1; index < eventTimes.length; index += 1) {
  154 |     expect(eventTimes[index - 1]).toBeGreaterThanOrEqual(eventTimes[index])
  155 |   }
  156 | })
  157 | 
  158 | test('ending an incident closes it and rejects further operational updates', async ({ page }) => {
  159 |   const incident = await createIncident(page)
  160 |   await joinRoom(page, incident, 'Incident Commander')
  161 |   await page.getByRole('button', { name: 'End incident' }).click()
  162 |   await expect(page.getByText('CLOSED', { exact: true })).toBeVisible()
  163 |   const details = await page.request.get(`${origin}/api/incidents/${incident.id}`)
  164 |   expect((await details.json()).incident.status).toBe('CLOSED')
  165 |   const messageResponse = await page.request.post(`${origin}/api/incidents/${incident.id}/messages`, {
  166 |     data: { author: 'Incident Commander', body: 'This update should be rejected.' },
  167 |   })
  168 |   expect(messageResponse.status()).toBe(409)
  169 | })
  170 | 
  171 | test('incident updates arrive promptly to another connected user', async ({ page, context }) => {
  172 |   const incident = await createIncident(page)
  173 |   await joinRoom(page, incident, 'Response Lead')
  174 |   const secondPage = await context.newPage()
  175 |   await joinRoom(secondPage, incident, 'Response Observer')
  176 |   await expect(secondPage.getByText('CONNECTED', { exact: true })).toBeVisible()
  177 |   const text = `Synchronization check ${Date.now()}`
  178 |   const started = Date.now()
  179 |   await page.getByRole('textbox', { name: 'Message to incident channel' }).fill(text)
  180 |   await page.getByRole('button', { name: 'Send message' }).click()
  181 |   await expect(secondPage.getByTestId('message-list').getByText(text)).toBeVisible({ timeout: 5000 })
  182 |   expect(Date.now() - started).toBeLessThan(1800)
  183 | })
  184 | 
  185 | test('the operations room remains usable at a mobile viewport', async ({ page }) => {
  186 |   await page.setViewportSize({ width: 390, height: 844 })
  187 |   const incident = await createIncident(page)
  188 |   await joinRoom(page, incident, 'Mobile Responder')
  189 |   await expect(page.getByTestId('incident-map')).toBeVisible()
  190 |   await expect(page.getByRole('textbox', { name: 'Message to incident channel' })).toBeVisible()
  191 |   const width = await page.evaluate(() => document.documentElement.scrollWidth)
  192 |   expect(width).toBeLessThanOrEqual(390)
  193 | })
  194 | 
```