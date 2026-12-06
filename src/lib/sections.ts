// Onderdelen die een ouder voor zichzelf aan of uit zet, en vakken in Leren.
export const HOME_SECTIONS = [
  { id: "games", label: "🎮 Spelletjes" },
  { id: "learn", label: "📚 Leren" },
  { id: "videos", label: "📺 Filmpjes" },
  { id: "stickers", label: "⭐ Stickerboek" },
  { id: "kaart", label: "🗺️ Inspiratiekaart" },
] as const;

export const LEARN_SUBJECTS = [
  { id: "sommen", label: "🧮 Rekenen" },
  { id: "woordjes", label: "🗣️ Taal (woordjes)" },
  { id: "klok", label: "🕐 Klokkijken" },
  { id: "kassa", label: "🛒 Winkeltje spelen (geld)" },
] as const;

// Leeg (null) betekent: alles aan.
export const isOn = (list: string[] | null | undefined, id: string) => !list || list.includes(id);
