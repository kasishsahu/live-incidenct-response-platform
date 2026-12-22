import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowLeftRight,
  ChevronDown,
  CircleDollarSign,
  Command,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Webhook,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const links = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/payments/new", label: "Create payment", icon: CreditCard },
  { to: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { to: "/refunds", label: "Refunds", icon: CircleDollarSign },
  { to: "/webhooks", label: "Webhooks", icon: Webhook },
];

export default function AppShell() {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const current = [...links, { to: "/admin", label: "Admin", icon: ShieldCheck }].find(
    (link) => link.to === location.pathname,
  );

  function logout() {
    signOut();
    navigate("/login");
  }

  return (
    <div className="app-shell">
      {menuOpen && <button className="mobile-backdrop" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><Command size={19} strokeWidth={2.6} /></div>
          <span>payflow<span className="brand-dot">.</span></span>
          <button className="icon-button mobile-close" onClick={() => setMenuOpen(false)} aria-label="Close navigation"><X size={19} /></button>
        </div>
        <div className="workspace-switcher">
          <div className="workspace-avatar">S</div>
          <div className="workspace-copy"><strong>Sandbox workspace</strong><small>Test environment</small></div>
          <ChevronDown size={15} />
        </div>
        <div className="nav-label">WORKSPACE</div>
        <nav className="side-nav">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} onClick={() => setMenuOpen(false)} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
              {to === "/webhooks" && <span className="nav-count">LIVE</span>}
            </NavLink>
          ))}
        </nav>
        {user?.role === "ADMIN" && (
          <>
            <div className="nav-label nav-label-spaced">OPERATIONS</div>
            <nav className="side-nav">
              <NavLink to="/admin" onClick={() => setMenuOpen(false)} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
                <ShieldCheck size={18} strokeWidth={1.8} /><span>Admin console</span>
              </NavLink>
            </nav>
          </>
        )}
        <div className="sidebar-bottom">
          <div className="sandbox-note"><span className="pulse-dot" /> Simulation mode <small>No real money is processed</small></div>
          <button className="profile-button" onClick={logout}>
            <div className="profile-avatar">{user?.email?.[0]?.toUpperCase() || "U"}</div>
            <div className="profile-copy"><strong>{user?.email}</strong><small>{user?.role === "ADMIN" ? "Administrator" : "Merchant account"}</small></div>
            <LogOut size={16} />
          </button>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open navigation"><Menu size={20} /></button>
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><strong>{current?.label || "Payment details"}</strong></div>
          <div className="topbar-right">
            <span className="environment-pill"><span className="pulse-dot" /> Sandbox</span>
            <div className="topbar-divider" />
            <span className="user-initial">{user?.email?.[0]?.toUpperCase()}</span>
          </div>
        </header>
        <div className="page-content"><Outlet /></div>
        <footer className="app-footer"><span><Activity size={13} /> All systems operational</span><span>Payflow Simulation · API v1</span></footer>
      </main>
    </div>
  );
}
