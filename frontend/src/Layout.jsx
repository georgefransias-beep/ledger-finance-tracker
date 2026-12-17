import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "./auth.jsx";
import { useShell } from "./shell.jsx";
import { api, ApiError } from "./api.js";
import { TransactionForm, BudgetForm } from "./forms.jsx";
import { Toast } from "./ui.jsx";

const NAV = [
  { to: "/", label: "Overview", icon: "◎", end: true },
  { to: "/transactions", label: "Transactions", icon: "⇄" },
  { to: "/statistics", label: "Statistics", icon: "◔" },
  { to: "/budgets", label: "Budgets", icon: "◫" }
];

export default function Layout() {
  const { user, logout } = useAuth();
  const shell = useShell();
  const navigate = useNavigate();

  const signOut = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const restoreSample = async () => {
    try {
      await api.resetDemo();
      shell.refresh();
      shell.notify("Sample data restored");
    } catch (err) {
      shell.notify(err instanceof ApiError ? err.message : "Could not restore sample data.");
    }
  };

  return (
    <div className="app">
      <aside className="sidebar" aria-label="Main navigation">
        <div className="brand"><span className="brand-mark">L</span> Ledger</div>
        <nav className="nav-list">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className="nav-btn">
              <span className="nav-icon" aria-hidden="true">{n.icon}</span>{n.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <NavLink to="/settings" className="nav-btn">
            <span className="nav-icon" aria-hidden="true">⚙</span>Settings
          </NavLink>
          <div className="sidebar-foot">
            <div className="user-name">{user?.name}</div>
            <div className="user-role">{user?.email}</div>
            <button className="link-btn" onClick={restoreSample}>Restore sample data</button>
            <button className="link-btn" onClick={signOut}>Sign out</button>
          </div>
        </div>
      </aside>

      <main>
        <div className="topbar">
          <div className="topbar-actions">
            <span className="secure">● Saved to your account</span>
            <button className="btn btn-primary" onClick={() => shell.openTransaction("EXPENSE")}>＋ Add transaction</button>
          </div>
        </div>
        <Outlet />
      </main>

      <div className="mobile-signout">
        <button className="link-btn" onClick={signOut}>
          Sign out
        </button>
      </div>

      {shell.form?.kind === "tx" && (
        <TransactionForm key={`tx-${shell.form.item?.id ?? "new"}-${shell.form.type}`}
          type={shell.form.type} item={shell.form.item} onClose={shell.closeForm} />
      )}
      {shell.form?.kind === "budget" && (
        <BudgetForm key={`budget-${shell.form.item?.id ?? "new"}-${shell.form.category ?? ""}`}
          item={shell.form.item} category={shell.form.category} onClose={shell.closeForm} />
      )}
      <Toast message={shell.toastMsg} />
    </div>
  );
}
