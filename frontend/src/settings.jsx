import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const ACCENT_KEY = "ledger.accent";

// Each accent has a light and dark variant so button text stays readable.
export const ACCENTS = [
  {
    id: "emerald",
    name: "Emerald",
    light: { accent: "#0E6E5F", fg: "#FFFFFF", soft: "#DCEFEA" },
    dark: { accent: "#4FC3A8", fg: "#06201A", soft: "#1B3A33" }
  },
  {
    id: "ocean",
    name: "Ocean",
    light: { accent: "#2563EB", fg: "#FFFFFF", soft: "#DBEAFE" },
    dark: { accent: "#60A5FA", fg: "#06203A", soft: "#172A44" }
  },
  {
    id: "plum",
    name: "Plum",
    light: { accent: "#7C3AED", fg: "#FFFFFF", soft: "#EDE9FE" },
    dark: { accent: "#C4B5FD", fg: "#241046", soft: "#2E1F4D" }
  },
  {
    id: "rose",
    name: "Rose",
    light: { accent: "#BE123C", fg: "#FFFFFF", soft: "#FFE4E6" },
    dark: { accent: "#FB7185", fg: "#3B0A16", soft: "#43202A" }
  },
  {
    id: "amber",
    name: "Amber",
    light: { accent: "#B45309", fg: "#FFFFFF", soft: "#FEF3C7" },
    dark: { accent: "#FBBF24", fg: "#3B2606", soft: "#3A2F16" }
  },
  {
    id: "slate",
    name: "Slate",
    light: { accent: "#334155", fg: "#FFFFFF", soft: "#E2E8F0" },
    dark: { accent: "#94A3B8", fg: "#0B1220", soft: "#24303F" }
  }
];

const SettingsContext = createContext(null);

function systemPrefersDark() {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

function isDark(root) {
  const forced = root.dataset.theme;
  return forced ? forced === "dark" : systemPrefersDark();
}

function applyAccent(id) {
  const root = document.documentElement;
  const choice = ACCENTS.find((a) => a.id === id) ?? ACCENTS[0];
  const palette = isDark(root) ? choice.dark : choice.light;
  root.style.setProperty("--accent", palette.accent);
  root.style.setProperty("--accent-fg", palette.fg);
  root.style.setProperty("--accent-soft", palette.soft);
}

export function SettingsProvider({ children }) {
  const [accent, setAccentState] = useState(() => {
    try { return localStorage.getItem(ACCENT_KEY) ?? "emerald"; } catch { return "emerald"; }
  });

  useEffect(() => {
    applyAccent(accent);
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    const onChange = () => applyAccent(accent);
    media?.addEventListener?.("change", onChange);
    return () => media?.removeEventListener?.("change", onChange);
  }, [accent]);

  const setAccent = useCallback((id) => {
    setAccentState(id);
    try { localStorage.setItem(ACCENT_KEY, id); } catch { /* storage unavailable */ }
  }, []);

  const value = useMemo(() => ({ accent, setAccent }), [accent, setAccent]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export const useSettings = () => useContext(SettingsContext);
