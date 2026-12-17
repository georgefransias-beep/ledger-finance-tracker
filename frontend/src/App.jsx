import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth.jsx";
import { ShellProvider } from "./shell.jsx";
import Layout from "./Layout.jsx";
import AuthPage from "./pages/AuthPage.jsx";
import Overview from "./pages/Overview.jsx";
import Transactions from "./pages/Transactions.jsx";
import Statistics from "./pages/Statistics.jsx";
import Budgets from "./pages/Budgets.jsx";
import Settings from "./pages/Settings.jsx";

function RequireAuth({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return <div className="boot">Loading your ledger…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  const { user, ready } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={ready && user ? <Navigate to="/" replace /> : <AuthPage mode="login" />} />
      <Route path="/register" element={ready && user ? <Navigate to="/" replace /> : <AuthPage mode="register" />} />
      <Route element={<RequireAuth><ShellProvider><Layout /></ShellProvider></RequireAuth>}>
        <Route index element={<Overview />} />
        <Route path="transactions" element={<Transactions />} />
        <Route path="statistics" element={<Statistics />} />
        <Route path="budgets" element={<Budgets />} />
        <Route path="settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
