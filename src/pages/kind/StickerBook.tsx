import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../lib/session";
import { supabase } from "../../lib/supabase";
import { STICKERS } from "../../lib/pictures";
import Welkom from "../../huisstijl/Welkom";
import { VakIcoon } from "../../huisstijl/Iconen";
import { ui, uiv } from "../../lib/taalpakket";

interface Book { stars: number; stars_per_sticker: number; stickers_in_book: number; stickers_per_book: number; books_full: number; book_bonus_minutes: number }

// Het stickerboek van nu: zoveel vakjes als de ouder heeft ingesteld, gevuld met de nieuwste stickers.
export default function StickerBook() {
  const { member } = useSession();
  const [book, setBook] = useState<Book | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => {
    if (!member) return;
    supabase.from("child_settings")
      .select("stars, stars_per_sticker, stickers_in_book, stickers_per_book, books_full, book_bonus_minutes")
      .eq("member_id", member.id).maybeSingle()
      .then(({ data }) => {
        const b = (data as Book | null) ?? { stars: 0, stars_per_sticker: 10, stickers_in_book: 0, stickers_per_book: 8, books_full: 0, book_bonus_minutes: 30 };
        setBook(b);
        if (b.stickers_in_book > 0) {
          supabase.from("stickers").select("sticker_key").eq("member_id", member.id)
            .order("earned_at", { ascending: false }).limit(b.stickers_in_book)
            .then(({ data: s }) => setRecent(((s ?? []) as { sticker_key: string }[]).map((x) => x.sticker_key).reverse()));
        } else setRecent([]);
      });
  }, [member]);

  if (!book) return <div className="wrap"><p className="muted">{ui("ui.kind.stickerbook.even_laden")}</p></div>;
  const slots = Array.from({ length: book.stickers_per_book }, (_, i) => recent[i]);
  const nog = book.stars_per_sticker - book.stars;
  return (
    <div className="wrap">
      <p style={{ marginTop: ".5rem" }}><Link className="nest-terug" to="/kind">{ui("ui.kind.stickerbook.terug")}</Link></p>
      <Welkom maatje="mila" tekst={ui("ui.kind.stickerbook.mijn_stickerboek")} stemming={book.stickers_in_book > 0 ? "blij" : "zwaai"}
        sub={uiv(nog === 1 ? "ui.kind.stickerbook.stand_nog_1_ster" : "ui.kind.stickerbook.stand_nog_sterren", { in: book.stickers_in_book, per: book.stickers_per_book, nog })}
        rechts={<VakIcoon naam="stickers" size={64} />} />
      <div className="nest-boekbalk"><Link className="btn secondary" to="/kind/tekenboek">{ui("ui.kind.stickerbook.ons_tekenboek")}</Link></div>
      <div className="steps" style={{ marginBottom: "1rem" }}>
        {Array.from({ length: book.stars_per_sticker }, (_, i) => <span key={i} className={i < book.stars ? "on" : ""} />)}
      </div>
      <div className="stickers">
        {slots.map((k, i) => (
          <div key={i} className={`sticker ${k ? "got" : ""}`} style={{ opacity: k ? 1 : 0.35 }}>{k ? STICKERS[k] ?? "⭐" : "?"}</div>
        ))}
      </div>
      {book.book_bonus_minutes > 0 && <p style={{ marginTop: "1rem" }}>{uiv("ui.kind.stickerbook.boek_vol_minuten", { n: book.book_bonus_minutes })}</p>}
      {book.books_full > 0 && <p>{uiv(book.books_full === 1 ? "ui.kind.stickerbook.al_1_boek_vol" : "ui.kind.stickerbook.al_n_boeken_vol", { n: book.books_full })}</p>}
    </div>
  );
}
