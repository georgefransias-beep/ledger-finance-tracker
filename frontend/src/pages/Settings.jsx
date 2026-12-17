import { ACCENTS, useSettings } from "../settings.jsx";

export default function Settings() {
  const { accent, setAccent } = useSettings();

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Settings</h1>
          <p>Personalize how your ledger looks.</p>
        </div>
      </div>

      <div className="card settings-card">
        <div className="card-head">
          <div>
            <h2>Accent color</h2>
            <p>Used for primary actions, highlights and active navigation.</p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setAccent("emerald")}
          >
            Reset to default
          </button>
        </div>

        <div className="accent-grid">
          {ACCENTS.map((a) => (
            <button
              key={a.id}
              type="button"
              className={`accent-option ${accent === a.id ? "selected" : ""}`}
              aria-pressed={accent === a.id}
              onClick={() => setAccent(a.id)}
            >
              <span className="accent-swatch" style={{ background: a.light.accent }} />
              <span>{a.name}</span>
              {accent === a.id && <span className="accent-check" aria-hidden="true">✓</span>}
            </button>
          ))}
        </div>

        <div className="settings-preview">
          <div className="preview-icon" aria-hidden="true">◎</div>
          <div>
            <strong className="preview-title">A little preview</strong>
            <div className="preview-sub">Your savings overview uses the accent you pick.</div>
          </div>
          <button className="btn btn-primary btn-sm" type="button">Primary action</button>
        </div>
      </div>
    </section>
  );
}
