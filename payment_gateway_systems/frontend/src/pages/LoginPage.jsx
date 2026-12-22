import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowRight, Command, LoaderCircle, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { errorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const { user, signIn, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/" replace />;

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "register") await register(email, password);
      else await signIn(email, password);
      navigate("/");
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-decoration"><div className="auth-orb orb-one" /><div className="auth-orb orb-two" /><div className="auth-grid" /></div>
      <div className="auth-brand"><div className="brand-mark"><Command size={19} strokeWidth={2.6} /></div><span>payflow<span className="brand-dot">.</span></span><span className="auth-brand-label">SIMULATION PLATFORM</span></div>
      <section className="auth-card">
        <div className="auth-icon"><ShieldCheck size={22} /></div>
        <span className="eyebrow">PAYMENT OPERATIONS</span>
        <h1>{mode === "login" ? "Welcome back" : "Create your account"}</h1>
        <p className="auth-subtitle">{mode === "login" ? "Sign in to your sandbox workspace." : "Start exploring payment flows in a safe sandbox."}</p>
        <div className="auth-tabs">
          <button className={mode === "login" ? "selected" : ""} onClick={() => { setMode("login"); setError(""); }}>Sign in</button>
          <button className={mode === "register" ? "selected" : ""} onClick={() => { setMode("register"); setError(""); }}>Create account</button>
        </div>
        {error && <div className="form-error" role="alert">{error}</div>}
        <form onSubmit={submit} className="form-stack">
          <label className="field-label" htmlFor="email">Email address</label>
          <div className="input-wrap"><Mail size={17} /><input id="email" type="email" autoComplete="email" placeholder="you@company.com" value={email} onChange={(event) => setEmail(event.target.value)} required /></div>
          <label className="field-label" htmlFor="password">Password</label>
          <div className="input-wrap"><LockKeyhole size={17} /><input id="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} placeholder="At least 10 characters" value={password} onChange={(event) => setPassword(event.target.value)} minLength={mode === "register" ? 10 : 1} required /></div>
          <button className="button button-primary auth-submit" disabled={busy}>{busy ? <LoaderCircle className="spin" size={17} /> : <>{mode === "login" ? "Sign in to dashboard" : "Create account"}<ArrowRight size={17} /></>}</button>
        </form>
        <div className="auth-safe"><LockKeyhole size={14} /> Your credentials are encrypted and securely stored.</div>
      </section>
      <div className="auth-disclaimer">Simulation environment · No real payment credentials accepted</div>
    </div>
  );
}
