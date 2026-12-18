import { useEffect, useState } from "react";
import { muziekAan, opMuziek, zetMuziek } from "./muziek";

/** Muziek aan of uit. */
export function MuziekKnop({ t }: { t: (k: string) => string }) {
  const [aan, setAan] = useState(muziekAan);
  useEffect(() => opMuziek(setAan), []);
  return <button className={`ww-muziek ${aan ? "" : "uit"}`} onClick={() => zetMuziek(!aan)} aria-pressed={aan}
    aria-label={t(aan ? "muziek.aan" : "muziek.uit")} title={t(aan ? "muziek.aan" : "muziek.uit")}>{aan ? "🎵" : "🔇"}</button>;
}
