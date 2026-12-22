import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, Search, TriangleAlert } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import api, { errorMessage } from "../api/client";
import Loading from "../components/Loading";
import StatusBadge from "../components/StatusBadge";

const money = (value, currency) => new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(value));
const shortId = (id) => `${id.slice(0, 8)}…${id.slice(-4)}`;

export default function TransactionsPage() {
  const [search, setSearch] = useSearchParams();
  const status = search.get("status") || "";
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    setLoading(true);
    api.get("/payments", { params: { status: status || undefined, limit: 100 } })
      .then(({ data }) => setPayments(data))
      .catch((reason) => setError(errorMessage(reason)))
      .finally(() => setLoading(false));
  }, [status]);

  return <div className="page-stack">
    <section className="page-heading-row"><div><span className="eyebrow">PAYMENT ACTIVITY</span><h1>Transactions</h1><p className="muted">Review payment attempts and track their lifecycle.</p></div><Link to="/payments/new" className="button button-primary"><ArrowUpRight size={16} /> New payment</Link></section>
    <section className="panel transaction-panel">
      <div className="filter-toolbar">
        <div className="filter-search"><Search size={16} /><span>{payments.length} {payments.length === 1 ? "transaction" : "transactions"}</span></div>
        <label className="filter-select-label">Status <select value={status} onChange={(event) => setSearch(event.target.value ? { status: event.target.value } : {})}><option value="">All statuses</option><option value="SUCCESS">Successful</option><option value="FAILED">Failed</option><option value="PROCESSING">Processing</option><option value="CREATED">Created</option></select></label>
      </div>
      {loading ? <Loading label="Loading transactions…" /> : error ? <div className="inline-error"><TriangleAlert size={18} />{error}</div> : payments.length ? <div className="table-scroll"><table><thead><tr><th>Transaction ID</th><th>Description</th><th>Amount</th><th>Attempt</th><th>Status</th><th>Created</th><th /></tr></thead><tbody>
        {payments.map((payment) => <tr key={payment.id}><td><Link className="mono-link" to={`/transactions/${payment.id}`}>{shortId(payment.id)}</Link></td><td>{payment.description || <span className="muted">No description</span>}</td><td className="amount-cell">{money(payment.amount, payment.currency)}</td><td><span className="attempt-pill">#{payment.attempt_number}</span></td><td><StatusBadge status={payment.status} /></td><td>{new Date(payment.created_at).toLocaleString()}</td><td><Link to={`/transactions/${payment.id}`} className="row-action" aria-label="View transaction"><ArrowRight size={16} /></Link></td></tr>)}
      </tbody></table></div> : <div className="table-empty"><div className="empty-chart-icon"><Search size={19} /></div><strong>No matching transactions</strong><span>{status ? "Try another status filter or clear filters." : "Create your first payment to see it here."}</span>{status && <button className="text-link" onClick={() => setSearch({})}>Clear filters</button>}</div>}
    </section>
  </div>;
}
