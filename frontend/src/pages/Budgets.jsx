import { useEffect, useMemo, useState } from "react";
import { api, ApiError } from "../api.js";
import { useShell } from "../shell.jsx";
import { money, CATEGORIES, budgetName, colorFor } from "../format.js";
import { CategoryDot, ProgressBar, STATUS_TEXT, statusFor, Empty, PencilIcon, TrashIcon } from "../ui.jsx";

export default function Budgets() {
  const shell = useShell();
  const [budgets, setBudgets] = useState(null);
  const [sort, setSort] = useState("usage");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    api.listBudgets()
      .then((b) => { if (!cancelled) { setBudgets(b); setError(""); } })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [shell.version]);

  const remove = async (b) => {
    if (!window.confirm(`Remove the budget for ${budgetName(b)}?`)) return;
    try {
      await api.deleteBudget(b.id);
      shell.refresh();
      shell.notify("Budget removed");
    } catch (err) {
      shell.notify(err instanceof ApiError ? err.message : "Could not remove.");
    }
  };

  const list = budgets || [];
  const monthName = new Date().toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const totalLimit = list.reduce((a, b) => a + b.monthlyLimit, 0);
  const totalSpent = list.reduce((a, b) => a + b.spent, 0);
  const totalPct = totalLimit ? Math.round((totalSpent / totalLimit) * 100) : 0;
  const onTrack = list.filter((b) => b.percentUsed < 85).length;
  const over = list.filter((b) => b.percentUsed >= 100).length;
  const suggestions = CATEGORIES.EXPENSE.filter((c) => !list.some((b) => b.category === c));

  const today = new Date();
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const monthProgress = Math.round((today.getDate() / daysInMonth) * 100);
  const paceFor = (b) => b.percentUsed > monthProgress + 10 ? "ahead"
    : b.percentUsed < monthProgress - 10 ? "behind" : "ok";
  const PACE_TEXT = { ahead: "Ahead of pace", behind: "Behind pace", ok: "On pace" };

  const sorted = useMemo(() => {
    const copy = [...list];
    if (sort === "usage") return copy.sort((a, b) => b.percentUsed - a.percentUsed);
    if (sort === "limit") return copy.sort((a, b) => b.monthlyLimit - a.monthlyLimit);
    return copy.sort((a, b) => budgetName(a).localeCompare(budgetName(b)));
  }, [list, sort]);

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Budgets</h1>
          <p>Set monthly spending limits and stay on track.</p>
        </div>
        <button className="btn btn-primary" onClick={() => shell.openBudget()}>＋ Create budget</button>
      </div>

      {error && <div className="card error form-error">{error}</div>}
      {budgets === null && !error && <div className="empty">Loading budgets…</div>}

      {budgets && (
        <>
          <div className="card budget-hero">
            <div className="budget-hero-main">
              <div className="stat-label">Monthly overview · {monthName}</div>
              <div className="budget-hero-row">
                <span className="big num">{money(totalSpent)}</span>
                <span className="muted">spent of {money(totalLimit)} budgeted</span>
              </div>
              <ProgressBar percent={totalPct} tone={statusFor(totalPct)}
                tip={<><span>All budgets · Monthly overview</span>
                  <strong className="num">{money(totalSpent)} of {money(totalLimit)} · {totalPct}%</strong></>} />
              <div className="hero-caption">
                {totalLimit
                  ? totalSpent > totalLimit
                    ? <span className="out">Over by {money(totalSpent - totalLimit)}</span>
                    : <span className="in">{money(totalLimit - totalSpent)} left to spend</span>
                  : "Add a budget to start tracking this month."}
                <span>{monthProgress}% of the month elapsed</span>
              </div>
            </div>
            <div className="budget-metrics">
              <div><strong className="num">{list.length}</strong><span>Active budgets</span></div>
              <div><strong className="num in">{onTrack}</strong><span>On track</span></div>
              <div><strong className="num out">{over}</strong><span>Over budget</span></div>
            </div>
          </div>

          <div className="toolbar budget-toolbar">
            <span className="muted">{list.length} categor{list.length === 1 ? "y" : "ies"} tracked</span>
            <select className="compact" value={sort} aria-label="Sort budgets"
              onChange={(e) => setSort(e.target.value)}>
              <option value="usage">Highest usage first</option>
              <option value="limit">Largest limit first</option>
              <option value="category">Category A–Z</option>
            </select>
          </div>

          {budgets.length === 0 ? (
            <div className="card"><Empty title="No budgets yet">Pick a category below to create your first monthly limit.</Empty></div>
          ) : (
            <div className="budget-grid">
              {sorted.map((b) => {
                const tone = statusFor(b.percentUsed);
                const pace = paceFor(b);
                return (
                  <div className="card budget-card" key={b.id}>
                    <div className="budget-top">
                      <div className="budget-name"><CategoryDot category={b.category} /><h2>{budgetName(b)}</h2></div>
                      <span className={`pill ${tone}`}>{STATUS_TEXT[tone]}</span>
                    </div>
                    <div>
                      <div className="big num">{money(b.spent)}</div>
                      <div className="small">spent of {money(b.monthlyLimit)} · {b.percentUsed}% used</div>
                    </div>
                    <ProgressBar percent={b.percentUsed} tone={tone}
                      tip={<><span>{budgetName(b)} · Monthly budget</span>
                        <strong className="num">{money(b.spent)} of {money(b.monthlyLimit)} · {b.percentUsed}%</strong></>} />
                    <div className="budget-foot">
                      <span className="small num">{money(b.remaining)} remaining</span>
                      <span className={`pace pace-${pace}`}>{PACE_TEXT[pace]}</span>
                    </div>
                    <div className="budget-foot">
                      <span className="row-actions-inline">
                        <button className="btn btn-ghost btn-icon" onClick={() => shell.openBudget(b)} aria-label={`Edit ${budgetName(b)} budget`} title="Edit"><PencilIcon /></button>
                        <button className="btn btn-ghost btn-danger btn-icon" onClick={() => remove(b)} aria-label={`Remove ${budgetName(b)} budget`} title="Remove"><TrashIcon /></button>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {suggestions.length > 0 && (
            <div className="card section-gap">
              <div className="card-head">
                <div><h2>Quick add</h2><p>Categories without a monthly limit yet</p></div>
              </div>
              <div className="suggest-grid">
                {suggestions.slice(0, 8).map((c) => (
                  <button className="suggest-chip" key={c} onClick={() => shell.openBudget(null, c)}>
                    <span className="dot" style={{ background: colorFor(c) }} />
                    <span>{c}</span><span className="suggest-plus" aria-hidden="true">＋</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
