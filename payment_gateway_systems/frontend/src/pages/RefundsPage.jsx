import { useEffect, useState } from "react";
import { ArrowRight, CircleDollarSign, TriangleAlert } from "lucide-react";
import { Link } from "react-router-dom";
import api, { errorMessage } from "../api/client";
import Loading from "../components/Loading";
import StatusBadge from "../components/StatusBadge";

const money = (value, currency = "USD") => new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(value));
const shortId = (id) => `${id.slice(0, 8)}…${id.slice(-4)}`;

export default function RefundsPage() {
  const [refunds, setRefunds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    api.get("/refunds", { params: { limit: 100 } }).then(({ data }) => setRefunds(data)).catch((reason) => setError(errorMessage(reason))).finally(() => setLoading(false));
  }, []);

  return <div className="page-stack">
    <section className="page-heading-row"><div><span className="eyebrow">PAYMENT ADJUSTMENTS</span><h1>Refunds</h1><p className="muted">Review partial and full simulated refunds.</p></div><div className="heading-summary"><CircleDollarSign size={17} /><strong>{refunds.length}</strong><span>refund records</span></div></section>
    <section className="panel transaction-panel"><div className="panel-heading"><div><h2>Refund history</h2><p>Refunds are simulated and never move money.</p></div></div>
      {loading ? <Loading label="Loading refunds…" /> : error ? <div className="inline-error"><TriangleAlert size={18} />{error}</div> : refunds.length ? <div className="table-scroll"><table><thead><tr><th>Refund ID</th><th>Payment</th><th>Amount</th><th>Status</th><th>Created</th><th /></tr></thead><tbody>      {refunds.map((refund) => <tr key={refund.id}><td><span className="mono-text">{shortId(refund.id)}</span></td><td><Link className="mono-link" to={`/transactions/${refund.payment_id}`}>{shortId(refund.payment_id)}</Link></td><td className="amount-cell">{money(refund.amount, refund.currency)}</td><td><StatusBadge status={refund.status} /></td><td>{new Date(refund.created_at).toLocaleString()}</td><td><Link to={`/transactions/${refund.payment_id}`} className="row-action" aria-label="View payment"><ArrowRight size={16} /></Link></td></tr>)}</tbody></table></div> : <div className="table-empty"><div className="empty-chart-icon"><CircleDollarSign size={20} /></div><strong>No refunds yet</strong><span>Refunds become available for successful payments.</span><Link className="text-link" to="/transactions">View transactions <ArrowRight size={14} /></Link></div>}
    </section>
  </div>;
}
