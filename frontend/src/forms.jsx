import { useEffect, useState } from "react";
import { api, ApiError } from "./api.js";
import { CATEGORIES, todayISO } from "./format.js";
import { Modal } from "./ui.jsx";
import { useShell } from "./shell.jsx";

const digitsOnly = (s) => s.replace(/[^\d]/g, "");
const groupDigits = (s) => (s ? Number(s).toLocaleString("id-ID") : "");

export function TransactionForm({ type: startType, item, onClose }) {
  const shell = useShell();
  const editing = Boolean(item);
  const [type, setType] = useState(item ? item.type : startType);
  const [title, setTitle] = useState(item?.title ?? "");
  const [amount, setAmount] = useState(item ? groupDigits(String(item.amount)) : "");
  const [category, setCategory] = useState(item?.category ?? CATEGORIES[startType]?.[0] ?? CATEGORIES.EXPENSE[0]);
  const [txDate, setTxDate] = useState(item?.txDate ?? todayISO());
  const [note, setNote] = useState(item?.note ?? "");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const options = type === "INCOME" ? CATEGORIES.INCOME : CATEGORIES.EXPENSE;

  const switchType = (next) => {
    setType(next);
    if (!(next === "INCOME" ? CATEGORIES.INCOME : CATEGORIES.EXPENSE).includes(category)) {
      setCategory((next === "INCOME" ? CATEGORIES.INCOME : CATEGORIES.EXPENSE)[0]);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    if (!title.trim()) local.title = "Give this entry a short title.";
    if (!Number(digitsOnly(amount))) local.amount = "Enter an amount greater than zero.";
    if (!txDate) local.txDate = "Pick a date.";
    setErrors(local);
    if (Object.keys(local).length) return;

    const body = {
      type,
      title: title.trim(),
      amount: Number(digitsOnly(amount)),
      category,
      txDate,
      note: note.trim() || null
    };
    setSaving(true);
    try {
      if (editing) await api.updateTransaction(item.id, body);
      else await api.createTransaction(body);
      shell.refresh();
      shell.notify(editing ? "Transaction updated" : type === "INCOME" ? "Income added" : "Expense saved");
      onClose();
    } catch (err) {
      setErrors(err instanceof ApiError ? err.errors : {});
      shell.notify(err.message);
    } finally {
      setSaving(false);
    }
  };

  const heading = editing ? "Edit transaction" : "Add transaction";

  return (
    <Modal title={heading} subtitle="Record an income or expense to keep your finances up to date." onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="field">
          <span className="label">Transaction type</span>
          <div className="type-toggle" role="group" aria-label="Transaction type">
            <button type="button" className="t-expense" aria-pressed={type === "EXPENSE"} onClick={() => switchType("EXPENSE")}>Expense</button>
            <button type="button" className="t-income" aria-pressed={type === "INCOME"} onClick={() => switchType("INCOME")}>Income</button>
          </div>
        </div>

        <div className="field">
          <label htmlFor="f-title">Title</label>
          <input id="f-title" value={title} maxLength={60} placeholder="e.g. Lunch at campus" onChange={(e) => setTitle(e.target.value)} />
          {errors.title && <div className="error">{errors.title}</div>}
        </div>

        <div className="field">
          <label htmlFor="f-amount">Amount (IDR)</label>
          <div className="amount-input">
            <span>Rp</span>
            <input id="f-amount" inputMode="numeric" value={amount} placeholder="e.g. 45.000"
              onChange={(e) => setAmount(groupDigits(digitsOnly(e.target.value)))} />
          </div>
          {errors.amount && <div className="error">{errors.amount}</div>}
        </div>

        <div className="field">
          <label htmlFor="f-category">Category</label>
          <select id="f-category" value={category} onChange={(e) => setCategory(e.target.value)}>
            {options.map((c) => <option key={c}>{c}</option>)}
          </select>
          {errors.category && <div className="error">{errors.category}</div>}
        </div>

        <div className="field">
          <label htmlFor="f-date">Date</label>
          <input id="f-date" type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} />
          {errors.txDate && <div className="error">{errors.txDate}</div>}
        </div>

        <div className="field">
          <label htmlFor="f-note">Description (optional)</label>
          <input id="f-note" value={note} maxLength={120} placeholder="Add a note…" onChange={(e) => setNote(e.target.value)} />
          {errors.note && <div className="error">{errors.note}</div>}
        </div>

        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : editing ? "Save changes" : `Save ${type === "INCOME" ? "income" : "expense"}`}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function BudgetForm({ item, category: presetCategory, onClose }) {
  const shell = useShell();
  const editing = Boolean(item);
  // Categories used by other budgets are hidden when creating or editing.
  const [used, setUsed] = useState(null);
  const [category, setCategory] = useState(item?.category ?? presetCategory ?? "");
  const [name, setName] = useState(item?.displayName || item?.category || presetCategory || "");

  const available = used === null
    ? (editing ? [item.category] : CATEGORIES.EXPENSE)
    : CATEGORIES.EXPENSE.filter(
        (c) => c === item?.category || !used.includes(c)
      );

  useEffect(() => {
    api.listBudgets()
      .then((list) => {
        const taken = list
          .filter((b) => !editing || b.id !== item.id)
          .map((b) => b.category);

        setUsed(taken);

        if (!editing) {
          const first = presetCategory ?? CATEGORIES.EXPENSE.find((c) => !taken.includes(c));
          setCategory(first ?? "");
          setName(first === "Other" ? "" : first ?? "");
        }
      })
      .catch(() => setUsed([]));
  }, [editing, item?.id, presetCategory]);

  const chooseCategory = (next) => {
    setCategory(next);
    setName(next === "Other" ? "" : next);
  };

  const [limit, setLimit] = useState(item ? groupDigits(String(item.monthlyLimit)) : "");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    if (!category) local.category = "Every expense category already has a budget.";
    if (!name.trim()) local.name = "Give this budget a name.";
    if (!Number(digitsOnly(limit))) local.monthlyLimit = "Enter a limit greater than zero.";
    setErrors(local);
    if (Object.keys(local).length) return;

    const body = { category, displayName: name.trim(), monthlyLimit: Number(digitsOnly(limit)) };
    setSaving(true);
    try {
      if (editing) await api.updateBudget(item.id, body);
      else await api.createBudget(body);
      shell.refresh();
      shell.notify(editing ? "Budget updated" : "Budget created");
      onClose();
    } catch (err) {
      setErrors(err instanceof ApiError ? err.errors : {});
      shell.notify(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={editing ? "Edit budget" : "Create a budget"}
      subtitle="Set a monthly spending limit for a category."
      onClose={onClose}
    >
      <form onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="b-cat">Budget category</label>
          <select id="b-cat" value={category} onChange={(e) => chooseCategory(e.target.value)}>
            {available.length === 0 && <option value="">All categories have a budget</option>}
            {available.map((c) => <option key={c}>{c}</option>)}
          </select>
          <div className="hint">Pick the base category; its colour stays even if you rename it.</div>
          {errors.category && <div className="error">{errors.category}</div>}
        </div>

        <div className="field">
          <label htmlFor="b-name">Budget name</label>
          <input id="b-name" value={name} maxLength={60}
            placeholder={category === "Other" ? "e.g. Pet care" : "e.g. Weekly groceries"}
            onChange={(e) => setName(e.target.value)} />
          <div className="hint">Use any name you like. Spending is still tracked under the base category.</div>
          {errors.name && <div className="error">{errors.name}</div>}
        </div>

        <div className="field">
          <label htmlFor="b-limit">Monthly limit (IDR)</label>
          <div className="amount-input">
            <span>Rp</span>
            <input id="b-limit" inputMode="numeric" value={limit} placeholder="e.g. 1.200.000"
              onChange={(e) => setLimit(groupDigits(digitsOnly(e.target.value)))} />
          </div>
          {errors.monthlyLimit && <div className="error">{errors.monthlyLimit}</div>}
        </div>

        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving || !category || !name.trim()}>
            {saving ? "Saving…" : editing ? "Save changes" : "Create budget"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
