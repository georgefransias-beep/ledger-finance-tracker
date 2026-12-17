import { useEffect, useMemo, useState } from "react";
import { api } from "../api.js";
import { useShell } from "../shell.jsx";
import { BarChart, ChartLegend, LineChart, PeriodTabs, ProgressBar, Empty } from "../ui.jsx";
import { PERIOD_LABELS, colorFor, fmtDate, fmtRange, money, signedMoney } from "../format.js";

const PERIOD_OPTIONS = [
  ["daily", "Today"],
  ["weekly", "7 days"],
  ["monthly", "Month"],
  ["yearly", "Year"],
  ["all", "All"]
];

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function parseLocalDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function median(nums) {
  if (!nums.length) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

export default function Statistics() {
  const shell = useShell();
  const [period, setPeriod] = useState("monthly");
  const [advanced, setAdvanced] = useState(false);
  const [summary, setSummary] = useState(null);
  const [transactions, setTransactions] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.summary(period), api.listTransactions({ period })])
      .then(([sum, list]) => {
        if (!cancelled) {
          setSummary(sum);
          setTransactions(list);
          setError("");
        }
      })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [period, shell.version]);

  const trendSeries = useMemo(() => {
    if (!summary?.series) return [];
    return summary.series.map((s) => ({
      label: s.label,
      fullLabel: s.from && s.to ? `${s.label} (${fmtRange(s.from, s.to)})` : s.label,
      income: s.income,
      expense: s.expense,
      net: s.income - s.expense
    }));
  }, [summary]);

  const analytics = useMemo(() => {
    const list = transactions || [];
    const expenses = list.filter((t) => t.type === "EXPENSE");
    const incomes = list.filter((t) => t.type === "INCOME");

    const daySpend = new Map();
    const dayNet = new Map();
    const weekdaySpend = WEEKDAYS.map((label) => ({ label, amount: 0, count: 0 }));

    for (const t of list) {
      const delta = t.type === "INCOME" ? t.amount : -t.amount;
      dayNet.set(t.txDate, (dayNet.get(t.txDate) || 0) + delta);
      if (t.type === "EXPENSE") {
        daySpend.set(t.txDate, (daySpend.get(t.txDate) || 0) + t.amount);
        const jsDay = parseLocalDate(t.txDate).getDay(); // 0=Sun..6=Sat
        const idx = jsDay === 0 ? 6 : jsDay - 1;
        weekdaySpend[idx].amount += t.amount;
        weekdaySpend[idx].count += 1;
      }
    }

    const activeDays = new Set(list.map((t) => t.txDate)).size;
    const sortedDates = [...dayNet.keys()].sort();
    let running = 0;
    const cumulativeSeries = sortedDates.map((date) => {
      running += dayNet.get(date);
      return {
        label: fmtDate(date).slice(0, 6),
        fullLabel: fmtDate(date),
        balance: running
      };
    });

    let peakDay = null;
    for (const [date, amount] of daySpend.entries()) {
      if (!peakDay || amount > peakDay.amount) peakDay = { date, amount };
    }

    const topExpenses = [...expenses].sort((a, b) => b.amount - a.amount).slice(0, 3);
    const topIncome = incomes.length ? incomes.reduce((best, t) => (t.amount > best.amount ? t : best), incomes[0]) : null;
    const medianExpense = median(expenses.map((t) => t.amount));
    const avgExpense = expenses.length ? Math.round(expenses.reduce((s, t) => s + t.amount, 0) / expenses.length) : 0;

    return {
      activeDays,
      expenseCount: expenses.length,
      incomeCount: incomes.length,
      cumulativeSeries,
      weekdaySpend,
      peakDay,
      topExpenses,
      topIncome,
      medianExpense,
      avgExpense
    };
  }, [transactions]);

  if (error) return <div className="card error">{error}</div>;
  if (!summary || !transactions) return <div className="empty">Loading statistics…</div>;

  const rate = summary.income > 0 ? Math.round(((summary.income - summary.expense) / summary.income) * 100) : null;
  const volume = summary.income + summary.expense;
  const dailyAvgSpend = analytics.activeDays > 0 ? Math.round(summary.expense / analytics.activeDays) : 0;
  const incomeShare = volume > 0 ? Math.round((summary.income / volume) * 100) : 50;
  const ratio = summary.expense > 0 ? (summary.income / summary.expense).toFixed(2) : summary.income > 0 ? "∞" : "0.00";
  const top3Spend = summary.categories.slice(0, 3).reduce((s, c) => s + c.amount, 0);
  const top3Share = summary.expense > 0 ? Math.round((top3Spend / summary.expense) * 100) : 0;
  const maxWeekday = Math.max(1, ...analytics.weekdaySpend.map((w) => w.amount));

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Statistics</h1>
          <p>{PERIOD_LABELS[period]} · {fmtRange(summary.from, summary.to)}</p>
        </div>
        <div className="head-actions">
          <button
            type="button"
            className={`btn btn-sm ${advanced ? "btn-primary" : "btn-ghost"}`}
            aria-pressed={advanced}
            onClick={() => setAdvanced((v) => !v)}
          >
            {advanced ? "✦ Advanced mode: On" : "✦ Advanced mode"}
          </button>
          <PeriodTabs label="Statistics period" value={period} onChange={setPeriod} options={PERIOD_OPTIONS} />
        </div>
      </div>

      <div className="grid stats">
        <div className="card stat">
          <div className="stat-label">Savings rate</div>
          <div className={`stat-value ${rate !== null && rate < 0 ? "neg" : "in"}`}>
            {rate === null ? "—" : `${rate}%`}
          </div>
          <div className="stat-sub">Net flow {signedMoney(summary.net)}</div>
        </div>
        <div className="card stat">
          <div className="stat-label">Total volume</div>
          <div className="stat-value">{money(volume)}</div>
          <div className="stat-sub">
            {transactions.length} entr{transactions.length === 1 ? "y" : "ies"} ({analytics.incomeCount} in · {analytics.expenseCount} out)
          </div>
        </div>
        <div className="card stat">
          <div className="stat-label">Daily avg spend</div>
          <div className="stat-value out">{money(dailyAvgSpend)}</div>
          <div className="stat-sub">Across {analytics.activeDays} active day{analytics.activeDays === 1 ? "" : "s"}</div>
        </div>
      </div>

      <div className="grid two-col">
        <div className="card">
          <div className="card-head">
            <div>
              <h2>Income vs expenses</h2>
              <p>Grouped bar chart by period</p>
            </div>
            <ChartLegend />
          </div>
          <BarChart series={summary.series} />
        </div>

        <div className="card">
          <div className="card-head">
            <div>
              <h2>Cash flow trend</h2>
              <p>Income, expenses, and net line chart</p>
            </div>
            <div className="legend">
              <span className="l-in">Income</span>
              <span className="l-out">Expenses</span>
              <span className="l-net">Net</span>
            </div>
          </div>
          <LineChart
            data={trendSeries}
            lines={[
              { key: "income", label: "Income", color: "var(--income)" },
              { key: "expense", label: "Expenses", color: "var(--expense)" },
              { key: "net", label: "Net", color: "var(--accent)", dashed: true }
            ]}
          />
        </div>
      </div>

      <div className="grid two-col section-gap">
        <div className="card">
          <div className="card-head">
            <div>
              <h2>Expenses by category</h2>
              <p>{summary.categories.length ? `${summary.categories.length} active categories` : "No expenses in this period"}</p>
            </div>
          </div>
          {summary.categories.length === 0 ? (
            <Empty title="No category data">Expenses recorded in this period will appear here.</Empty>
          ) : summary.categories.map((c) => {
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
                  tip={<><span>{c.category}</span><strong className="num">{money(c.amount)} · {Math.round(share)}%</strong></>} />
              </div>
            );
          })}
        </div>

        <div className="card">
          <div className="card-head">
            <div>
              <h2>Flow split & top entries</h2>
              <p>Income vs expense share and biggest items</p>
            </div>
          </div>
          <div className="ratio-wrap">
            <div className="ratio-labels">
              <span className="in num">Income {incomeShare}% ({money(summary.income)})</span>
              <span className="out num">Expense {100 - incomeShare}% ({money(summary.expense)})</span>
            </div>
            <div className="ratio-bar" role="img" aria-label={`Income ${incomeShare} percent, Expense ${100 - incomeShare} percent`}>
              <div className="ratio-in" style={{ width: `${incomeShare}%` }} />
              <div className="ratio-out" style={{ width: `${100 - incomeShare}%` }} />
            </div>
          </div>

          <div className="tx-highlights section-gap">
            <div className="tx-hl-row">
              <span className="muted">Top income</span>
              {analytics.topIncome ? (
                <div className="tx-hl-val">
                  <strong className="in num">{money(analytics.topIncome.amount)}</strong>
                  <span className="muted">{analytics.topIncome.title}</span>
                </div>
              ) : <span className="muted">—</span>}
            </div>
            {analytics.topExpenses.map((t, idx) => (
              <div className="tx-hl-row" key={t.id}>
                <span className="muted">#{idx + 1} Expense</span>
                <div className="tx-hl-val">
                  <strong className="out num">{money(t.amount)}</strong>
                  <span className="muted">{t.title} · {t.category}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {advanced && (
        <div className="adv-section section-gap">
          <div className="adv-banner">
            <strong>Advanced analytics</strong>
            <span className="muted">Cumulative trajectory, weekday patterns, and distribution metrics</span>
          </div>

          <div className="grid adv-stats">
            <div className="card stat">
              <div className="stat-label">Median expense</div>
              <div className="stat-value">{money(analytics.medianExpense)}</div>
              <div className="stat-sub">Avg expense: {money(analytics.avgExpense)}</div>
            </div>
            <div className="card stat">
              <div className="stat-label">Income / expense ratio</div>
              <div className="stat-value">{ratio}×</div>
              <div className="stat-sub">{Number(ratio) >= 1 || ratio === "∞" ? "Surplus flow" : "Deficit flow"}</div>
            </div>
            <div className="card stat">
              <div className="stat-label">Top-3 concentration</div>
              <div className="stat-value">{top3Share}%</div>
              <div className="stat-sub">Of spending in top 3 categories</div>
            </div>
            <div className="card stat">
              <div className="stat-label">Peak spending day</div>
              <div className="stat-value out">{analytics.peakDay ? money(analytics.peakDay.amount) : "—"}</div>
              <div className="stat-sub">{analytics.peakDay ? fmtDate(analytics.peakDay.date) : "No expenses"}</div>
            </div>
          </div>

          <div className="grid two-col section-gap">
            <div className="card">
              <div className="card-head">
                <div>
                  <h2>Cumulative net balance</h2>
                  <p>Running cash flow across active dates</p>
                </div>
              </div>
              <LineChart
                data={analytics.cumulativeSeries}
                lines={[{ key: "balance", label: "Cumulative", color: "var(--accent)", fillArea: true }]}
              />
            </div>

            <div className="card">
              <div className="card-head">
                <div>
                  <h2>Spending by day of week</h2>
                  <p>Total expense and entry count per weekday</p>
                </div>
              </div>
              <div className="weekday-chart">
                {analytics.weekdaySpend.map((w) => (
                  <div className="wd-col" key={w.label} title={`${w.label}: ${money(w.amount)} (${w.count} entries)`}>
                    <div className="wd-amount muted num">{w.amount > 0 ? money(w.amount).replace("Rp ", "") : "0"}</div>
                    <div className="wd-track">
                      <div className="wd-bar" style={{ height: `${Math.max(w.amount ? 6 : 0, (w.amount / maxWeekday) * 100)}%` }} />
                    </div>
                    <div className="wd-label">{w.label}</div>
                    <div className="wd-count muted">{w.count}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
