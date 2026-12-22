import { useEffect, useState } from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight, CircleDollarSign, Clock3, CreditCard, RefreshCw, ShieldCheck, TriangleAlert } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { Link } from "react-router-dom";
import api, { errorMessage } from "../api/client";
import Loading from "../components/Loading";
import StatusBadge from "../components/StatusBadge";

const COLORS = ["#16a577", "#e25b69", "#f0a63a", "#9aa7b8"];
const money = (value, currency = "USD") => new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(value || 0));
const shortId = (id) => `${id?.slice(0, 8)}…${id?.slice(-4)}`;
const volumeLabel = (volume) => {
  const entries = Object.entries(volume || {});
  return entries.length === 1 ? money(entries[0][1], entries[0][0]) : entries.length ? `${entries.length} currencies` : money(0);
};
const volumeNote = (volume) => {
  const entries = Object.entries(volume || {});
  return entries.length ? entries.map(([currency, amount]) => `${currency} ${money(amount, currency)}`).join(" · ") : "No successful volume";
};

function Metric({ label, value, note, icon: Icon, color, trend }) {
  return <article className="metric-card">
    <div className={`metric-icon ${color}`}><Icon size={19} /></div>
    <span className="metric-label">{label}</span>
    <strong className="metric-value">{value}</strong>
    <div className="metric-note">{trend && <span className="trend-positive"><ArrowUpRight size={14} /> {trend}</span>}{note}</div>
  </article>;
}

export default function DashboardPage() {
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/dashboard/summary").then(({ data }) => setSummary(data)).catch((reason) => setError(errorMessage(reason))).finally(() => setLoading(false));
  }, []);

  if (loading) return <Loading />;
  if (error) return <div className="empty-panel error-panel"><TriangleAlert size={20} /><div><strong>Couldn’t load your dashboard</strong><p>{error}</p><button className="button button-secondary" onClick={() => window.location.reload()}>Try again</button></div></div>;

  const distribution = Object.entries(summary.status_distribution || {}).map(([name, value]) => ({ name, value })).filter((entry) => entry.value);
  const successRate = summary.total_transactions ? Math.round((summary.successful_payments / summary.total_transactions) * 100) : 0;
  return <div className="page-stack">
    <section className="page-heading-row">
      <div><span className="eyebrow">YOUR WORKSPACE</span><h1>Overview</h1><p className="muted">Monitor your simulated payment activity at a glance.</p></div>
      <Link to="/payments/new" className="button button-primary"><CreditCard size={16} /> Create payment</Link>
    </section>
    <div className="notice-banner"><div className="notice-symbol"><ShieldCheck size={17} /></div><div><strong>Safe sandbox environment</strong><span>All transactions are simulated. No real money is moved or payment details stored.</span></div><span className="notice-tag">TEST MODE</span></div>
    <section className="metric-grid dashboard-metrics">
      <Metric label="Total transactions" value={summary.total_transactions} note="All payment attempts" icon={CreditCard} color="violet" />
      <Metric label="Successful payments" value={summary.successful_payments} note={`${successRate}% success rate`} icon={ArrowUpRight} color="green" />
      <Metric label="Failed payments" value={summary.failed_payments} note="Review and retry failures" icon={TriangleAlert} color="red" />
      <Metric label="Simulated volume" value={volumeLabel(summary.transaction_volume_by_currency)} note={volumeNote(summary.transaction_volume_by_currency)} icon={CircleDollarSign} color="blue" />
      <Metric label="Refund volume" value={volumeLabel(summary.refund_volume_by_currency)} note={volumeNote(summary.refund_volume_by_currency)} icon={RefreshCw} color="green" />
    </section>
    <section className="dashboard-grid">
      <article className="panel chart-panel">
        <div className="panel-heading"><div><h2>Transaction outcomes</h2><p>Payment status distribution</p></div><span className="panel-period"><Clock3 size={14} /> All time</span></div>
        {distribution.length ? <div className="chart-content">
          <div className="donut-wrap"><ResponsiveContainer width="100%" height={220}><PieChart><Pie data={distribution} dataKey="value" nameKey="name" innerRadius={66} outerRadius={88} paddingAngle={4} stroke="none">{distribution.map((entry) => <Cell key={entry.name} fill={COLORS[["SUCCESS", "FAILED", "PROCESSING", "CREATED"].indexOf(entry.name)] || "#9aa7b8"} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer><div className="donut-label"><strong>{summary.total_transactions}</strong><span>payments</span></div></div>
          <div className="chart-legend">{["SUCCESS", "FAILED", "PROCESSING", "CREATED"].map((key, index) => <div className="legend-row" key={key}><span className="legend-dot" style={{ background: COLORS[index] }} /><span>{key.toLowerCase()}</span><strong>{summary.status_distribution[key] || 0}</strong></div>)}</div>
        </div> : <div className="empty-chart"><div className="empty-chart-icon"><CircleDollarSign size={23} /></div><strong>Your activity will show up here</strong><span>Create your first simulated payment to see transaction outcomes.</span><Link to="/payments/new">Create a payment <ArrowRight size={14} /></Link></div>}
      </article>
      <article className="panel quick-panel">
        <div className="panel-heading"><div><h2>Quick actions</h2><p>Common tasks</p></div></div>
        <Link className="quick-action" to="/payments/new"><span className="quick-icon violet"><CreditCard size={18} /></span><span><strong>Simulate payment</strong><small>Create a test transaction</small></span><ArrowRight size={16} /></Link>
        <Link className="quick-action" to="/transactions"><span className="quick-icon blue"><ArrowDownRight size={18} /></span><span><strong>Review transactions</strong><small>Track every payment attempt</small></span><ArrowRight size={16} /></Link>
        <Link className="quick-action" to="/refunds"><span className="quick-icon green"><RefreshCw size={18} /></span><span><strong>Manage refunds</strong><small>View refund history</small></span><ArrowRight size={16} /></Link>
        <div className="quick-footnote"><ShieldCheck size={15} /><span>Designed for testing only — never processes real payments.</span></div>
      </article>
    </section>
    <section className="panel recent-panel">
      <div className="panel-heading"><div><h2>Recent transactions</h2><p>Your latest payment activity</p></div><Link to="/transactions" className="text-link">View all <ArrowRight size={14} /></Link></div>
      {summary.recent_transactions.length ? <div className="table-scroll"><table><thead><tr><th>Transaction</th><th>Description</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead><tbody>
        {summary.recent_transactions.map((payment) => <tr key={payment.id}><td><Link className="mono-link" to={`/transactions/${payment.id}`}>{shortId(payment.id)}</Link></td><td>{payment.description || "—"}</td><td className="amount-cell">{money(payment.amount, payment.currency)}</td><td><StatusBadge status={payment.status} /></td><td>{new Date(payment.created_at).toLocaleString()}</td></tr>)}
      </tbody></table></div> : <div className="table-empty"><div className="empty-chart-icon"><CreditCard size={20} /></div><strong>No transactions yet</strong><span>Start with a safe simulated payment.</span></div>}
    </section>
  </div>;
}
