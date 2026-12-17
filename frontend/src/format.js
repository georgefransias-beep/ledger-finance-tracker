// Formatting helpers. Money is whole rupiah; dates are ISO "YYYY-MM-DD" strings.

export const money = (n) => "Rp " + Math.round(Math.abs(Number(n) || 0)).toLocaleString("id-ID");

export const signedMoney = (n) => (n < 0 ? "−" : "") + money(n);

export const toISO = (d) => {
  const pad = (x) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const todayISO = () => toISO(new Date());

// Parse as a local date so "2026-11-16" does not shift a day in western time zones.
const parse = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const fmtDate = (iso) =>
  parse(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

export const fmtRange = (from, to) => {
  if (!from || !to) return "All time";
  return `${parse(from).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} – ${fmtDate(to)}`;
};

export const PERIOD_LABELS = {
  daily: "Today",
  weekly: "Last 7 days",
  monthly: "This month",
  yearly: "This year",
  all: "All time"
};

export const CATEGORIES = {
  EXPENSE: ["Food & drinks", "Transport", "Education", "Bills", "Entertainment", "Personal care", "Shopping", "Other"],
  INCOME: ["Allowance", "Freelance", "Salary", "Gift", "Other"]
};

export const CATEGORY_COLORS = {
  "Food & drinks": "#E0875A",
  Transport: "#4A7FD6",
  Education: "#8B6FD1",
  Bills: "#D4A536",
  Entertainment: "#D6578A",
  "Personal care": "#3FA7A0",
  Shopping: "#7A8B3F",
  Other: "#8A8F98",
  Allowance: "#1C7C4F",
  Freelance: "#1C7C4F",
  Salary: "#1C7C4F",
  Gift: "#1C7C4F"
};

export const colorFor = (category) => CATEGORY_COLORS[category] || "#8A8F98";

// Budgets keep a fixed category for colors and spending totals, but the shown name is editable.
export const budgetName = (budget) => budget?.displayName || budget?.category || "";
