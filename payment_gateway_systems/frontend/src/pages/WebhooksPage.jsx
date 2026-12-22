import { useCallback, useEffect, useState } from "react";
import { ArrowDownToLine, ArrowRight, Clock3, RotateCw, Send, ShieldCheck, TriangleAlert, Webhook } from "lucide-react";
import api, { errorMessage } from "../api/client";
import Loading from "../components/Loading";
import StatusBadge from "../components/StatusBadge";
import { useToast } from "../context/ToastContext";

export default function WebhooksPage() {
  const toast = useToast();
  const [events, setEvents] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const [eventResult, deliveryResult] = await Promise.all([
        api.get("/webhooks/events", { params: { limit: 100 } }),
        api.get("/webhooks/deliveries"),
      ]);
      setEvents(eventResult.data);
      setDeliveries(deliveryResult.data);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function sendTestEvent() {
    setBusy(true);
    try {
      const { data } = await api.post("/webhooks/test", {
        event_id: `test_${crypto.randomUUID()}`,
        timestamp: Math.floor(Date.now() / 1000),
        payload: { event_type: "test.delivery", data: { source: "dashboard" } },
      });
      toast(`Verified webhook received: ${data.event_id}`);
      await load();
    } catch (reason) {
      toast(errorMessage(reason), "error");
    } finally {
      setBusy(false);
    }
  }

  async function retry(id, simulateFailure = false) {
    setBusy(true);
    try {
      const { data } = await api.post(`/webhooks/deliveries/${id}/retry`, null, { params: { simulate_failure: simulateFailure } });
      toast(`Delivery attempt recorded: ${data.status.toLowerCase()}`);
      await load();
    } catch (reason) {
      toast(errorMessage(reason), "error");
    } finally {
      setBusy(false);
    }
  }

  return <div className="page-stack">
    <section className="page-heading-row"><div><span className="eyebrow">EVENT PIPELINE</span><h1>Webhooks</h1><p className="muted">Inspect signed events and simulated delivery attempts.</p></div><button className="button button-primary" disabled={busy} onClick={sendTestEvent}><Send size={16} /> Send test event</button></section>
    <div className="notice-banner"><div className="notice-symbol"><ShieldCheck size={17} /></div><div><strong>Signature-verified test endpoint</strong><span>Events created by the simulator are HMAC-SHA256 signed. Test requests are replay-protected.</span></div><span className="notice-tag">HMAC-SHA256</span></div>
    {error && <div className="inline-error"><TriangleAlert size={18} />{error}<button className="text-link" onClick={load}>Retry</button></div>}
    <section className="panel transaction-panel"><div className="panel-heading"><div><h2>Webhook deliveries</h2><p>Payment status events are queued for simulated delivery.</p></div><button className="icon-button" onClick={load} aria-label="Refresh webhook deliveries"><RotateCw size={16} /></button></div>
      {loading ? <Loading label="Loading webhook events…" /> : deliveries.length ? <div className="table-scroll"><table><thead><tr><th>Event</th><th>Type</th><th>Status</th><th>Attempts</th><th>Next retry</th><th>Last response</th><th /></tr></thead><tbody>{deliveries.map((delivery) => <tr key={delivery.id}><td><span className="mono-text">{delivery.event_id}</span></td><td>{delivery.event_type}</td><td><StatusBadge status={delivery.status} /></td><td>{delivery.attempts} / 5</td><td>{delivery.next_attempt_at ? new Date(delivery.next_attempt_at).toLocaleString() : "—"}</td><td>{delivery.last_http_status || "—"}{delivery.last_error ? <span className="table-subtext">{delivery.last_error}</span> : null}</td><td>{delivery.status !== "DELIVERED" && <button className="row-action" aria-label="Retry webhook delivery" disabled={busy} onClick={() => retry(delivery.id)}><RotateCw size={16} /></button>}</td></tr>)}</tbody></table></div> : <div className="table-empty"><div className="empty-chart-icon"><Webhook size={20} /></div><strong>No deliveries to show</strong><span>A payment state change or test event will create a delivery record.</span><button className="text-link" onClick={sendTestEvent}>Send a test event <ArrowRight size={14} /></button></div>}
    </section>
    <section className="panel transaction-panel"><div className="panel-heading"><div><h2>Event log</h2><p>Recently accepted webhook events.</p></div><span className="panel-period"><Clock3 size={14} /> {events.length} events</span></div>
      {!loading && events.length ? <div className="event-list">{events.map((event) => <details className="event-item" key={event.id}><summary><span className="event-icon"><ArrowDownToLine size={16} /></span><span className="event-copy"><strong>{event.event_type}</strong><small>{event.event_id} · {new Date(event.occurred_at).toLocaleString()}</small></span><StatusBadge status="SUCCESS" /><span className="event-chevron">+</span></summary><pre>{JSON.stringify(event.payload, null, 2)}</pre></details>)}</div> : !loading && <div className="empty-inline">Events are recorded here when payments transition or test events arrive.</div>}
    </section>
  </div>;
}
