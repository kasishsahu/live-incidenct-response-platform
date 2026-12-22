import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, CircleHelp, ShieldCheck, Sparkles } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import api, { errorMessage } from "../api/client";
import { useToast } from "../context/ToastContext";

export default function CreatePaymentPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ amount: "", currency: "USD", description: "", simulation_outcome: "success" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { data } = await api.post("/payments", {
        ...form,
        amount: Number(form.amount).toFixed(2),
        description: form.description.trim() || null,
      }, { headers: { "Idempotency-Key": crypto.randomUUID() } });
      toast(`Payment ${data.status.toLowerCase()} — ${data.id.slice(0, 8)}…`);
      navigate(`/transactions/${data.id}`);
    } catch (reason) {
      setError(errorMessage(reason));
      toast(errorMessage(reason), "error");
    } finally {
      setBusy(false);
    }
  }

  return <div className="page-stack narrow-page">
    <Link to="/" className="back-link"><ArrowLeft size={15} /> Back to overview</Link>
    <section className="page-heading"><span className="eyebrow">PAYMENT SIMULATOR</span><h1>Create payment</h1><p className="muted">Run a simulated transaction through the payment lifecycle.</p></section>
    <div className="notice-banner"><div className="notice-symbol"><ShieldCheck size={17} /></div><div><strong>Simulation only</strong><span>This does not charge a card or move funds. Never enter real card details.</span></div><span className="notice-tag">SAFE</span></div>
    <form className="panel payment-form" onSubmit={submit}>
      <div className="form-section-title"><div className="section-number">01</div><div><h2>Payment details</h2><p>Set the transaction amount and currency.</p></div></div>
      {error && <div className="form-error" role="alert">{error}</div>}
      <div className="form-row amount-row">
        <div className="form-field"><label htmlFor="amount">Amount <span className="required">*</span></label><div className="amount-input"><span>{form.currency === "EUR" ? "€" : form.currency === "GBP" ? "£" : "$"}</span><input id="amount" type="number" min="0.01" max="9999999999.99" step="0.01" placeholder="0.00" value={form.amount} onChange={(event) => update("amount", event.target.value)} required /></div><small>Minimum 0.01 · Maximum 9,999,999,999.99</small></div>
        <div className="form-field"><label htmlFor="currency">Currency</label><select id="currency" value={form.currency} onChange={(event) => update("currency", event.target.value)}><option value="USD">USD — US Dollar</option><option value="EUR">EUR — Euro</option><option value="GBP">GBP — Pound Sterling</option><option value="CAD">CAD — Canadian Dollar</option><option value="AUD">AUD — Australian Dollar</option><option value="JPY">JPY — Japanese Yen</option></select><small>Use an ISO 4217 currency code.</small></div>
      </div>
      <div className="form-field"><label htmlFor="description">Description <span className="optional">Optional</span></label><input id="description" type="text" maxLength="255" placeholder="e.g. Order #1042" value={form.description} onChange={(event) => update("description", event.target.value)} /><small>Internal reference to help identify this payment.</small></div>
      <div className="form-divider" />
      <div className="form-section-title"><div className="section-number">02</div><div><h2>Simulation outcome</h2><p>Choose the response returned by the mock provider.</p></div></div>
      <div className="outcome-options">
        <button type="button" className={`outcome-option ${form.simulation_outcome === "success" ? "selected" : ""}`} onClick={() => update("simulation_outcome", "success")}><span className="outcome-radio">{form.simulation_outcome === "success" && <span />}</span><span className="outcome-icon success"><Check size={17} /></span><span className="outcome-copy"><strong>Successful</strong><small>Simulate provider approval</small></span><span className="outcome-indicator">APPROVE</span></button>
        <button type="button" className={`outcome-option ${form.simulation_outcome === "failure" ? "selected failure-selected" : ""}`} onClick={() => update("simulation_outcome", "failure")}><span className="outcome-radio">{form.simulation_outcome === "failure" && <span />}</span><span className="outcome-icon fail"><CircleHelp size={17} /></span><span className="outcome-copy"><strong>Failed</strong><small>Simulate a declined transaction</small></span><span className="outcome-indicator fail-label">DECLINE</span></button>
      </div>
      <div className="form-footer"><span><Sparkles size={15} /> Idempotency protection is applied automatically.</span><button className="button button-primary" type="submit" disabled={busy || !form.amount}>{busy ? "Processing…" : <>Process payment <ArrowRight size={16} /></>}</button></div>
    </form>
  </div>;
}
