import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../api.js";
import { useShell } from "../shell.jsx";
import { money, fmtRange, budgetName, colorFor, PERIOD_LABELS } from "../format.js";
import { BarChart, ChartLegend, PeriodTabs, ProgressBar, Empty, statusFor } from "../ui.jsx";
import { TransactionRow } from "./Transactions.jsx";

const PERIODS = [["daily", "Daily"], ["weekly", "Weekly"], ["monthly", "Monthly"], ["yearly", "Yearly"]];

export default function Overview() {
  const shell = useShell();
  const [period, setPeriod] = useState("monthly");
  const [summary, setSummary] = useState(null);
  const [budgets, setBudgets] = useState([]);
  const [recent, setRecent] = useState(null);
  const [showRecent, setShowRecent] = useState(false);
  const popupRef = useRef(null);
  const [error, setError] = useState("");

  // Close the latest-transactions popup when clicking elsewhere.
  useEffect(() => {
    if (!showRecent) return;
    const onDown = (e) => {
      if (popupRef.current && !popupRef.current.contains(e.target)) setShowRecent(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [showRecent]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.summary(period), api.listBudgets(), api.listTransactions({ period: "all" })])
      .then(([s, b, t]) => {
        if (cancelled) return;
        setSummary(s);
        setBudgets(b);
        setRecent(t.slice(0, 5));
        setError("");
      })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [period, shell.version]);

  const remove = async (t) => {
    if (!window.confirm(`Delete “${t.title}”? This cannot be undone.`)) return;
    try {
      await api.deleteTransaction(t.id);
      shell.refresh();
      shell.notify("Transaction deleted");
    } catch (err) {
      shell.notify(err instanceof ApiError ? err.message : "Could not delete.");
    }
  };

  if (error) return <div className="card error form-error">{error}</div>;
  if (!summary) return <div className="empty">Loading your overview…</div>;

  const net = summary.net;
  const rate = summary.income ? Math.round((net / summary.income) * 100) : 0;
  const totalLimit = budgets.reduce((a, b) => a + b.monthlyLimit, 0);
  const totalSpent = budgets.reduce((a, b) => a + b.spent, 0);
  const totalPct = totalLimit ? Math.round((totalSpent / totalLimit) * 100) : 0;
  const monthName = new Date().toLocaleDateString("en-GB", { month: "long", year: "numeric" });

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Your overview</h1>
          <p>A clear picture of your money, one step at a time.</p>
        </div>
        <PeriodTabs label="Overview period" value={period} onChange={setPeriod} options={PERIODS} />
      </div>

      <div className="grid stats">
        <div className="card">
          <div className="stat-label">Income · {PERIOD_LABELS[period]}</div>
          <div className="stat-value num">{money(summary.income)}</div>
          <div className="stat-sub up">{summary.entries} entries in this period</div>
        </div>
        <div className="card">
          <div className="stat-label">Expenses · {PERIOD_LABELS[period]}</div>
          <div className="stat-value num">{money(summary.expense)}</div>
          <div className={`stat-sub ${net >= 0 ? "" : "down"}`}>
            {net >= 0 ? "You saved" : "Over by"}{" "}
            <strong className="money-highlight num">{money(net)}</strong> this period
          </div>
        </div>
        <div className="card stat-balance">
          <div className="stat-label">Savings</div>
          <div className="stat-value num">{money(summary.moneyLeft)}</div>
          <div className="stat-sub balance-popup-wrap" ref={popupRef}>
            <button className="balance-popup-trigger" aria-expanded={showRecent}
              onClick={() => setShowRecent((v) => !v)}>
              Latest transactions <span aria-hidden="true">▾</span>
            </button>
            {showRecent && (
              <div className="balance-popup" role="menu">
                {recent && recent.length ? recent.map((t) => (
                  <div className="popup-row" key={t.id}>
                    <span className="popup-title">{t.title}</span>
                    <span className={`num ${t.type === "INCOME" ? "in" : "out"}`}>
                      {t.type === "INCOME" ? "+" : "−"} {money(t.amount)}
                    </span>
                  </div>
                )) : <div className="popup-empty">No transactions yet</div>}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid two-col">
        <div className="stack">
          <div className="card">
            <div className="card-head">
              <div>
                <h2>Cash flow</h2>
                <p>{fmtRange(summary.from, summary.to)}</p>
              </div>
              <ChartLegend />
            </div>
            <BarChart series={summary.series} />
          </div>

          <div className="card">
            <div className="card-head">
              <div><h2>Recent transactions</h2></div>
              <Link className="btn btn-ghost btn-sm" to="/transactions">See all →</Link>
            </div>
            {recent && recent.length === 0 && <Empty title="Nothing recorded yet">Add your first income or expense.</Empty>}
            {recent && recent.length > 0 && (
              <div className="tx-items">
                {recent.map((t) => (
                  <TransactionRow key={t.id} t={t}
                    onEdit={(item) => shell.openTransaction(item.type, item)} onDelete={remove} />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head">
              <div>
                <h2>Expenses by category</h2>
                <p>{summary.categories.length
                  ? `${rate}% of income kept · ${summary.categories.length} categories`
                  : "No expenses in this period"}</p>
              </div>
            </div>
            {summary.categories.length === 0 && (
              <Empty title="Nothing to show">Expenses in this period are grouped here.</Empty>
            )}
            {summary.categories.map((c) => {
              const share = summary.expense ? (c.amount / summary.expense) * 100 : 0;
              return (
                <div className="progress-item" key={c.category}>
                  <div className="progress-top">
                    <span className="cat-name">
                      <span className="dot" style={{ background: colorFor(c.category) }} />{c.category}
                    </span>
                    <span className="muted num">{money(c.amount)} · {Math.round(share)}%</span>
                  </div>
                  <ProgressBar percent={share} color={colorFor(c.category)}
                    tip={<><span>{c.category} · Share of spending</span>
                      <strong className="num">{money(c.amount)} · {Math.round(share)}%</strong></>} />
                </div>
              );
            })}
          </div>

          <div className="card">
            <div className="card-head">
              <div><h2>Budget snapshot</h2><p>{monthName} · {totalPct}% used overall</p></div>
              <Link className="btn btn-ghost btn-sm" to="/budgets">Manage →</Link>
            </div>
            {budgets.length === 0 ? (
              <Empty title="No budgets yet">Set a monthly limit to see your progress here.</Empty>
            ) : budgets.slice(0, 3).map((b) => (
              <div className="progress-item" key={b.id}>
                <div className="progress-top">
                  <span className="strong">{budgetName(b)}</span>
                  <span className="muted num">{money(b.spent)} / {money(b.monthlyLimit)}</span>
                </div>
                <ProgressBar percent={b.percentUsed} tone={statusFor(b.percentUsed)}
                  tip={<><span>{budgetName(b)} · Monthly budget</span>
                    <strong className="num">{money(b.spent)} of {money(b.monthlyLimit)} · {b.percentUsed}%</strong></>} />
              </div>
            ))}
            {budgets.length > 3 && <Link className="budget-more" to="/budgets">+ {budgets.length - 3} more budgets →</Link>}
          </div>
        </div>
      </div>
    </section>
  );
}
