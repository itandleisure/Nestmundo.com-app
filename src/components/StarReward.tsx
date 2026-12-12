import { STICKERS } from "../lib/pictures";
import { ui, uiv } from "../lib/taalpakket";

// Uitslag van een leerronde: sterren, nieuwe stickers, vol stickerboek en verdiende speeltijd.
export interface Reward {
  sticker: string | null;
  stickers?: string[];
  minutes_earned: number;
  book_full?: boolean;
  stars?: number;
  stars_per_sticker?: number;
  stickers_in_book?: number;
  stickers_per_book?: number;
  preview?: boolean;
  level?: number;
  level_before?: number;
}

export default function StarReward({ r, correct }: { r: Reward; correct: number }) {
  const list = r.stickers?.length ? r.stickers : r.sticker ? [r.sticker] : [];
  const nog = r.stars_per_sticker != null && r.stars != null ? r.stars_per_sticker - r.stars : null;
  return (
    <>
      {correct > 0 && <p style={{ fontSize: "1.5rem", margin: ".25rem 0" }}>+{correct} ⭐</p>}
      {list.length > 0 && <>
        <div style={{ fontSize: "5rem" }}>{list.map((k, i) => <span key={i}>{STICKERS[k] ?? "⭐"}</span>)}</div>
        <p style={{ fontSize: "1.3rem" }}>{list.length === 1 ? ui("ui.comp.starreward.je_hebt_een_nieuwe_sticker") : uiv("ui.comp.starreward.je_hebt_length_nieuwe_stickers", { length: list.length })}</p>
      </>}
      {r.book_full && <p className="ok" style={{ display: "inline-block", fontSize: "1.2rem" }}>{ui("ui.comp.starreward.je_stickerboek_is_vol_er")}</p>}
      {r.minutes_earned > 0 && <p style={{ fontSize: "1.2rem" }}>{uiv("ui.comp.starreward.minutes_earned_minuten_extra_speeltijd", { minutes_earned: r.minutes_earned })}</p>}
      {r.book_full && r.minutes_earned === 0 && !r.preview &&
        <p className="muted">{ui("ui.comp.starreward.je_hebt_vandaag_al_het")}</p>}
      {r.stickers_per_book != null && <p className="muted">{ui("ui.comp.starreward.stickerboek")}{" "}{r.stickers_in_book}{" "}{uiv("ui.comp.starreward.van_a_stickersb", { a: r.stickers_per_book, b: nog != null && nog > 0 ? uiv("ui.comp.starreward.nog_n_tot_sticker", { n: nog }) : "" })}<br />{ui("ui.comp.starreward.stickerboek_vol_extra_speeltijd")}</p>}
    </>
  );
}
