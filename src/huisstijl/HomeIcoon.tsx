import { VakIcoon } from "./Iconen";

// Icoon voor een tegel op het startscherm van ouders en opa/oma: eigen tekening als die er is, anders het emoji
// (bijvoorbeeld het plaatje van een kind bij een snelkoppeling). Altijd in een wit rondje.
const ICOON: Record<string, string> = {
  spel: "spelletjes", leren: "leren", film: "filmpjes", sticker: "stickers", kaart: "uitjes", gids: "koffer",
  verhaal: "verhaal", coach: "woordjes", community: "community", teken: "tekenen", voorlezen: "microfoon",
  kinderen: "kindplus", beheer: "tandwiel", klusjes: "klusjes", prikbord: "prikbord",
};

export default function HomeIcoon({ id, emoji }: { id: string; emoji: string }) {
  const naam = ICOON[id];
  return <span className="icon home-rondje" aria-hidden="true">{naam ? <VakIcoon naam={naam} /> : emoji}</span>;
}
