import { AGE_BANDS, type AgeBand } from "../lib/ageBands";

export default function AgeBandPicker({ value, onChange }: { value: AgeBand; onChange: (b: AgeBand) => void }) {
  return (
    <div style={{ display: "grid", gap: ".5rem" }}>
      {AGE_BANDS.map((b) => (
        <button type="button" key={b.key} className={`chip ${value === b.key ? "on" : ""}`}
          style={{ justifyContent: "flex-start", textAlign: "left", borderRadius: 14 }} onClick={() => onChange(b.key)}>
          <span style={{ fontSize: "1.4rem" }}>{b.emoji}</span>
          <span><strong>{b.label}</strong><br /><span className="muted">{b.short}</span></span>
        </button>
      ))}
    </div>
  );
}
