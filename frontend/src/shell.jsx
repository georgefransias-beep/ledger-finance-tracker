import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

// Shared app-wide actions: open the transaction/budget forms, refresh data, show toasts.
const ShellContext = createContext(null);

export function ShellProvider({ children }) {
  const [version, setVersion] = useState(0);
  const [toastMsg, setToastMsg] = useState("");
  const [form, setForm] = useState(null); // { kind: "tx" | "budget", type?, item? }
  const timer = useRef(null);

  const notify = useCallback((msg) => {
    setToastMsg(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToastMsg(""), 2400);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  const value = useMemo(() => ({
    version,
    refresh,
    notify,
    toastMsg,
    form,
    openTransaction: (type = "EXPENSE", item = null) => setForm({ kind: "tx", type, item }),
    openBudget: (item = null, category = null) => setForm({ kind: "budget", item, category }),
    closeForm: () => setForm(null)
  }), [version, refresh, notify, toastMsg, form]);

  return <ShellContext.Provider value={value}>{children}</ShellContext.Provider>;
}

export const useShell = () => useContext(ShellContext);
