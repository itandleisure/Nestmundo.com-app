import { PICTURES, pictureEmoji } from "../lib/pictures";
import { ui } from "../lib/taalpakket";

// Kies een reeks plaatjes als code (minstens 3, maximaal 6).
export default function PictureCodeInput({ value, onChange, max = 6 }: {
  value: string[]; onChange: (v: string[]) => void; max?: number;
}) {
  return (
    <div>
      <div className="code-dots" aria-live="polite">
        {value.length === 0 ? <span className="muted" style={{ fontSize: "1rem" }}>{ui("ui.comp.picturecodeinput.tik_op_plaatjes")}</span> :
          value.map((k, i) => <span key={i}>{pictureEmoji(k)}</span>)}
      </div>
      <div className="pad">
        {PICTURES.map((p) => (
          <button type="button" key={p.key} aria-label={p.key}
            onClick={() => value.length < max && onChange([...value, p.key])}>{p.emoji}</button>
        ))}
      </div>
      <div className="row" style={{ marginTop: ".5rem" }}>
        <button type="button" className="secondary" onClick={() => onChange(value.slice(0, -1))} disabled={!value.length}>{ui("ui.comp.picturecodeinput.terug")}</button>
        <button type="button" className="secondary" onClick={() => onChange([])} disabled={!value.length}>{ui("ui.comp.picturecodeinput.wissen")}</button>
      </div>
    </div>
  );
}
