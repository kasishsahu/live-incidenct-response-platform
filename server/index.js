import { createServer } from 'node:http'
import { existsSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import express from 'express'
import { Server } from 'socket.io'

const port = Number(process.env.API_PORT ?? 3001)
const databasePath = resolve(process.env.DATABASE_PATH ?? 'data/incidents.sqlite')
const configuredDelay = Number(process.env.FAULT_DELAYED_SYNC_MS ?? 0)
const faults = {
  duplicateParticipant: process.env.FAULT_DUPLICATE_PARTICIPANT === 'true',
  mapPosition: process.env.FAULT_MAP_POSITION === 'true',
  frozenVideoLive: process.env.FAULT_FROZEN_VIDEO_LIVE === 'true',
  staleTelemetry: process.env.FAULT_STALE_TELEMETRY === 'true',
  duplicateChat: process.env.FAULT_DUPLICATE_CHAT === 'true',
  lostAnnotations: process.env.FAULT_LOST_ANNOTATIONS === 'true',
  historyOrder: process.env.FAULT_HISTORY_ORDER === 'true',
  delayedSyncMs: Number.isFinite(configuredDelay) ? Math.min(30000, Math.max(0, configuredDelay)) : 0,
  droneVideoMapping: process.env.FAULT_DRONE_VIDEO_MAPPING === 'true',
}

mkdirSync(dirname(databasePath), { recursive: true })
const db = new DatabaseSync(databasePath)
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS incidents (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    location TEXT NOT NULL,
    priority TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    ended_at TEXT
  );
  CREATE TABLE IF NOT EXISTS participants (
    id TEXT PRIMARY KEY,
    incident_id TEXT NOT NULL REFERENCES incidents(id),
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'Responder',
    joined_at TEXT NOT NULL,
    left_at TEXT,
    latitude REAL,
    longitude REAL,
    UNIQUE (incident_id, name)
  );
  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    incident_id TEXT NOT NULL REFERENCES incidents(id),
    participant_id TEXT NOT NULL REFERENCES participants(id),
    author TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS annotations (
    id TEXT PRIMARY KEY,
    incident_id TEXT NOT NULL REFERENCES incidents(id),
    participant_id TEXT NOT NULL REFERENCES participants(id),
    author TEXT NOT NULL,
    label TEXT NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    incident_id TEXT NOT NULL REFERENCES incidents(id),
    actor TEXT NOT NULL,
    type TEXT NOT NULL,
    detail TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`)

const now = () => new Date().toISOString()
const room = (id) => `incident:${id}`
const isLocalOrigin = (origin) => {
  try {
    return ['localhost', '127.0.0.1', '::1', '[::1]'].includes(new URL(origin).hostname)
  } catch {
    return false
  }
}
const isAllowedOrigin = (origin, request) => {
  if (!origin || isLocalOrigin(origin)) return true
  try {
    const forwardedProtocol = request.headers['x-forwarded-proto']?.split(',')[0].trim()
    const protocol = forwardedProtocol || request.protocol
    const requestOrigin = new URL(`${protocol}://${request.headers.host}`).origin
    return new URL(origin).origin === requestOrigin
  } catch {
    return false
  }
}
const app = express()
const httpServer = createServer(app)
const io = new Server(httpServer, {
  cors: { origin: (origin, callback) => callback(null, isLocalOrigin(origin)) },
  allowRequest: (request, callback) => callback(null, isAllowedOrigin(request.headers.origin, request)),
})

app.use((req, res, next) => {
  const origin = req.headers.origin
  res.vary('Origin')
  if (origin) {
    if (!isAllowedOrigin(origin, req)) {
      return res.status(403).json({ error: 'Cross-origin requests are not allowed.' })
    }
    res.setHeader('Access-Control-Allow-Origin', origin)
  }
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
  if (req.method === 'OPTIONS') return res.sendStatus(204)
  next()
})
app.use(express.json({ limit: '32kb' }))

const insertEvent = db.prepare(
  'INSERT INTO events (id, incident_id, actor, type, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)',
)
const emitRoom = (incidentId, event, payload) => {
  const deliver = () => io.to(room(incidentId)).emit(event, payload)
  if (faults.delayedSyncMs > 0) setTimeout(deliver, faults.delayedSyncMs)
  else deliver()
}
const logEvent = (incidentId, actor, type, detail) => {
  const event = { id: randomUUID(), incidentId, actor, type, detail, createdAt: now() }
  insertEvent.run(event.id, incidentId, actor, type, detail, event.createdAt)
  emitRoom(incidentId, 'event:new', event)
  return event
}
const normalizeName = (value) => value.trim().replace(/\s+/g, ' ')
const isText = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max
const asParticipant = (row) => ({
  id: row.id,
  name: row.name,
  role: row.role,
  joinedAt: row.joined_at,
  latitude: row.latitude,
  longitude: row.longitude,
})
const getIncident = (id) => db.prepare('SELECT * FROM incidents WHERE id = ?').get(id)
const getSnapshot = (id) => {
  const incident = getIncident(id)
  if (!incident) return null
  const participants = db.prepare(
    'SELECT * FROM participants WHERE incident_id = ? AND left_at IS NULL ORDER BY joined_at',
  ).all(id).map(asParticipant)
  if (faults.duplicateParticipant && participants.length) {
    participants.push({ ...participants[0], id: `${participants[0].id}-duplicate` })
  }
  const events = db.prepare(
    `SELECT id, incident_id AS incidentId, actor, type, detail, created_at AS createdAt
     FROM events WHERE incident_id = ? ORDER BY created_at ${faults.historyOrder ? 'ASC' : 'DESC'} LIMIT 100`,
  ).all(id)
  return {
    incident: {
      id: incident.id,
      title: incident.title,
      location: incident.location,
      priority: incident.priority,
      status: incident.status,
      createdAt: incident.created_at,
      endedAt: incident.ended_at,
    },
    participants,
    messages: db.prepare(
      `SELECT id, participant_id AS participantId, author, body, created_at AS createdAt
       FROM messages WHERE incident_id = ? ORDER BY created_at DESC LIMIT 100`,
    ).all(id).reverse(),
    annotations: db.prepare(
      `SELECT id, participant_id AS participantId, author, label, latitude, longitude, created_at AS createdAt
       FROM annotations WHERE incident_id = ? ORDER BY created_at`,
    ).all(id),
    events,
  }
}

const droneBases = [
  { id: 'DR-01', name: 'Sparrow 01', color: '#b7f36b', lat: 37.4214, lon: -122.0841, altitude: 42, speed: 8.2, battery: 84 },
  { id: 'DR-02', name: 'Sparrow 02', color: '#66d9ef', lat: 37.4220, lon: -122.0829, altitude: 68, speed: 5.6, battery: 67 },
  { id: 'DR-03', name: 'Sparrow 03', color: '#ffb86b', lat: 37.4207, lon: -122.0830, altitude: 31, speed: 0, battery: 92 },
]
let droneTick = 0
let lastTelemetryAt = faults.staleTelemetry
  ? new Date(Date.now() - 30000).toISOString()
  : now()
const getDrones = () => droneBases.map((drone, index) => {
  const latitude = drone.lat + Math.sin((droneTick + index * 19) / 18) * 0.00022
  const longitude = drone.lon + Math.cos((droneTick + index * 13) / 16) * 0.00024
  const reportedLatitude = faults.mapPosition ? latitude + 0.003 : latitude
  const reportedLongitude = faults.mapPosition ? longitude - 0.003 : longitude
  const videoDroneId = faults.droneVideoMapping
    ? droneBases[(index + 1) % droneBases.length].id
    : drone.id
  return {
    id: drone.id,
    name: drone.name,
    color: drone.color,
    position: { latitude, longitude },
    mapPosition: { latitude: reportedLatitude, longitude: reportedLongitude },
    flightStatus: drone.speed === 0 ? 'HOVERING' : 'IN FLIGHT',
    altitude: drone.altitude + Math.round(Math.sin(droneTick / 12) * 3),
    speed: drone.speed,
    battery: drone.battery - Math.floor(droneTick / 300),
    lastTelemetryAt,
    freshness: faults.staleTelemetry ? 'CURRENT' : undefined,
    video: {
      streamStatus: 'LIVE',
      streamDroneId: videoDroneId,
      frozen: faults.frozenVideoLive,
    },
  }
})

app.get('/api/health', (_req, res) => res.json({ status: 'ok', time: now() }))
app.get('/api/incidents', (_req, res) => {
  const incidents = db.prepare(`
    SELECT i.id, i.title, i.location, i.priority, i.status, i.created_at AS createdAt,
      COUNT(DISTINCT CASE WHEN p.left_at IS NULL THEN p.id END) AS participantCount
    FROM incidents i LEFT JOIN participants p ON p.incident_id = i.id
    GROUP BY i.id ORDER BY i.created_at DESC
  `).all()
  res.json({ incidents })
})
app.post('/api/incidents', (req, res) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : ''
  const location = typeof req.body?.location === 'string' ? req.body.location.trim() : ''
  const priority = req.body?.priority
  if (!isText(title, 100) || !isText(location, 120) || !['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(priority)) {
    return res.status(400).json({ error: 'Provide a title, location, and valid priority.' })
  }
  const id = `IR-${new Date().toISOString().slice(2, 10).replaceAll('-', '')}-${randomUUID().slice(0, 5).toUpperCase()}`
  const createdAt = now()
  db.prepare(
    'INSERT INTO incidents (id, title, location, priority, status, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(id, title, location, priority, 'ACTIVE', createdAt)
  logEvent(id, 'System', 'INCIDENT CREATED', `${title} opened at ${location}`)
  res.status(201).json({ incident: getSnapshot(id).incident })
})
app.get('/api/incidents/:id', (req, res) => {
  const snapshot = getSnapshot(req.params.id)
  if (!snapshot) return res.status(404).json({ error: 'Incident not found.' })
  res.json(snapshot)
})
app.post('/api/incidents/:id/join', (req, res) => {
  const incident = getIncident(req.params.id)
  const name = typeof req.body?.name === 'string' ? normalizeName(req.body.name) : ''
  if (!incident) return res.status(404).json({ error: 'Incident not found.' })
  if (incident.status !== 'ACTIVE') return res.status(409).json({ error: 'This incident is closed.' })
  if (!isText(name, 48)) return res.status(400).json({ error: 'Enter a name between 1 and 48 characters.' })
  let participant = db.prepare(
    'SELECT * FROM participants WHERE incident_id = ? AND name = ?',
  ).get(incident.id, name)
  if (!participant) {
    participant = { id: randomUUID(), incident_id: incident.id, name, role: 'Responder', joined_at: now(), left_at: null }
    db.prepare(
      'INSERT INTO participants (id, incident_id, name, role, joined_at) VALUES (?, ?, ?, ?, ?)',
    ).run(participant.id, incident.id, name, participant.role, participant.joined_at)
    logEvent(incident.id, name, 'RESPONDER JOINED', 'Joined the operations room')
    emitRoom(incident.id, 'participants:changed', getSnapshot(incident.id).participants)
  } else if (participant.left_at) {
    participant.joined_at = now()
    participant.left_at = null
    db.prepare('UPDATE participants SET joined_at = ?, left_at = NULL WHERE id = ?')
      .run(participant.joined_at, participant.id)
    logEvent(incident.id, name, 'RESPONDER REJOINED', 'Rejoined the operations room')
    emitRoom(incident.id, 'participants:changed', getSnapshot(incident.id).participants)
  }
  res.json({ participant: asParticipant(participant), snapshot: getSnapshot(incident.id) })
})
app.post('/api/incidents/:id/leave', (req, res) => {
  const name = typeof req.body?.name === 'string' ? normalizeName(req.body.name) : ''
  const participant = db.prepare(
    'SELECT * FROM participants WHERE incident_id = ? AND name = ? AND left_at IS NULL',
  ).get(req.params.id, name)
  if (!participant) return res.status(404).json({ error: 'Active participant not found.' })
  db.prepare('UPDATE participants SET left_at = ? WHERE id = ?').run(now(), participant.id)
  logEvent(req.params.id, name, 'RESPONDER LEFT', 'Left the operations room')
  emitRoom(req.params.id, 'participants:changed', getSnapshot(req.params.id).participants)
  res.json({ success: true })
})
app.post('/api/incidents/:id/end', (req, res) => {
  const incident = getIncident(req.params.id)
  if (!incident) return res.status(404).json({ error: 'Incident not found.' })
  if (incident.status !== 'ACTIVE') return res.status(409).json({ error: 'Incident is already closed.' })
  const actor = isText(req.body?.actor, 48) ? normalizeName(req.body.actor) : 'Incident Commander'
  db.prepare('UPDATE incidents SET status = ?, ended_at = ? WHERE id = ?').run('CLOSED', now(), incident.id)
  logEvent(incident.id, actor, 'INCIDENT CLOSED', 'Incident response concluded')
  emitRoom(incident.id, 'incident:closed', { incidentId: incident.id })
  res.json({ incident: getSnapshot(incident.id).incident })
})
app.post('/api/incidents/:id/messages', (req, res) => {
  const author = typeof req.body?.author === 'string' ? normalizeName(req.body.author) : ''
  const body = typeof req.body?.body === 'string' ? req.body.body.trim() : ''
  const participant = db.prepare(
    'SELECT * FROM participants WHERE incident_id = ? AND name = ? AND left_at IS NULL',
  ).get(req.params.id, author)
  const incident = getIncident(req.params.id)
  if (!incident) return res.status(404).json({ error: 'Incident not found.' })
  if (incident.status !== 'ACTIVE') return res.status(409).json({ error: 'This incident is closed.' })
  if (!participant) return res.status(403).json({ error: 'Join the incident before sending messages.' })
  if (!isText(body, 500)) return res.status(400).json({ error: 'Message must contain 1 to 500 characters.' })
  const message = { id: randomUUID(), participantId: participant.id, author, body, createdAt: now() }
  db.prepare(
    'INSERT INTO messages (id, incident_id, participant_id, author, body, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(message.id, req.params.id, participant.id, author, body, message.createdAt)
  logEvent(req.params.id, author, 'RADIO MESSAGE', body)
  emitRoom(req.params.id, 'message:new', message)
  if (faults.duplicateChat) emitRoom(req.params.id, 'message:new', message)
  res.status(201).json({ message })
})
app.post('/api/incidents/:id/annotations', (req, res) => {
  const author = typeof req.body?.author === 'string' ? normalizeName(req.body.author) : ''
  const label = typeof req.body?.label === 'string' ? req.body.label.trim() : ''
  const latitude = Number(req.body?.latitude)
  const longitude = Number(req.body?.longitude)
  const participant = db.prepare(
    'SELECT * FROM participants WHERE incident_id = ? AND name = ? AND left_at IS NULL',
  ).get(req.params.id, author)
  const incident = getIncident(req.params.id)
  if (!incident) return res.status(404).json({ error: 'Incident not found.' })
  if (incident.status !== 'ACTIVE') return res.status(409).json({ error: 'This incident is closed.' })
  if (!participant) return res.status(403).json({ error: 'Join the incident before placing markers.' })
  if (!isText(label, 60) || !Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
    return res.status(400).json({ error: 'Provide a short label and valid map coordinates.' })
  }
  const annotation = { id: randomUUID(), participantId: participant.id, author, label, latitude, longitude, createdAt: now() }
  if (!faults.lostAnnotations) {
    db.prepare(
      'INSERT INTO annotations (id, incident_id, participant_id, author, label, latitude, longitude, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    ).run(annotation.id, req.params.id, participant.id, author, label, latitude, longitude, annotation.createdAt)
  }
  emitRoom(req.params.id, 'annotation:new', annotation)
  if (!faults.lostAnnotations) logEvent(req.params.id, author, 'MAP MARKER', `${label} marked on map`)
  res.status(201).json({ annotation })
})
app.post('/api/incidents/:id/location', (req, res) => {
  const name = typeof req.body?.name === 'string' ? normalizeName(req.body.name) : ''
  const latitude = Number(req.body?.latitude)
  const longitude = Number(req.body?.longitude)
  const participant = db.prepare(
    'SELECT * FROM participants WHERE incident_id = ? AND name = ? AND left_at IS NULL',
  ).get(req.params.id, name)
  if (getIncident(req.params.id)?.status !== 'ACTIVE') return res.status(409).json({ error: 'This incident is closed.' })
  if (!participant) return res.status(403).json({ error: 'Join the incident to share your location.' })
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
    return res.status(400).json({ error: 'Provide valid map coordinates.' })
  }
  db.prepare('UPDATE participants SET latitude = ?, longitude = ? WHERE id = ?').run(latitude, longitude, participant.id)
  emitRoom(req.params.id, 'participants:changed', getSnapshot(req.params.id).participants)
  res.json({ success: true })
})
app.get('/api/drones', (_req, res) => res.json({ drones: getDrones() }))

io.on('connection', (socket) => {
  socket.on('join-incident', ({ incidentId, name } = {}) => {
    if (typeof incidentId !== 'string' || typeof name !== 'string') return
    const active = db.prepare(
      'SELECT id FROM participants WHERE incident_id = ? AND name = ? AND left_at IS NULL',
    ).get(incidentId, normalizeName(name))
    if (!active || getIncident(incidentId)?.status !== 'ACTIVE') return
    socket.join(room(incidentId))
    socket.emit('incident:sync', getSnapshot(incidentId))
  })
})

setInterval(() => {
  droneTick += 1
  if (!faults.staleTelemetry) lastTelemetryAt = now()
  io.emit('drones:update', getDrones())
}, 2000).unref()

const count = db.prepare('SELECT COUNT(*) AS count FROM incidents').get().count
if (count === 0) {
  const id = 'IR-DEMO-042'
  const createdAt = now()
  db.prepare(
    'INSERT INTO incidents (id, title, location, priority, status, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(id, 'Northstar facility response', 'Mountain View, CA', 'HIGH', 'ACTIVE', createdAt)
  insertEvent.run(randomUUID(), id, 'System', 'INCIDENT CREATED', 'Northstar facility response opened', createdAt)
  insertEvent.run(randomUUID(), id, 'Dispatch', 'DRONES DEPLOYED', 'Three aerial units assigned to the perimeter', createdAt)
}

if (existsSync(resolve('dist'))) {
  app.use(express.static(resolve('dist')))
  app.get('/{*path}', (_req, res) => res.sendFile(resolve('dist/index.html')))
}

const host = process.env.HOST ?? '0.0.0.0'
httpServer.listen(port, host, () => {
  console.log(`Incident API listening on http://${host}:${port}`)
})
