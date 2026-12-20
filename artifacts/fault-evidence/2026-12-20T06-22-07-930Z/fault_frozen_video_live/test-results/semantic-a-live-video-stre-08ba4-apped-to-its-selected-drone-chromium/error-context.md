# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: semantic.spec.ts >> a live video stream advances and remains mapped to its selected drone
- Location: tests\semantic.spec.ts:102:1

# Error details

```
Error: expect(received).toBeGreaterThan(expected)

Expected: > 0
Received:   0

Call Log:
- Timeout 3500ms exceeded while waiting on the predicate
```

# Page snapshot

```yaml
- main [ref=e3]:
  - generic [ref=e4]:
    - generic [ref=e5]:
      - generic [ref=e9]: FIELDROOM
      - generic [ref=e11]: OPERATIONS ROOM
    - generic [ref=e12]:
      - generic [ref=e13]: CONNECTED
      - generic [ref=e16]: CA
      - generic [ref=e17]: Camera Observer
  - generic [ref=e18]:
    - generic [ref=e19]:
      - button "Incident board" [ref=e20] [cursor=pointer]
      - generic [ref=e23]: IR-261220-B2F4A
    - generic [ref=e24]:
      - button "Mark location" [ref=e25] [cursor=pointer]
      - button "Share my location" [ref=e29] [cursor=pointer]
      - button "End incident" [ref=e33] [cursor=pointer]
      - button "Leave incident" [ref=e34] [cursor=pointer]
  - generic [ref=e38]:
    - generic [ref=e43]:
      - generic [ref=e44]:
        - generic [ref=e45]: ACTIVE
        - generic [ref=e47]: HIGH PRIORITY
      - heading "QA response 1797747745198-d1cc" [level=1] [ref=e48]
      - paragraph [ref=e49]:
        - text: Northstar test range
        - generic [ref=e53]: ·
        - generic [ref=e54]: IR-261220-B2F4A
    - generic [ref=e55]:
      - generic [ref=e56]:
        - generic [ref=e57]: OPENED
        - strong [ref=e58]: 11:52 AM
      - generic [ref=e59]:
        - generic [ref=e60]: RESPONSE TIME
        - strong [ref=e61]: 4s ago
      - generic [ref=e62]:
        - generic [ref=e63]: ASSETS
        - strong [ref=e64]: 3 DRONES
  - generic [ref=e65]:
    - generic [ref=e66]:
      - generic [ref=e67]:
        - generic [ref=e68]:
          - generic [ref=e69]:
            - heading "Airspace overview" [level=2] [ref=e70]
            - generic [ref=e71]: LIVE
          - paragraph [ref=e73]: Mountain View response zone · 1.4 km radius
        - generic [ref=e74]:
          - generic [ref=e75]: 37.4215° N 122.0838° W
          - button "Center map" [ref=e76] [cursor=pointer]
      - generic "Live incident map" [ref=e79]:
        - generic: NORTHSTAR FACILITY
        - generic: SHORELINE BLVD
        - generic: RESPONSE ZONE / 1.4 KM
        - button "DR-01 drone at 37.42143649714919, -122.08386420640487" [ref=e93] [cursor=pointer]:
          - generic [ref=e97]:
            - text: DR-01
            - generic [ref=e98]: IN FLIGHT
        - button "DR-02 drone at 37.422206769352705, -122.08277032744658" [ref=e101] [cursor=pointer]:
          - generic [ref=e105]:
            - text: DR-02
            - generic [ref=e106]: IN FLIGHT
        - button "DR-03 drone at 37.42086727172225, -122.08305744570956" [ref=e108] [cursor=pointer]:
          - generic [ref=e112]:
            - text: DR-03
            - generic [ref=e113]: HOVERING
        - generic: 250 m
        - generic: SIMULATED FIELD MAP
      - generic [ref=e115]:
        - generic [ref=e116]: AERIAL UNIT
        - generic [ref=e118]: RESPONDER
        - generic [ref=e120]: SHARED MARKER
        - button "ADD FIELD MARKER" [ref=e122] [cursor=pointer]
    - complementary [ref=e124]:
      - generic [ref=e125]:
        - generic [ref=e126]:
          - generic [ref=e127]:
            - heading "Air assets" [level=2] [ref=e128]
            - generic [ref=e129]: 3 ACTIVE
          - paragraph [ref=e130]: Telemetry and camera feeds
        - button "More air asset options" [ref=e131] [cursor=pointer]
      - generic [ref=e134]:
        - button "DR-01 Sparrow 01 IN FLIGHT" [ref=e135] [cursor=pointer]:
          - generic [ref=e139]:
            - strong [ref=e140]: DR-01
            - generic [ref=e141]: Sparrow 01
          - generic [ref=e142]: IN FLIGHT
        - button "DR-02 Sparrow 02 IN FLIGHT" [active] [ref=e144] [cursor=pointer]:
          - generic [ref=e148]:
            - strong [ref=e149]: DR-02
            - generic [ref=e150]: Sparrow 02
          - generic [ref=e151]: IN FLIGHT
        - button "DR-03 Sparrow 03 HOVERING" [ref=e153] [cursor=pointer]:
          - generic [ref=e157]:
            - strong [ref=e158]: DR-03
            - generic [ref=e159]: Sparrow 03
          - generic [ref=e160]: HOVERING
      - generic [ref=e162]:
        - generic [ref=e163]:
          - generic [ref=e164]: SELECTED UNIT
          - strong [ref=e165]: DR-02
          - generic [ref=e166]: TRACKING
        - generic [ref=e168]:
          - generic [ref=e169]:
            - generic [ref=e170]: ALTITUDE
            - strong [ref=e174]: 69 m
          - generic [ref=e175]:
            - generic [ref=e176]: AIR SPEED
            - strong [ref=e179]: 5.6 m/s
          - generic [ref=e180]:
            - generic [ref=e181]: BATTERY
            - strong [ref=e184]: 67%
          - generic [ref=e187]:
            - generic [ref=e188]: POSITION
            - strong [ref=e191]: 37.42221 N
            - strong [ref=e192]: 122.08277 W
        - generic [ref=e193]:
          - generic [ref=e194]: TELEMETRY CURRENT
          - generic [ref=e196]: 0s ago
        - generic [ref=e197]:
          - generic [ref=e198]:
            - generic [ref=e207]:
              - generic [ref=e208]: LIVE
              - generic [ref=e210]: DR-02 / CAM-01
            - generic [ref=e211]:
              - generic [ref=e212]: THERMAL · 1080P
              - generic [ref=e213]: F00000
            - generic [ref=e214]: SIMULATED CAMERA FEED
          - generic [ref=e218]:
            - generic [ref=e219]: LINK STABLE
            - generic [ref=e221]: UPDATED 11:52 AM
    - generic [ref=e222]:
      - generic [ref=e223]:
        - generic [ref=e224]:
          - generic [ref=e225]:
            - heading "On the ground" [level=2] [ref=e226]
            - generic [ref=e227]: "01"
          - paragraph [ref=e228]: Responders in this incident
        - button "Share location" [ref=e229] [cursor=pointer]
      - generic [ref=e234]:
        - generic [ref=e235]: C
        - generic [ref=e236]:
          - strong [ref=e237]:
            - text: Camera Observer
            - generic [ref=e238]: YOU
          - generic [ref=e239]: Responder
        - generic [ref=e240]: ON SCENE
    - generic [ref=e242]:
      - generic [ref=e243]:
        - generic [ref=e244]:
          - generic [ref=e245]:
            - heading "Incident channel" [level=2] [ref=e246]
            - generic [ref=e247]: SHARED
          - paragraph [ref=e254]: Team coordination and updates
        - button "Message options" [ref=e255] [cursor=pointer]
      - generic [ref=e258]: No messages yet. Send the first field update.
      - generic [ref=e260]:
        - textbox "Message to incident channel" [ref=e261]:
          - /placeholder: Send an update to the team...
        - button "Send message" [disabled] [ref=e262]
    - generic [ref=e266]:
      - generic [ref=e267]:
        - generic [ref=e268]:
          - generic [ref=e269]:
            - heading "Activity log" [level=2] [ref=e270]
            - generic [ref=e271]: AUDIT
          - paragraph [ref=e275]: Incident history · latest first
        - button "View all activity" [ref=e276] [cursor=pointer]
      - generic [ref=e279]:
        - generic [ref=e285]:
          - generic [ref=e286]:
            - strong [ref=e287]: RESPONDER JOINED
            - time [ref=e288]: 11:52 AM
          - paragraph [ref=e289]: Joined the operations room
          - text: Camera Observer
        - generic [ref=e295]:
          - generic [ref=e296]:
            - strong [ref=e297]: INCIDENT CREATED
            - time [ref=e298]: 11:52 AM
          - paragraph [ref=e299]: QA response 1797747745198-d1cc opened at Northstar test range
          - text: System
  - generic [ref=e300]:
    - generic [ref=e301]: REAL-TIME LINK ACTIVE
    - generic [ref=e303]: DATA REFRESHED 11:52:29 AM
    - generic [ref=e304]: FIELDROOM RESPONSE SYSTEM · LOCAL SIMULATION
```

# Test source

```ts
  13  | 
  14  | async function joinRoom(page: Page, incident: { id: string; title: string }, name: string) {
  15  |   await page.goto('/')
  16  |   await page.getByRole('button', { name: `Join ${incident.title}` }).click()
  17  |   await page.getByLabel('Responder name').fill(name)
  18  |   await page.getByRole('button', { name: 'Join incident' }).click()
  19  |   await expect(page.getByRole('heading', { name: incident.title, level: 1 })).toBeVisible()
  20  |   await expect(page.getByTestId('incident-map')).toBeVisible()
  21  | }
  22  | 
  23  | test('a commander can open an incident and enter its synchronized room', async ({ page }) => {
  24  |   const title = `UI rehearsal ${Date.now()}`
  25  |   await page.goto('/')
  26  |   await page.getByRole('button', { name: 'Open an incident' }).click()
  27  |   await page.getByLabel('Incident name').fill(title)
  28  |   await page.getByLabel('Location').fill('Pier 9, north yard')
  29  |   await page.getByLabel('Priority').selectOption('CRITICAL')
  30  |   await page.getByRole('button', { name: 'Create incident' }).click()
  31  |   await expect(page.getByRole('heading', { name: 'Join operations room' })).toBeVisible()
  32  |   await page.getByLabel('Responder name').fill('Incident Commander')
  33  |   await page.getByRole('button', { name: 'Join incident' }).click()
  34  |   await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible()
  35  |   await expect(page.getByText('CRITICAL PRIORITY')).toBeVisible()
  36  | })
  37  | 
  38  | test('responder identity remains unique after an idempotent rejoin', async ({ page }) => {
  39  |   const incident = await createIncident(page)
  40  |   await joinRoom(page, incident, 'Field Medic')
  41  |   for (let attempt = 0; attempt < 2; attempt += 1) {
  42  |     const response = await page.request.post(`${origin}/api/incidents/${incident.id}/join`, {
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
> 113 |     .toBeGreaterThan(frameAtStart)
      |      ^ Error: expect(received).toBeGreaterThan(expected)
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
  143 |   await expect(lateJoiner.getByTestId('incident-map').getByText('North access blocked')).toBeVisible()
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