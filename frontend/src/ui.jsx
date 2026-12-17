import { useEffect, useRef, useState } from "react";
import { money, signedMoney, colorFor } from "./format.js";

export function Modal({ title, subtitle, onClose, children }) {
  const panelRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // Focus the first field once, when the dialog opens.
  useEffect(() => {
    panelRef.current?.querySelector("input, select, button")?.focus();
  }, []);

  // Escape closes the dialog. Uses a ref so re-renders do not re-attach the listener.
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") closeRef.current(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" ref={panelRef}>
        <h2 id="modal-title">{title}</h2>
        {subtitle && <p className="sub">{subtitle}</p>}
        {children}
      </div>
    </div>
  );
}

export function Toast({ message }) {
  if (!message) return null;
  return <div className="toast" role="status">{message}</div>;
}

export function PeriodTabs({ value, onChange, options, label }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button key={key} aria-pressed={value === key} onClick={() => onChange(key)}>{text}</button>
      ))}
    </div>
  );
}

export function Empty({ title, children }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children}
    </div>
  );
}

/** Income and expense bars for each bucket of a period. */
export function BarChart({ series }) {
  const max = Math.max(1, ...series.flatMap((p) => [p.income, p.expense]));
  const [tip, setTip] = useState(null);

  const showTip = (e, label, kind, amount) => {
    const rect = e.currentTarget.closest(".chart").getBoundingClientRect();
    const x = e.clientX - rect.left;
    setTip({
      label, kind, amount,
      left: Math.max(70, Math.min(x, rect.width - 70)),
      top: e.clientY - rect.top
    });
  };

  return (
    <div className="chart" onMouseLeave={() => setTip(null)}>
      {series.map((p) => (
        <div className="col" key={p.label + p.from}>
          <div className="pair">
            <div className="bar bar-in" style={{ height: `${(p.income / max) * 100}%` }}
              onMouseEnter={(e) => showTip(e, p.label, "Income", money(p.income))}
              onMouseLeave={() => setTip(null)} />
            <div className="bar bar-out" style={{ height: `${(p.expense / max) * 100}%` }}
              onMouseEnter={(e) => showTip(e, p.label, "Expenses", money(p.expense))}
              onMouseLeave={() => setTip(null)} />
          </div>
          <div className="col-label">{p.label}</div>
        </div>
      ))}
      {tip && (
        <div className="chart-tooltip" style={{ left: tip.left, top: tip.top }} role="status">
          <span>{tip.label} · {tip.kind}</span>
          <strong className="num">{tip.amount}</strong>
        </div>
      )}
    </div>
  );
}

export function ChartLegend() {
  return (
    <div className="legend">
      <span className="l-in">Income</span>
      <span className="l-out">Expenses</span>
    </div>
  );
}

export function statusFor(percent) {
  if (percent >= 100) return "over";
  if (percent >= 85) return "warn";
  return "ok";
}

export const STATUS_TEXT = { ok: "On track", warn: "Near limit", over: "Over budget" };

/** Adds the chart-style hover hint to any horizontal bar. */
export function HintWrap({ tip, children }) {
  const [pos, setPos] = useState(null);
  const ref = useRef(null);

  const onEnter = (e) => {
    const rect = ref.current.getBoundingClientRect();
    setPos({
      left: Math.max(80, Math.min(e.clientX - rect.left, rect.width - 80)),
      top: e.clientY - rect.top
    });
  };

  if (!tip) return children;

  return (
    <div className="hint-wrap" ref={ref} onMouseEnter={onEnter} onMouseLeave={() => setPos(null)}>
      {children}
      {pos && <div className="chart-tooltip" style={{ left: pos.left, top: pos.top }} role="status">{tip}</div>}
    </div>
  );
}

export function ProgressBar({ percent, tone, color, tip }) {
  const width = Math.min(100, percent);
  const toneClass = tone && tone !== "ok" ? tone : "";
  return (
    <HintWrap tip={tip}>
      <div className="track" role="progressbar" aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100}>
        <div className={`fill ${toneClass}`} style={{ width: `${width}%`, ...(color ? { background: color } : {}) }} />
      </div>
    </HintWrap>
  );
}

export function CategoryDot({ category }) {
  return <span className="dot" style={{ background: colorFor(category) }} aria-hidden="true" />;
}

export function PencilIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
      <path d="m15 5 4 4" />
    </svg>
  );
}

export function TrashIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
      <line x1="10" x2="10" y1="11" y2="17" />
      <line x1="14" x2="14" y1="11" y2="17" />
    </svg>
  );
}

export function DownloadIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" x2="12" y1="15" y2="3" />
    </svg>
  );
}

/** Responsive SVG line chart supporting one or more series with hover tooltips. */
export function LineChart({ data, lines, formatValue = signedMoney }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const [tipPos, setTipPos] = useState({ left: 0, top: 0 });
  const wrapRef = useRef(null);

  if (!data || data.length === 0) {
    return <Empty title="No chart data">Add transactions to see trends over time.</Empty>;
  }

  const W = 600;
  const H = 210;
  const padX = 16;
  const padTop = 16;
  const padBottom = 26;
  const plotW = W - padX * 2;
  const plotH = H - padTop - padBottom;

  const allVals = data.flatMap((d) => lines.map((l) => Number(d[l.key]) || 0));
  const rawMin = Math.min(0, ...allVals);
  const rawMax = Math.max(1, ...allVals);
  const span = Math.max(1, rawMax - rawMin);

  const xFor = (i) => (data.length === 1 ? padX + plotW / 2 : padX + (i / (data.length - 1)) * plotW);
  const yFor = (v) => padTop + (1 - (v - rawMin) / span) * plotH;
  const zeroY = yFor(0);

  const onEnterPoint = (e, idx) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setHoverIdx(idx);
    setTipPos({ left: Math.max(85, Math.min(x, rect.width - 85)), top: Math.max(24, y) });
  };

  const labelStep = data.length > 10 ? Math.ceil(data.length / 7) : 1;

  return (
    <div className="line-chart-wrap" ref={wrapRef} onMouseLeave={() => setHoverIdx(null)}>
      <svg className="line-chart-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Trend line chart">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padTop + t * plotH;
          return <line key={t} x1={padX} x2={W - padX} y1={y} y2={y} className="lc-grid" />;
        })}
        {rawMin < 0 && (
          <line x1={padX} x2={W - padX} y1={zeroY} y2={zeroY} className="lc-zero" />
        )}

        {lines.map((line) => {
          const pts = data.map((d, i) => `${xFor(i)},${yFor(Number(d[line.key]) || 0)}`).join(" ");
          const areaPts = line.fillArea && data.length > 1
            ? `${xFor(0)},${zeroY} ${pts} ${xFor(data.length - 1)},${zeroY}`
            : null;
          return (
            <g key={line.key}>
              {areaPts && <polygon points={areaPts} fill={line.color} fillOpacity="0.10" />}
              <polyline
                fill="none"
                stroke={line.color}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={line.dashed ? "5 4" : undefined}
                points={pts}
              />
            </g>
          );
        })}

        {data.map((d, i) => {
          const x = xFor(i);
          const isHovered = hoverIdx === i;
          return (
            <g key={`${d.label}-${i}`}>
              {isHovered && <line x1={x} x2={x} y1={padTop} y2={padTop + plotH} className="lc-hover-line" />}
              {lines.map((line) => (
                <circle
                  key={line.key}
                  cx={x}
                  cy={yFor(Number(d[line.key]) || 0)}
                  r={isHovered ? 5 : 3}
                  fill={line.color}
                  className="lc-dot"
                />
              ))}
              {(i % labelStep === 0 || i === data.length - 1) && (
                <text x={x} y={H - 6} textAnchor="middle" className="lc-label">{d.label}</text>
              )}
              <rect
                x={x - Math.max(10, plotW / Math.max(2, data.length * 2))}
                y={padTop}
                width={Math.max(20, plotW / Math.max(1, data.length))}
                height={plotH}
                fill="transparent"
                onMouseMove={(e) => onEnterPoint(e, i)}
              />
            </g>
          );
        })}
      </svg>

      {hoverIdx !== null && data[hoverIdx] && (
        <div className="chart-tooltip" style={{ left: tipPos.left, top: tipPos.top }} role="status">
          <span>{data[hoverIdx].fullLabel || data[hoverIdx].label}</span>
          {lines.map((line) => (
            <strong key={line.key} className="num" style={{ color: line.color }}>
              {line.label}: {formatValue(Number(data[hoverIdx][line.key]) || 0)}
            </strong>
          ))}
        </div>
      )}
    </div>
  );
}
