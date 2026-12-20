import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent, type ReactNode } from 'react'
import { io, type Socket } from 'socket.io-client'
import {
  Activity, AlertTriangle, ArrowDownRight, ArrowUpRight, Battery, Check, ChevronDown, ChevronRight,
  Clock3, Crosshair, LocateFixed, MapPin, MessageSquare, Navigation, Plus, Radio, Send, ShieldCheck,
  Signal, Users, Video, X,
} from 'lucide-react'
import './App.css'
import type { Annotation, Drone, Incident, IncidentEvent, Message, Participant, Snapshot } from './types'

const API = '/api'
const MAP_BOUNDS = { west: -122.086, east: -122.0815, south: 37.4198, north: 37.423 }

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status})`)
  return data as T
}

function mapPoint(latitude: number, longitude: number) {
  return {
    x: ((longitude - MAP_BOUNDS.west) / (MAP_BOUNDS.east - MAP_BOUNDS.west)) * 100,
    y: 100 - ((latitude - MAP_BOUNDS.south) / (MAP_BOUNDS.north - MAP_BOUNDS.south)) * 100,
  }
}

function shortTime(value: string) {
  return new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(new Date(value))
}

function elapsed(value: string) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000))
  return seconds < 60 ? `${seconds}s ago` : `${Math.floor(seconds / 60)}m ago`
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-heading">
          <div><span className="eyebrow">OPERATIONS</span><h2 id="modal-title">{title}</h2></div>
          <button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={18} /></button>
        </div>
        {children}
      </section>
    </div>
  )
}

function App() {
  const [incidents, setIncidents] = useState<(Incident & { participantCount: number })[]>([])
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [drones, setDrones] = useState<Drone[]>([])
  const [selectedDroneId, setSelectedDroneId] = useState('')
  const [activeName, setActiveName] = useState('')
  const [modal, setModal] = useState<'create' | 'join' | null>(null)
  const [pendingIncident, setPendingIncident] = useState<Incident | null>(null)
  const [incidentTitle, setIncidentTitle] = useState('')
  const [incidentLocation, setIncidentLocation] = useState('')
  const [priority, setPriority] = useState<Incident['priority']>('HIGH')
  const [nameInput, setNameInput] = useState('')
  const [messageDraft, setMessageDraft] = useState('')
  const [annotationMode, setAnnotationMode] = useState(false)
  const [markerPosition, setMarkerPosition] = useState<{ latitude: number; longitude: number } | null>(null)
  const [annotationDraft, setAnnotationDraft] = useState('')
  const [error, setError] = useState('')
  const [connected, setConnected] = useState(false)
  const [frameCounter, setFrameCounter] = useState(0)
  const [clock, setClock] = useState(() => Date.now())
  const socketRef = useRef<Socket | null>(null)
  const activeIncidentId = snapshot?.incident.id

  const refreshIncidents = useCallback(async () => {
    const data = await request<{ incidents: (Incident & { participantCount: number })[] }>('/incidents')
    setIncidents(data.incidents)
  }, [])

  useEffect(() => {
    refreshIncidents().catch((reason: Error) => setError(reason.message))
    request<{ drones: Drone[] }>('/drones').then(({ drones: data }) => {
      setDrones(data)
      setSelectedDroneId((current) => current || data[0]?.id || '')
    }).catch((reason: Error) => setError(reason.message))
    const timer = window.setInterval(() => setClock(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [refreshIncidents])

  useEffect(() => {
    const refresh = () => request<{ drones: Drone[] }>('/drones').then(({ drones: data }) => setDrones(data))
    const timer = window.setInterval(() => {
      refresh().catch((reason: Error) => setError(reason.message))
    }, 5000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!activeIncidentId || !activeName) return
    const socket = io({ transports: ['websocket', 'polling'] })
    socketRef.current = socket
    socket.on('connect', () => {
      setConnected(true)
      socket.emit('join-incident', { incidentId: activeIncidentId, name: activeName })
    })
    socket.on('disconnect', () => setConnected(false))
    socket.on('connect_error', () => setConnected(false))
    socket.on('incident:sync', (data: Snapshot) => setSnapshot(data))
    socket.on('participants:changed', (participants: Participant[]) => {
      setSnapshot((current) => current ? { ...current, participants } : current)
    })
    socket.on('message:new', (message: Message) => {
      setSnapshot((current) => current ? { ...current, messages: [...current.messages, message] } : current)
    })
    socket.on('annotation:new', (annotation: Annotation) => {
      setSnapshot((current) => current
        ? current.annotations.some((item) => item.id === annotation.id)
          ? current
          : { ...current, annotations: [...current.annotations, annotation] }
        : current)
    })
    socket.on('event:new', (event: IncidentEvent) => {
      setSnapshot((current) => current ? { ...current, events: [event, ...current.events] } : current)
    })
    socket.on('incident:closed', () => {
      setSnapshot((current) => current ? { ...current, incident: { ...current.incident, status: 'CLOSED' } } : current)
      refreshIncidents().catch((reason: Error) => setError(reason.message))
    })
    socket.on('drones:update', (data: Drone[]) => setDrones(data))
    return () => {
      socket.disconnect()
      socketRef.current = null
      setConnected(false)
    }
  }, [activeIncidentId, activeName, refreshIncidents])

  const selectedDrone = useMemo(
    () => drones.find((drone) => drone.id === selectedDroneId) ?? drones[0],
    [drones, selectedDroneId],
  )
  const activeVideoId = selectedDrone?.id
  const activeVideoFrozen = selectedDrone?.video.frozen

  useEffect(() => {
    if (!activeVideoId) return
    const timer = window.setInterval(() => {
      if (!activeVideoFrozen) setFrameCounter((frame) => frame + 1)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [activeVideoId, activeVideoFrozen])

  async function createIncident(event: FormEvent) {
    event.preventDefault()
    setError('')
    try {
      const { incident } = await request<{ incident: Incident }>('/incidents', {
        method: 'POST',
        body: JSON.stringify({ title: incidentTitle, location: incidentLocation, priority }),
      })
      setPendingIncident(incident)
      setModal('join')
      setIncidentTitle('')
      setIncidentLocation('')
      await refreshIncidents()
    } catch (reason) { setError((reason as Error).message) }
  }

  async function enterIncident(incident: Incident) {
    if (incident.status !== 'ACTIVE') return
    setPendingIncident(incident)
    setModal('join')
    setNameInput(localStorage.getItem('incident-responder-name') ?? '')
  }

  async function submitJoin(event: FormEvent) {
    event.preventDefault()
    if (!pendingIncident) return
    setError('')
    try {
      const name = nameInput.trim()
      const { snapshot: data } = await request<{ snapshot: Snapshot }>(`/incidents/${pendingIncident.id}/join`, {
        method: 'POST',
        body: JSON.stringify({ name }),
      })
      localStorage.setItem('incident-responder-name', name)
      setActiveName(name)
      setSnapshot(data)
      setModal(null)
      setPendingIncident(null)
      setNameInput('')
      await refreshIncidents()
    } catch (reason) { setError((reason as Error).message) }
  }

  async function leaveIncident() {
    if (!snapshot || !activeName) return
    try {
      await request(`/incidents/${snapshot.incident.id}/leave`, {
        method: 'POST', body: JSON.stringify({ name: activeName }),
      })
      socketRef.current?.disconnect()
      setSnapshot(null)
      setActiveName('')
      await refreshIncidents()
    } catch (reason) { setError((reason as Error).message) }
  }

  async function closeIncident() {
    if (!snapshot) return
    try {
      const { incident } = await request<{ incident: Incident }>(`/incidents/${snapshot.incident.id}/end`, {
        method: 'POST', body: JSON.stringify({ actor: activeName }),
      })
      setSnapshot((current) => current ? { ...current, incident } : current)
      await refreshIncidents()
    } catch (reason) { setError((reason as Error).message) }
  }

  async function sendMessage(event: FormEvent) {
    event.preventDefault()
    if (!snapshot || !activeName || !messageDraft.trim()) return
    const body = messageDraft.trim()
    setMessageDraft('')
    try {
      await request(`/incidents/${snapshot.incident.id}/messages`, {
        method: 'POST', body: JSON.stringify({ author: activeName, body }),
      })
    } catch (reason) {
      setMessageDraft(body)
      setError((reason as Error).message)
    }
  }

  async function saveAnnotation(event: FormEvent) {
    event.preventDefault()
    if (!snapshot || !markerPosition || !annotationDraft.trim()) return
    try {
      const { annotation } = await request<{ annotation: Annotation }>(`/incidents/${snapshot.incident.id}/annotations`, {
        method: 'POST',
        body: JSON.stringify({ ...markerPosition, author: activeName, label: annotationDraft.trim() }),
      })
      setSnapshot((current) => current
        ? current.annotations.some((item) => item.id === annotation.id)
          ? current
          : { ...current, annotations: [...current.annotations, annotation] }
        : current)
      setMarkerPosition(null)
      setAnnotationDraft('')
      setAnnotationMode(false)
    } catch (reason) { setError((reason as Error).message) }
  }

  async function shareMyLocation() {
    if (!snapshot || !activeName) return
    if (!navigator.geolocation) {
      setError('Location sharing is not available in this browser.')
      return
    }
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        await request(`/incidents/${snapshot.incident.id}/location`, {
          method: 'POST',
          body: JSON.stringify({ name: activeName, latitude: coords.latitude, longitude: coords.longitude }),
        })
      } catch (reason) { setError((reason as Error).message) }
    }, (reason) => setError(reason.message), { enableHighAccuracy: true, timeout: 8000 })
  }

  function onMapClick(event: MouseEvent<HTMLDivElement>) {
    if (!annotationMode) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width
    const y = (event.clientY - bounds.top) / bounds.height
    setMarkerPosition({
      longitude: MAP_BOUNDS.west + x * (MAP_BOUNDS.east - MAP_BOUNDS.west),
      latitude: MAP_BOUNDS.north - y * (MAP_BOUNDS.north - MAP_BOUNDS.south),
    })
    setAnnotationDraft('')
  }

  if (!snapshot) {
    return (
      <main className="app-shell">
        <header className="topbar">
          <div className="brand"><div className="brand-mark"><Crosshair size={19} /></div><span>FIELD<span className="brand-light">ROOM</span></span></div>
          <div className="topbar-right"><span className="system-state"><span className="status-dot" /> SYSTEM NOMINAL</span><span className="avatar">OC</span></div>
        </header>
        <section className="landing">
          <div className="landing-copy">
            <div className="eyebrow"><span className="eyebrow-line" /> INCIDENT COMMAND · LIVE OPERATIONS</div>
            <h1>Every second.<br /><span>Every responder.</span><br />One shared picture.</h1>
            <p>Coordinate response teams, aerial assets, and critical updates from one operational view.</p>
            <div className="landing-actions">
              <button className="button button-primary" onClick={() => setModal('create')}><Plus size={16} /> Open an incident</button>
              <span className="trust-note"><ShieldCheck size={15} /> Shared, real-time operations</span>
            </div>
          </div>
          <div className="landing-visual" aria-hidden="true">
            <div className="radar radar-one" /><div className="radar radar-two" /><div className="radar radar-three" />
            <span className="radar-center"><Crosshair size={20} /></span>
            <span className="radar-target target-a"><span /> DR-01</span>
            <span className="radar-target target-b"><span /> DR-02</span>
            <span className="radar-target target-c"><span /> UNIT 04</span>
            <div className="coordinate coord-top">37°25′18″N / 122°05′03″W</div>
            <div className="coordinate coord-bottom">AIRSPACE MONITORED <span className="status-dot" /></div>
          </div>
          <div className="landing-metrics">
            <div><strong>{incidents.filter((item) => item.status === 'ACTIVE').length.toString().padStart(2, '0')}</strong><span>ACTIVE INCIDENTS</span></div>
            <div><strong>{drones.length.toString().padStart(2, '0')}</strong><span>DRONE UNITS ONLINE</span></div>
            <div><strong>LIVE</strong><span>FIELD SYNCHRONIZATION</span></div>
          </div>
        </section>
        <section className="incident-section">
          <div className="section-heading">
            <div><span className="eyebrow">OPERATIONS BOARD</span><h2>Incidents in the field</h2></div>
            <button className="button button-outline" onClick={() => setModal('create')}><Plus size={16} /> New incident</button>
          </div>
          {error && <div className="toast-error" role="alert">{error}<button onClick={() => setError('')} aria-label="Dismiss error"><X size={15} /></button></div>}
          <div className="incident-list">
            {incidents.length === 0 && <div className="empty-state">No incidents yet. Open one to start a shared operations room.</div>}
            {incidents.map((incident) => (
              <article className="incident-row" key={incident.id}>
                <div className={`priority-mark priority-${incident.priority.toLowerCase()}`}><AlertTriangle size={17} /></div>
                <div className="incident-main">
                  <div className="incident-row-title"><h3>{incident.title}</h3><span className={`pill ${incident.status === 'ACTIVE' ? 'pill-live' : 'pill-closed'}`}>{incident.status === 'ACTIVE' && <span className="status-dot" />}{incident.status}</span></div>
                  <p><MapPin size={13} /> {incident.location}<span className="dot-separator">·</span><span className="mono">{incident.id}</span></p>
                </div>
                <div className="incident-count"><Users size={15} /><span>{incident.participantCount ?? 0}</span><small>responders</small></div>
                <div className="incident-date">{shortTime(incident.createdAt)}</div>
                <button className="row-action" disabled={incident.status !== 'ACTIVE'} onClick={() => enterIncident(incident)} aria-label={`Join ${incident.title}`}>
                  {incident.status === 'ACTIVE' ? <>Enter room <ChevronRight size={16} /></> : <>Closed record</>}
                </button>
              </article>
            ))}
          </div>
        </section>
        <footer className="footer"><span>FIELDROOM <span className="muted">/ INCIDENT RESPONSE PLATFORM</span></span><span>LOCAL SIMULATION · {new Intl.DateTimeFormat(undefined, { year: 'numeric' }).format(clock)}</span></footer>
        {modal === 'create' && <Modal title="Open a new incident" onClose={() => setModal(null)}>
          <form className="modal-form" onSubmit={createIncident}>
            <label>Incident name<input autoFocus maxLength={100} required placeholder="e.g. Warehouse fire, east perimeter" value={incidentTitle} onChange={(event) => setIncidentTitle(event.target.value)} /></label>
            <label>Location<input maxLength={120} required placeholder="Site name or address" value={incidentLocation} onChange={(event) => setIncidentLocation(event.target.value)} /></label>
            <label>Priority<select value={priority} onChange={(event) => setPriority(event.target.value as Incident['priority'])}><option>LOW</option><option>MEDIUM</option><option>HIGH</option><option>CRITICAL</option></select></label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-primary button-wide" type="submit">Create incident <ChevronRight size={16} /></button>
          </form>
        </Modal>}
        {modal === 'join' && pendingIncident && <Modal title="Join operations room" onClose={() => { setModal(null); setPendingIncident(null) }}>
          <p className="modal-subtitle">Entering <strong>{pendingIncident.title}</strong> · {pendingIncident.id}</p>
          <form className="modal-form" onSubmit={submitJoin}>
            <label>Responder name<input autoFocus maxLength={48} required placeholder="How should the team identify you?" value={nameInput} onChange={(event) => setNameInput(event.target.value)} /></label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-primary button-wide" type="submit">Join incident <ChevronRight size={16} /></button>
          </form>
        </Modal>}
      </main>
    )
  }

  const incident = snapshot.incident
  const messages = snapshot.messages
  const activeParticipants = snapshot.participants
  const drone = selectedDrone
  const telemetryStale = drone
    ? drone.freshness === 'CURRENT' ? false : drone.freshness === 'STALE' || clock - Date.parse(drone.lastTelemetryAt) > 10000
    : true

  return (
    <main className="app-shell operations-shell">
      <header className="topbar">
        <div className="brand"><div className="brand-mark"><Crosshair size={19} /></div><span>FIELD<span className="brand-light">ROOM</span></span><span className="brand-divider" /><span className="breadcrumb">OPERATIONS ROOM</span></div>
        <div className="topbar-right">
          <span className={`system-state ${connected ? '' : 'system-warning'}`}><span className={`status-dot ${connected ? '' : 'dot-muted'}`} /> {connected ? 'CONNECTED' : 'RECONNECTING'}</span>
          <span className="topbar-separator" /><span className="avatar">{activeName.slice(0, 2).toUpperCase()}</span><span className="user-name">{activeName}</span>
        </div>
      </header>
      <div className="ops-toolbar">
        <div className="ops-breadcrumb"><button onClick={() => { setSnapshot(null); setActiveName(''); refreshIncidents().catch((reason: Error) => setError(reason.message)) }}>Incident board</button><ChevronRight size={14} /><span>{incident.id}</span></div>
        <div className="toolbar-actions">
          <button className={`button button-small ${annotationMode ? 'button-active' : 'button-outline'}`} onClick={() => { setAnnotationMode((value) => !value); setMarkerPosition(null) }}><MapPin size={14} /> {annotationMode ? 'Click map to place' : 'Mark location'}</button>
          <button className="button button-small button-outline" onClick={shareMyLocation}><LocateFixed size={14} /> Share my location</button>
          <button className="button button-small button-danger" disabled={incident.status !== 'ACTIVE'} onClick={closeIncident}>End incident</button>
          <button className="icon-button leave-button" aria-label="Leave incident" title="Leave incident" onClick={leaveIncident}><ArrowDownRight size={17} /></button>
        </div>
      </div>
      {error && <div className="toast-error ops-error" role="alert">{error}<button onClick={() => setError('')} aria-label="Dismiss error"><X size={15} /></button></div>}
      <section className="incident-banner">
        <div className="banner-title">
          <div className={`priority-mark priority-${incident.priority.toLowerCase()}`}><AlertTriangle size={17} /></div>
          <div><div className="banner-eyebrow"><span className={`pill ${incident.status === 'ACTIVE' ? 'pill-live' : 'pill-closed'}`}>{incident.status === 'ACTIVE' && <span className="status-dot" />}{incident.status}</span><span className="priority-label">{incident.priority} PRIORITY</span></div><h1>{incident.title}</h1><p><MapPin size={13} />{incident.location}<span className="dot-separator">·</span><span className="mono">{incident.id}</span></p></div>
        </div>
        <div className="banner-facts">
          <div><span>OPENED</span><strong>{shortTime(incident.createdAt)}</strong></div>
          <div><span>RESPONSE TIME</span><strong>{elapsed(incident.createdAt)}</strong></div>
          <div><span>ASSETS</span><strong>{drones.length} <small>DRONES</small></strong></div>
        </div>
      </section>
      <section className="dashboard-grid">
        <div className="panel map-panel">
          <div className="panel-heading">
            <div><div className="panel-title"><h2>Airspace overview</h2><span className="live-tag"><span className="status-dot" /> LIVE</span></div><p>Mountain View response zone <span>·</span> 1.4 km radius</p></div>
            <div className="map-tools"><span className="map-coords">37.4215° N&nbsp; 122.0838° W</span><button className="icon-button" aria-label="Center map"><Crosshair size={16} /></button></div>
          </div>
          <div className={`map-canvas ${annotationMode ? 'map-annotating' : ''}`} onClick={onMapClick} data-testid="incident-map" aria-label="Live incident map">
            <svg className="map-terrain" viewBox="0 0 1000 560" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <pattern id="grid" width="70" height="70" patternUnits="userSpaceOnUse"><path d="M 70 0 L 0 0 0 70" fill="none" stroke="rgba(169,184,179,.10)" strokeWidth="1" /></pattern>
                <pattern id="minor-grid" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M 14 0 L 0 0 0 14" fill="none" stroke="rgba(169,184,179,.035)" strokeWidth="1" /></pattern>
              </defs>
              <rect width="1000" height="560" fill="url(#minor-grid)" /><rect width="1000" height="560" fill="url(#grid)" />
              <path className="contour" d="M-20 394 C145 294 215 354 357 256 S620 158 790 229 943 271 1040 202" />
              <path className="contour contour-two" d="M-24 438 C112 340 226 395 380 295 S641 198 812 266 948 310 1030 245" />
              <path className="road road-main" d="M60 515 C164 434 234 388 353 342 S577 255 712 158 870 97 970 39" />
              <path className="road road-edge" d="M60 515 C164 434 234 388 353 342 S577 255 712 158 870 97 970 39" />
              <path className="road road-secondary" d="M148 53 C234 144 319 191 419 260 S617 371 703 461 825 519 926 533" />
              <path className="river" d="M397 -20 C435 58 430 99 476 172 S528 276 499 343 493 461 570 584" />
              <path className="block" d="M98 101h86v50H98zM226 81h72v67h-72zM767 354h116v75H767zM836 199h77v60h-77zM193 433h67v41h-67zM684 64h99v42h-99z" />
              <circle className="range-ring" cx="500" cy="280" r="205" /><circle className="range-ring range-inner" cx="500" cy="280" r="114" />
              <path className="crosshair-line" d="M500 20v520M20 280h960" />
            </svg>
            <div className="map-label label-site"><span className="site-pulse" /> NORTHSTAR FACILITY</div>
            <div className="map-label label-road">SHORELINE BLVD</div><div className="map-label label-zone">RESPONSE ZONE / 1.4 KM</div>
            {activeParticipants.filter((participant) => participant.latitude != null && participant.longitude != null).map((participant) => {
              const point = mapPoint(participant.latitude!, participant.longitude!)
              return <div key={participant.id} className="participant-marker" style={{ left: `${point.x}%`, top: `${point.y}%` }} title={`${participant.name} location`}><span>{participant.name.slice(0, 1)}</span></div>
            })}
            {drones.map((item, index) => {
              const point = mapPoint(item.mapPosition.latitude, item.mapPosition.longitude)
              return <button key={item.id} className={`drone-marker ${item.id === selectedDroneId ? 'drone-marker-selected' : ''}`} style={{ left: `${point.x}%`, top: `${point.y}%`, '--drone-color': item.color } as CSSProperties} onClick={(event) => { event.stopPropagation(); setSelectedDroneId(item.id) }} aria-label={`${item.id} drone at ${item.mapPosition.latitude}, ${item.mapPosition.longitude}`} data-testid="drone-marker" data-drone-id={item.id} data-latitude={item.mapPosition.latitude} data-longitude={item.mapPosition.longitude} data-position-latitude={item.position.latitude} data-position-longitude={item.position.longitude}>
                <span className="drone-marker-ring"><Navigation size={13} /></span><span className="marker-label">{item.id}<small>{item.flightStatus}</small></span><span className="marker-trail" />
                {index === 0 && <span className="drone-sweep" />}
              </button>
            })}
            {snapshot.annotations.map((annotation) => {
              const point = mapPoint(annotation.latitude, annotation.longitude)
              return <div className="annotation-marker" key={annotation.id} style={{ left: `${point.x}%`, top: `${point.y}%` }} title={`${annotation.label} · ${annotation.author}`}><MapPin size={19} /><span>{annotation.label}</span></div>
            })}
            {markerPosition && <div className="annotation-popover" onClick={(event) => event.stopPropagation()}>
              <form onSubmit={saveAnnotation}><label htmlFor="annotation-label">Marker label</label><input id="annotation-label" autoFocus maxLength={60} required placeholder="e.g. Hotspot, safe route" value={annotationDraft} onChange={(event) => setAnnotationDraft(event.target.value)} /><div><button type="button" className="text-button" onClick={() => setMarkerPosition(null)}>Cancel</button><button type="submit" className="button button-primary button-mini"><Check size={13} /> Save marker</button></div></form>
            </div>}
            <div className="map-scale"><span /> 250 m</div><div className="map-attribution">SIMULATED FIELD MAP</div>
          </div>
          <div className="map-legend"><span><i className="legend-drone" /> AERIAL UNIT</span><span><i className="legend-person" /> RESPONDER</span><span><i className="legend-marker" /> SHARED MARKER</span><button onClick={() => setAnnotationMode((value) => !value)}><Plus size={13} /> ADD FIELD MARKER</button></div>
        </div>
        <aside className="panel drone-panel">
          <div className="panel-heading">
            <div><div className="panel-title"><h2>Air assets</h2><span className="asset-count">{drones.length} ACTIVE</span></div><p>Telemetry and camera feeds</p></div>
            <button className="icon-button" aria-label="More air asset options"><ChevronDown size={16} /></button>
          </div>
          <div className="drone-list">
            {drones.map((item) => (
              <button className={`drone-list-item ${item.id === selectedDroneId ? 'drone-list-selected' : ''}`} key={item.id} data-testid="drone-card" onClick={() => setSelectedDroneId(item.id)}>
                <span className="drone-avatar" style={{ '--drone-color': item.color } as CSSProperties}><Navigation size={15} /></span>
                <span className="drone-list-copy"><strong>{item.id}</strong><small>{item.name}</small></span>
                <span className="drone-list-status"><i />{item.flightStatus}</span>
              </button>
            ))}
          </div>
          {drone && <div className="asset-detail">
            <div className="asset-detail-heading"><span>SELECTED UNIT</span><strong>{drone.id}</strong><span className="live-tag"><span className="status-dot" /> TRACKING</span></div>
            <div className="telemetry-grid">
              <div><span><ArrowUpRight size={12} /> ALTITUDE</span><strong>{drone.altitude}<small> m</small></strong></div>
              <div><span><Activity size={12} /> AIR SPEED</span><strong>{drone.speed.toFixed(1)}<small> m/s</small></strong></div>
              <div><span><Battery size={12} /> BATTERY</span><strong className={drone.battery < 25 ? 'battery-low' : ''}>{drone.battery}<small>%</small></strong><div className="battery-track"><i style={{ width: `${drone.battery}%` }} /></div></div>
              <div><span><Crosshair size={12} /> POSITION</span><strong className="coordinate-value">{drone.position.latitude.toFixed(5)}<small> N</small></strong><strong className="coordinate-value">{Math.abs(drone.position.longitude).toFixed(5)}<small> W</small></strong></div>
            </div>
            <div className="telemetry-footer">
              <span className={`freshness ${telemetryStale ? 'freshness-stale' : ''}`} data-testid="telemetry-status" data-updated-at={drone.lastTelemetryAt}><span className="status-dot" /> {telemetryStale ? 'STALE TELEMETRY' : 'TELEMETRY CURRENT'}</span>
              <span data-testid="telemetry-age">{elapsed(drone.lastTelemetryAt)}</span>
            </div>
            <div className="video-card">
              <div className={`video-simulation ${drone.video.frozen ? 'video-frozen' : ''}`} data-testid="video-frame" data-frame-counter={frameCounter} data-video-drone={drone.video.streamDroneId} data-selected-drone={drone.id}>
                <div className="video-grain" /><div className="video-landscape"><i /><i /><i /></div><div className="video-reticle"><span /><span /></div>
                <div className="video-head"><span className="video-live"><i /> {drone.video.streamStatus}</span><span>{drone.video.streamDroneId} / CAM-01</span></div>
                <div className="video-foot"><span>THERMAL · 1080P</span><span>F{frameCounter.toString().padStart(5, '0')}</span></div>
                <div className="video-caption"><Video size={14} /> SIMULATED CAMERA FEED</div>
              </div>
              <div className="video-meta"><span><Signal size={13} /> LINK STABLE</span><span>UPDATED {shortTime(drone.lastTelemetryAt)}</span></div>
            </div>
          </div>}
        </aside>
        <section className="panel participants-panel">
          <div className="panel-heading compact-heading"><div><div className="panel-title"><h2>On the ground</h2><span className="participant-count">{activeParticipants.length.toString().padStart(2, '0')}</span></div><p>Responders in this incident</p></div><button className="icon-button" aria-label="Share location" onClick={shareMyLocation}><LocateFixed size={15} /></button></div>
          <div className="participant-list">
            {activeParticipants.length === 0 && <div className="empty-state small-empty">No responders connected</div>}
            {activeParticipants.map((participant, index) => <div className="participant-row" key={participant.id}>
              <span className={`participant-avatar avatar-${index % 4}`}>{participant.name.slice(0, 1).toUpperCase()}</span>
              <span className="participant-copy"><strong>{participant.name}{participant.name === activeName && <small className="you-label">YOU</small>}</strong><small>{participant.role}</small></span>
              <span className="presence"><i /> ON SCENE</span>
            </div>)}
          </div>
        </section>
        <section className="panel chat-panel">
          <div className="panel-heading compact-heading"><div><div className="panel-title"><h2>Incident channel</h2><span className="channel-tag"><Radio size={12} /> SHARED</span></div><p>Team coordination and updates</p></div><button className="icon-button" aria-label="Message options"><MessageSquare size={15} /></button></div>
          <div className="message-list" data-testid="message-list">
            {messages.length === 0 && <div className="empty-state small-empty">No messages yet. Send the first field update.</div>}
            {messages.map((message, index) => <article className="message" key={`${message.id}-${index}`} data-message-id={message.id}>
              <span className={`message-avatar avatar-${index % 4}`}>{message.author.slice(0, 1).toUpperCase()}</span>
              <div className="message-content"><div className="message-heading"><strong>{message.author}</strong><time>{shortTime(message.createdAt)}</time></div><p>{message.body}</p></div>
            </article>)}
          </div>
          <form className="message-composer" onSubmit={sendMessage}><input aria-label="Message to incident channel" maxLength={500} placeholder="Send an update to the team..." value={messageDraft} onChange={(event) => setMessageDraft(event.target.value)} disabled={incident.status !== 'ACTIVE'} /><button className="send-button" aria-label="Send message" type="submit" disabled={!messageDraft.trim() || incident.status !== 'ACTIVE'}><Send size={15} /></button></form>
        </section>
        <section className="panel timeline-panel">
          <div className="panel-heading compact-heading"><div><div className="panel-title"><h2>Activity log</h2><span className="audit-tag"><ShieldCheck size={12} /> AUDIT</span></div><p>Incident history · latest first</p></div><button className="icon-button" aria-label="View all activity"><ChevronRight size={16} /></button></div>
          <div className="timeline-list" data-testid="event-list">
            {snapshot.events.map((event) => <div className="timeline-event" key={event.id} data-event-time={event.createdAt}><span className="timeline-icon"><Clock3 size={13} /></span><div><div className="timeline-event-head"><strong>{event.type}</strong><time>{shortTime(event.createdAt)}</time></div><p>{event.detail}</p><small>{event.actor}</small></div></div>)}
          </div>
        </section>
      </section>
      <footer className="ops-footer"><span><span className={`status-dot ${connected ? '' : 'dot-muted'}`} /> {connected ? 'REAL-TIME LINK ACTIVE' : 'ATTEMPTING TO RECONNECT'}</span><span>DATA REFRESHED {new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(clock)}</span><span>FIELDROOM RESPONSE SYSTEM <span className="muted">· LOCAL SIMULATION</span></span></footer>
    </main>
  )
}

export default App
