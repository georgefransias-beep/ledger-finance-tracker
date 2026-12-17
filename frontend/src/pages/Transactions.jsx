import { useEffect, useMemo, useState } from "react";
import { api, ApiError } from "../api.js";
import { useShell } from "../shell.jsx";
import { CategoryDot, PeriodTabs, ProgressBar, Empty, PencilIcon, TrashIcon, DownloadIcon } from "../ui.jsx";
import { CATEGORIES, colorFor, money, signedMoney, fmtDate, todayISO, toISO } from "../format.js";

export const PERIOD_OPTIONS = [["all", "All"], ["daily", "Daily"], ["weekly", "Weekly"], ["monthly", "Monthly"], ["yearly", "Yearly"]];

const SORT_OPTIONS = [
  ["date-desc", "Newest first"],
  ["date-asc", "Oldest first"],
  ["amount-desc", "Highest amount"],
  ["amount-asc", "Lowest amount"],
  ["title-asc", "Title (A–Z)"]
];

function yesterdayISO() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return toISO(d);
}

function formatGroupDate(iso) {
  if (iso === todayISO()) return `Today · ${fmtDate(iso)}`;
  if (iso === yesterdayISO()) return `Yesterday · ${fmtDate(iso)}`;
  return fmtDate(iso);
}

function sortTransactions(list, sort) {
  const copy = [...list];
  switch (sort) {
    case "date-asc":
      return copy.sort((a, b) => a.txDate.localeCompare(b.txDate) || a.id - b.id);
    case "amount-desc":
      return copy.sort((a, b) => b.amount - a.amount || b.txDate.localeCompare(a.txDate));
    case "amount-asc":
      return copy.sort((a, b) => a.amount - b.amount || b.txDate.localeCompare(a.txDate));
    case "title-asc":
      return copy.sort((a, b) => a.title.localeCompare(b.title));
    case "date-desc":
    default:
      return copy.sort((a, b) => b.txDate.localeCompare(a.txDate) || b.id - a.id);
  }
}

function groupByDate(list) {
  const groups = [];
  const byDate = new Map();
  for (const t of list) {
    let group = byDate.get(t.txDate);
    if (!group) {
      group = { date: t.txDate, items: [], net: 0 };
      byDate.set(t.txDate, group);
      groups.push(group);
    }
    group.items.push(t);
    group.net += t.type === "INCOME" ? t.amount : -t.amount;
  }
  return groups;
}

function escapeCsv(val) {
  const str = String(val ?? "");
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function exportTransactionsCsv(rows) {
  const header = ["Date", "Title", "Category", "Type", "Amount", "Note"];
  const lines = [
    header.join(","),
    ...rows.map((t) => [t.txDate, t.title, t.category, t.type, t.amount, t.note || ""].map(escapeCsv).join(","))
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `ledger-transactions-${todayISO()}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** One transaction row, shared by Overview and Transactions. */
export function TransactionRow({ t, onEdit, onDelete }) {
  const isIncome = t.type === "INCOME";
  return (
    <div className="tx-item">
      <div className="tx-item-left">
        <span className={`tx-dir ${isIncome ? "in" : "out"}`} aria-hidden="true">
          {isIncome ? "↙" : "↗"}
        </span>
        <div className="tx-item-body">
          <div className="tx-item-title-row">
            <span className="tx-item-title">{t.title}</span>
            <span className="cat-pill">
              <CategoryDot category={t.category} />
              <span>{t.category}</span>
            </span>
          </div>
          <div className="tx-item-meta">
            <span>{fmtDate(t.txDate)}</span>
            {t.note && <><span className="tx-sep">·</span><span className="tx-note">{t.note}</span></>}
          </div>
        </div>
      </div>
      <div className="tx-item-right">
        <div className={`tx-item-amount num ${isIncome ? "in" : "out"}`}>
          {isIncome ? "+" : "−"} {money(t.amount)}
        </div>
        <div className="tx-item-actions">
          <button className="btn btn-ghost btn-icon" onClick={() => onEdit(t)} aria-label={`Edit ${t.title}`} title="Edit"><PencilIcon /></button>
          <button className="btn btn-ghost btn-danger btn-icon" onClick={() => onDelete(t)} aria-label={`Delete ${t.title}`} title="Delete"><TrashIcon /></button>
        </div>
      </div>
    </div>
  );
}

export default function Transactions() {
  const shell = useShell();
  const [period, setPeriod] = useState("all");
  const [type, setType] = useState("all");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("date-desc");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");

  // Debounce the search box so the API is not called on every keystroke.
  useEffect(() => {
    const id = setTimeout(() => setQ(search.trim()), 250);
    return () => clearTimeout(id);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    api.listTransactions({ period, type, q })
      .then((list) => { if (!cancelled) { setItems(list); setError(""); } })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [period, type, q, shell.version]);

  const categoryOptions = useMemo(() => {
    if (type === "income") return CATEGORIES.INCOME;
    if (type === "expense") return CATEGORIES.EXPENSE;
    return [...new Set([...CATEGORIES.EXPENSE, ...CATEGORIES.INCOME])];
  }, [type]);

  const handleTypeChange = (nextType) => {
    setType(nextType);
    if (nextType === "income" && category !== "all" && !CATEGORIES.INCOME.includes(category)) setCategory("all");
    if (nextType === "expense" && category !== "all" && !CATEGORIES.EXPENSE.includes(category)) setCategory("all");
  };

  const visibleItems = useMemo(() => {
    if (!items) return null;
    const filtered = category === "all" ? items : items.filter((t) => t.category === category);
    return sortTransactions(filtered, sort);
  }, [items, category, sort]);

  const stats = useMemo(() => {
    const list = visibleItems || [];
    let income = 0;
    let expense = 0;
    let incomeCount = 0;
    let expenseCount = 0;
    let topExpense = null;
    let topIncome = null;
    const byCategory = new Map();

    for (const t of list) {
      if (t.type === "INCOME") {
        income += t.amount;
        incomeCount++;
        if (!topIncome || t.amount > topIncome.amount) topIncome = t;
      } else {
        expense += t.amount;
        expenseCount++;
        if (!topExpense || t.amount > topExpense.amount) topExpense = t;
      }
      const prev = byCategory.get(t.category) || { category: t.category, amount: 0, count: 0 };
      prev.amount += t.amount;
      prev.count += 1;
      byCategory.set(t.category, prev);
    }

    const categories = [...byCategory.values()].sort((a, b) => b.amount - a.amount);
    const totalVolume = income + expense;
    const avgTx = list.length ? Math.round(totalVolume / list.length) : 0;

    return { income, expense, net: income - expense, incomeCount, expenseCount, topExpense, topIncome, categories, totalVolume, avgTx };
  }, [visibleItems]);

  const isDateSorted = sort === "date-desc" || sort === "date-asc";
  const dateGroups = useMemo(
    () => (visibleItems && isDateSorted ? groupByDate(visibleItems) : []),
    [visibleItems, isDateSorted]
  );

  const hasFilters = period !== "all" || type !== "all" || category !== "all" || search !== "";
  const clearFilters = () => {
    setPeriod("all");
    setType("all");
    setCategory("all");
    setSearch("");
    setQ("");
  };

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

  const handleExport = () => {
    if (!visibleItems || visibleItems.length === 0) return;
    exportTransactionsCsv(visibleItems);
    shell.notify(`Exported ${visibleItems.length} transaction${visibleItems.length === 1 ? "" : "s"}`);
  };

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Transactions</h1>
          <p>Search, filter, group, and export every income and expense.</p>
        </div>
        <div className="head-actions">
          <button className="btn btn-ghost" onClick={handleExport} disabled={!visibleItems || visibleItems.length === 0}>
            <DownloadIcon /> Export CSV
          </button>
        </div>
      </div>

      <div className="grid stats tx-stats">
        <div className="card stat">
          <div className="stat-label">Net cash flow</div>
          <div className={`stat-value ${stats.net < 0 ? "neg" : stats.net > 0 ? "in" : ""}`}>
            {stats.net > 0 ? `+${money(stats.net)}` : signedMoney(stats.net)}
          </div>
          <div className="stat-sub">
            {visibleItems ? `${visibleItems.length} matching entr${visibleItems.length === 1 ? "y" : "ies"}` : "Loading…"}
          </div>
        </div>
        <div className="card stat">
          <div className="stat-label">Total income</div>
          <div className="stat-value in">{money(stats.income)}</div>
          <div className="stat-sub">{stats.incomeCount} income transaction{stats.incomeCount === 1 ? "" : "s"}</div>
        </div>
        <div className="card stat">
          <div className="stat-label">Total expenses</div>
          <div className="stat-value out">{money(stats.expense)}</div>
          <div className="stat-sub">{stats.expenseCount} expense transaction{stats.expenseCount === 1 ? "" : "s"}</div>
        </div>
      </div>

      <div className="tx-controls">
        <div className="toolbar">
          <div className="search">
            <input type="search" value={search} placeholder="Search by title, category or note"
              aria-label="Search transactions" onChange={(e) => setSearch(e.target.value)} />
            {search && (
              <button type="button" className="search-clear" onClick={() => { setSearch(""); setQ(""); }} aria-label="Clear search">
                ×
              </button>
            )}
          </div>
          <select className="compact" value={type} aria-label="Filter by type" onChange={(e) => handleTypeChange(e.target.value)}>
            <option value="all">All types</option>
            <option value="income">Income only</option>
            <option value="expense">Expenses only</option>
          </select>
          <select className="compact" value={category} aria-label="Filter by category" onChange={(e) => setCategory(e.target.value)}>
            <option value="all">All categories</option>
            {categoryOptions.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select className="compact" value={sort} aria-label="Sort transactions" onChange={(e) => setSort(e.target.value)}>
            {SORT_OPTIONS.map(([val, label]) => <option key={val} value={val}>{label}</option>)}
          </select>
        </div>
        <div className="tx-period-row">
          <PeriodTabs label="Transaction period" value={period} onChange={setPeriod} options={PERIOD_OPTIONS} />
          {hasFilters && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}>
              Reset filters
            </button>
          )}
        </div>
      </div>

      <div className="grid two-col tx-layout">
        <div className="card tx-list-card">
          {error && <div className="error form-error">{error}</div>}
          {visibleItems === null && !error && <div className="empty">Loading…</div>}
          {visibleItems && visibleItems.length === 0 && (
            <Empty title="No transactions match">
              {hasFilters ? "Try clearing or adjusting your filters, or add a new entry." : "Add your first income or expense to get started."}
            </Empty>
          )}

          {visibleItems && visibleItems.length > 0 && isDateSorted && (
            <div className="tx-groups">
              {dateGroups.map((group) => (
                <div className="tx-group" key={group.date}>
                  <div className="tx-group-head">
                    <span>{formatGroupDate(group.date)}</span>
                    <span className={`num ${group.net > 0 ? "in" : group.net < 0 ? "out" : "muted"}`}>
                      {group.net > 0 ? `+${money(group.net)}` : signedMoney(group.net)}
                    </span>
                  </div>
                  <div className="tx-items">
                    {group.items.map((t) => (
                      <TransactionRow key={t.id} t={t}
                        onEdit={(item) => shell.openTransaction(item.type, item)} onDelete={remove} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {visibleItems && visibleItems.length > 0 && !isDateSorted && (
            <div className="tx-items">
              {visibleItems.map((t) => (
                <TransactionRow key={t.id} t={t}
                  onEdit={(item) => shell.openTransaction(item.type, item)} onDelete={remove} />
              ))}
            </div>
          )}

          {visibleItems && visibleItems.length > 0 && (
            <div className="table-foot">
              <span>{visibleItems.length} transaction{visibleItems.length === 1 ? "" : "s"}</span>
              <span>
                Income <strong className="in num">{money(stats.income)}</strong> · Expenses <strong className="out num">{money(stats.expense)}</strong>
              </span>
            </div>
          )}
        </div>

        <aside className="stack tx-side">
          <div className="card">
            <div className="card-head">
              <div>
                <h2>Category breakdown</h2>
                <p>{category === "all" ? "Click a category to filter" : `Filtered by ${category}`}</p>
              </div>
              {category !== "all" && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCategory("all")}>
                  Show all
                </button>
              )}
            </div>
            {stats.categories.length === 0 ? (
              <Empty title="No breakdown yet">Transactions in this view will appear here.</Empty>
            ) : (
              <div className="tx-cat-list">
                {stats.categories.slice(0, 6).map((c) => {
                  const share = stats.totalVolume ? (c.amount / stats.totalVolume) * 100 : 0;
                  const active = category === c.category;
                  return (
                    <button
                      type="button"
                      key={c.category}
                      className={`tx-cat-item ${active ? "active" : ""}`}
                      onClick={() => setCategory(active ? "all" : c.category)}
                    >
                      <div className="progress-top">
                        <span className="cat-name">
                          <CategoryDot category={c.category} />
                          <span>{c.category}</span>
                          <span className="muted">({c.count})</span>
                        </span>
                        <span className="muted num">{money(c.amount)} · {Math.round(share)}%</span>
                      </div>
                      <ProgressBar percent={share} color={colorFor(c.category)} />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-head">
              <div>
                <h2>Highlights</h2>
                <p>Snapshot of current results</p>
              </div>
            </div>
            <div className="tx-highlights">
              <div className="tx-hl-row">
                <span className="muted">Average entry</span>
                <strong className="num">{money(stats.avgTx)}</strong>
              </div>
              <div className="tx-hl-row">
                <span className="muted">Largest expense</span>
                {stats.topExpense ? (
                  <div className="tx-hl-val">
                    <strong className="out num">{money(stats.topExpense.amount)}</strong>
                    <span className="muted">{stats.topExpense.title}</span>
                  </div>
                ) : <span className="muted">—</span>}
              </div>
              <div className="tx-hl-row">
                <span className="muted">Largest income</span>
                {stats.topIncome ? (
                  <div className="tx-hl-val">
                    <strong className="in num">{money(stats.topIncome.amount)}</strong>
                    <span className="muted">{stats.topIncome.title}</span>
                  </div>
                ) : <span className="muted">—</span>}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
