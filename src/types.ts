export type Incident = {
  id: string
  title: string
  location: string
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  status: 'ACTIVE' | 'CLOSED'
  createdAt: string
  endedAt?: string | null
}

export type Participant = {
  id: string
  name: string
  role: string
  joinedAt: string
  latitude?: number | null
  longitude?: number | null
}

export type Message = {
  id: string
  participantId: string
  author: string
  body: string
  createdAt: string
}

export type Annotation = {
  id: string
  participantId: string
  author: string
  label: string
  latitude: number
  longitude: number
  createdAt: string
}

export type IncidentEvent = {
  id: string
  incidentId?: string
  actor: string
  type: string
  detail: string
  createdAt: string
}

export type Drone = {
  id: string
  name: string
  color: string
  position: { latitude: number; longitude: number }
  mapPosition: { latitude: number; longitude: number }
  flightStatus: string
  altitude: number
  speed: number
  battery: number
  lastTelemetryAt: string
  freshness?: 'CURRENT' | 'STALE'
  video: {
    streamStatus: 'LIVE' | 'OFFLINE'
    streamDroneId: string
    frozen: boolean
  }
}

export type Snapshot = {
  incident: Incident
  participants: Participant[]
  messages: Message[]
  annotations: Annotation[]
  events: IncidentEvent[]
}
