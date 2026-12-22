import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, Clock3, Copy, RefreshCw, ShieldCheck, TriangleAlert } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import api, { errorMessage } from "../api/client";
import Loading from "../components/Loading";
import StatusBadge from "../components/StatusBadge";
import { useToast } from "../context/ToastContext";

const money = (value, currency) => new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(value));

export default function TransactionDetailsPage() {
  const { paymentId } = useParams();
  const toast = useToast();
  const [payment, setPayment] = useState(null);
  const [audit, setAudit] = useState([]);
  const [refundAmount, setRefundAmount] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const [paymentResult, auditResult] = await Promise.all([
        api.get(`/payments/${paymentId}`),
        api.get(`/payments/${paymentId}/audit`),
      ]);
      setPayment(paymentResult.data);
      setAudit(auditResult.data);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, [paymentId]);

  useEffect(() => { load(); }, [load]);
  if (loading) return <Loading label="Loading payment details…" />;
  if (error || !payment) return <div className="page-stack"><Link to="/transactions" className="back-link"><ArrowLeft size={15} /> Back to transactions</Link><div className="inline-error"><TriangleAlert size={18} />{error || "Payment not found"}</div></div>;

  async function retry() {
    setBusy(true);
    try {
      const { data } = await api.post(`/payments/${payment.id}/retry`, {}, { headers: { "Idempotency-Key": crypto.randomUUID() } });
      toast(`Retry ${data.status.toLowerCase()}`);
      window.location.assign(`/transactions/${data.id}`);
    } catch (reason) {
      toast(errorMessage(reason), "error");
    } finally {
      setBusy(false);
    }
  }

  async function refund(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await api.post(`/payments/${payment.id}/refund`, { amount: Number(refundAmount).toFixed(2) }, { headers: { "Idempotency-Key": crypto.randomUUID() } });
      toast("Refund simulated successfully");
      setRefundAmount("");
    } catch (reason) {
      toast(errorMessage(reason), "error");
    } finally {
      setBusy(false);
    }
  }

  function copyId() {
    navigator.clipboard.writeText(payment.id).then(() => toast("Transaction ID copied")).catch(() => toast("Clipboard permission unavailable", "error"));
  }

  return <div className="page-stack">
    <Link to="/transactions" className="back-link"><ArrowLeft size={15} /> Back to transactions</Link>
    <section className="page-heading-row detail-heading"><div><span className="eyebrow">TRANSACTION DETAILS</span><div className="detail-title"><h1>{payment.description || "Payment"}</h1><StatusBadge status={payment.status} /></div><button className="id-copy" onClick={copyId}><span>{payment.id}</span><Copy size={14} /></button></div><div className="detail-actions">{payment.status === "FAILED" && <button className="button button-secondary" disabled={busy} onClick={retry}><RefreshCw size={15} /> Retry payment</button>}</div></section>
    <div className="detail-grid">
      <section className="panel detail-main-panel">
        <div className="panel-heading"><div><h2>Payment summary</h2><p>Simulated transaction details</p></div><span className="test-tag"><ShieldCheck size={13} /> SIMULATED</span></div>
        <div className="detail-amount">{money(payment.amount, payment.currency)}<span>{payment.currency}</span></div>
        <div className="detail-facts"><div><span>Payment ID</span><strong className="mono-text">{payment.id}</strong></div><div><span>Status</span><StatusBadge status={payment.status} /></div><div><span>Attempt</span><strong>#{payment.attempt_number}</strong></div><div><span>Created</span><strong>{new Date(payment.created_at).toLocaleString()}</strong></div><div><span>Last updated</span><strong>{new Date(payment.updated_at).toLocaleString()}</strong></div><div><span>Parent attempt</span><strong>{payment.parent_payment_id || "—"}</strong></div></div>
      </section>
      <section className="panel timeline-panel">
        <div className="panel-heading"><div><h2>Activity timeline</h2><p>Auditable state transitions</p></div><Clock3 size={17} className="panel-muted-icon" /></div>
        {audit.length ? <div className="timeline">{audit.map((entry) => <div className="timeline-item" key={entry.id}><span className={`timeline-marker ${entry.new_status.toLowerCase()}`}><CheckCircle2 size={13} /></span><div><strong>{entry.previous_status ? `${entry.previous_status} → ${entry.new_status}` : entry.new_status}</strong><p>{entry.details}</p><small>{new Date(entry.created_at).toLocaleString()}</small></div></div>)}</div> : <div className="empty-inline">No audit entries yet.</div>}
      </section>
    </div>
    {payment.status === "SUCCESS" && <section className="panel refund-action-panel"><div className="panel-heading"><div><h2>Simulate a refund</h2><p>Refund the full amount or enter a partial amount.</p></div><RefreshCw size={17} className="panel-muted-icon" /></div><form className="refund-inline-form" onSubmit={refund}><label htmlFor="refund-amount">Refund amount ({payment.currency})</label><div><input id="refund-amount" type="number" min="0.01" max={payment.amount} step="0.01" placeholder="0.00" value={refundAmount} onChange={(event) => setRefundAmount(event.target.value)} required /><button className="button button-secondary" disabled={busy || !refundAmount}>Submit refund</button></div><small>Refund total is validated against successful prior refunds.</small></form></section>}
  </div>;
}
