import { STICKERS } from "../lib/pictures";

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
        <p style={{ fontSize: "1.3rem" }}>{list.length === 1 ? "Je hebt een nieuwe sticker!" : `Je hebt ${list.length} nieuwe stickers!`}</p>
      </>}
      {r.book_full && <p className="ok" style={{ display: "inline-block", fontSize: "1.2rem" }}>🏆 Je stickerboek is vol! Er begint een nieuw boek.</p>}
      {r.minutes_earned > 0 && <p style={{ fontSize: "1.2rem" }}>🎮 {r.minutes_earned} minuten extra speeltijd!</p>}
      {r.book_full && r.minutes_earned === 0 && !r.preview &&
        <p className="muted">Je hebt vandaag al het maximum aan speeltijd verdiend.</p>}
      {r.stickers_per_book != null && <p className="muted">
        Stickerboek: {r.stickers_in_book} van {r.stickers_per_book} stickers
        {nog != null && nog > 0 ? ` · nog ${nog} ⭐ tot je volgende sticker` : ""}
        <br />Stickerboek vol = extra speeltijd!</p>}
    </>
  );
}
