import { useEffect, useState } from "react";
import { Activity, CircleDollarSign, CreditCard, RefreshCw, ShieldCheck, TriangleAlert } from "lucide-react";
import api, { errorMessage } from "../api/client";
import Loading from "../components/Loading";
import StatusBadge from "../components/StatusBadge";

const money = (value) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(Number(value || 0));
const volumeLabel = (volume) => {
  const entries = Object.entries(volume || {});
  return entries.length === 1 ? new Intl.NumberFormat("en-US", { style: "currency", currency: entries[0][0], maximumFractionDigits: 2 }).format(Number(entries[0][1])) : entries.length ? `${entries.length} currencies` : money(0);
};
const volumeNote = (volume) => Object.entries(volume || {}).map(([currency, amount]) => `${currency} ${new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(amount))}`).join(" · ") || "No successful volume";
const shortId = (id) => `${id.slice(0, 8)}…${id.slice(-4)}`;

export default function AdminPage() {
  const [analytics, setAnalytics] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    Promise.all([api.get("/admin/analytics"), api.get("/admin/transactions", { params: { limit: 50 } }), api.get("/admin/webhook-deliveries")])
      .then(([a, t, w]) => { setAnalytics(a.data); setTransactions(t.data); setDeliveries(w.data); })
      .catch((reason) => setError(errorMessage(reason)))
      .finally(() => setLoading(false));
  }, []);
  if (loading) return <Loading label="Loading operations metrics…" />;
  if (error) return <div className="page-stack"><div className="inline-error"><TriangleAlert size={18} />{error}</div></div>;

  return <div className="page-stack">
    <section className="page-heading-row"><div><span className="eyebrow">PLATFORM OPERATIONS</span><h1>Admin console</h1><p className="muted">System-wide simulated transaction and webhook health.</p></div><div className="admin-indicator"><ShieldCheck size={16} /> ADMIN ACCESS</div></section>
    <section className="metric-grid">
      <div className="metric-card"><div className="metric-icon violet"><CreditCard size={19} /></div><span className="metric-label">Total transactions</span><strong className="metric-value">{analytics.total_transactions}</strong><div className="metric-note">All accounts</div></div>
      <div className="metric-card"><div className="metric-icon green"><Activity size={19} /></div><span className="metric-label">Successful</span><strong className="metric-value">{analytics.successful_payments}</strong><div className="metric-note">Simulated approvals</div></div>
      <div className="metric-card"><div className="metric-icon red"><TriangleAlert size={19} /></div><span className="metric-label">Failed</span><strong className="metric-value">{analytics.failed_payments}</strong><div className="metric-note">Simulated declines</div></div>
      <div className="metric-card"><div className="metric-icon blue"><CircleDollarSign size={19} /></div><span className="metric-label">Simulated volume</span><strong className="metric-value">{volumeLabel(analytics.transaction_volume_by_currency)}</strong><div className="metric-note">{volumeNote(analytics.transaction_volume_by_currency)}</div></div>
    </section>
    <section className="ops-summary-grid">
      <article className="panel ops-card"><div className="ops-card-icon green"><RefreshCw size={18} /></div><span>Refund volume</span><strong>{volumeLabel(analytics.refund_volume_by_currency)}</strong><small>{analytics.successful_refunds} successful · {volumeNote(analytics.refund_volume_by_currency)}</small></article>
      <article className="panel ops-card"><div className="ops-card-icon amber"><WebhookIcon /></div><span>Webhook pipeline</span><strong>{analytics.pending_webhook_deliveries}</strong><small>Pending · {analytics.webhook_events} total events</small></article>
      <article className="panel ops-card"><div className="ops-card-icon violet"><ShieldCheck size={18} /></div><span>Transaction health</span><strong>{analytics.total_transactions ? Math.round((analytics.successful_payments / analytics.total_transactions) * 100) : 0}%</strong><small>Success rate across attempts</small></article>
    </section>
    <section className="panel transaction-panel"><div className="panel-heading"><div><h2>All transactions</h2><p>Recent activity across every account.</p></div></div><div className="table-scroll"><table><thead><tr><th>Transaction</th><th>Merchant account</th><th>Amount</th><th>Status</th><th>Created</th></tr></thead><tbody>{transactions.map((payment) => <tr key={payment.id}><td><span className="mono-text">{shortId(payment.id)}</span></td><td><span className="mono-text">{shortId(payment.user_id)}</span></td><td className="amount-cell">{new Intl.NumberFormat("en-US", { style: "currency", currency: payment.currency }).format(Number(payment.amount))}</td><td><StatusBadge status={payment.status} /></td><td>{new Date(payment.created_at).toLocaleString()}</td></tr>)}</tbody></table>{!transactions.length && <div className="empty-inline">No platform transactions yet.</div>}</div></section>
    <section className="panel transaction-panel"><div className="panel-heading"><div><h2>Webhook delivery health</h2><p>Latest outbound event attempts.</p></div></div>{deliveries.length ? <div className="table-scroll"><table><thead><tr><th>Event</th><th>Type</th><th>Status</th><th>Attempts</th><th>HTTP</th><th>Created</th></tr></thead><tbody>{deliveries.map((delivery) => <tr key={delivery.id}><td className="mono-text">{delivery.event_id}</td><td>{delivery.event_type}</td><td><StatusBadge status={delivery.status} /></td><td>{delivery.attempts} / 5</td><td>{delivery.last_http_status || "—"}</td><td>{new Date(delivery.created_at).toLocaleString()}</td></tr>)}</tbody></table></div> : <div className="empty-inline">No webhook deliveries have been created.</div>}</section>
  </div>;
}

function WebhookIcon() {
  return <RefreshCw size={18} />;
}
