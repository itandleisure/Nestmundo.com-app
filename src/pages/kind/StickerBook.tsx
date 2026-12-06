import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../lib/session";
import { supabase } from "../../lib/supabase";
import { STICKERS } from "../../lib/pictures";

export default function StickerBook() {
  const { member } = useSession();
  const [got, setGot] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!member) return;
    supabase.from("stickers").select("sticker_key").eq("member_id", member.id).then(({ data }) => {
      const c: Record<string, number> = {};
      (data ?? []).forEach((s: { sticker_key: string }) => { c[s.sticker_key] = (c[s.sticker_key] ?? 0) + 1; });
      setGot(c);
    });
  }, [member]);
  const total = Object.values(got).reduce((a, b) => a + b, 0);
  return (
    <div className="wrap">
      <p><Link to="/kind">← Terug</Link></p>
      <h1>⭐ Mijn stickerboek</h1>
      <p>Je hebt {total} {total === 1 ? "sticker" : "stickers"}! Verzamel ze allemaal.</p>
      <div className="stickers">
        {Object.entries(STICKERS).map(([k, e]) => (
          <div key={k} className={`sticker ${got[k] ? "got" : ""}`} style={{ opacity: got[k] ? 1 : 0.25 }}>
            {e}{got[k] > 1 && <div style={{ fontSize: ".9rem" }}>×{got[k]}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}
