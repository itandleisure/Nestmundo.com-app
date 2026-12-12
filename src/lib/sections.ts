import { ui } from "./taalpakket";
// Onderdelen die een ouder voor zichzelf aan of uit zet, en vakken in Leren.
export const HOME_SECTIONS = [
  { id: "games", label: "🎮 Spelletjes" },
  { id: "learn", label: "📚 Leren" },
  { id: "videos", label: "📺 Filmpjes" },
  { id: "stickers", label: "⭐ Stickerboek" },
  { id: "kaart", label: "🎡 Uitjes" },
] as const;

export const LEARN_SUBJECTS = [
  { id: "sommen", label: "🧮 Rekenen" },
  { id: "woordjes", label: ui("ui.lib.sections.taal_woordjes") },
  { id: "klok", label: "🕐 Klokkijken" },
  { id: "kassa", label: ui("ui.lib.sections.winkeltje_spelen_geld") },
  { id: "tekenen", label: "🎨 Tekenen" },
  { id: "voorlezen", label: "📖 Voorlezen" },
  { id: "aardrijkskunde", label: "🌍 Aardrijkskunde" },
  { id: "topografie", label: "🗺️ Topografie" },
  { id: "geschiedenis", label: "🏰 Geschiedenis" },
  { id: "natuur", label: ui("ui.lib.sections.natuur_en_techniek") },
] as const;

// Leeg (null) betekent: alles aan.
export const isOn = (list: string[] | null | undefined, id: string) => !list || list.includes(id);
