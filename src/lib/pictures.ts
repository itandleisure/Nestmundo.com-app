// Plaatjes voor de plaatjescode van kinderen.
export const PICTURES: { key: string; emoji: string }[] = [
  { key: "kat", emoji: "🐱" },
  { key: "hond", emoji: "🐶" },
  { key: "zon", emoji: "☀️" },
  { key: "maan", emoji: "🌙" },
  { key: "bal", emoji: "⚽" },
  { key: "boom", emoji: "🌳" },
  { key: "auto", emoji: "🚗" },
  { key: "vis", emoji: "🐟" },
  { key: "appel", emoji: "🍎" },
  { key: "ster", emoji: "⭐" },
  { key: "huis", emoji: "🏠" },
  { key: "bloem", emoji: "🌻" },
];
export const pictureEmoji = (k: string) => PICTURES.find((p) => p.key === k)?.emoji ?? "?";

export const AVATARS = ["🦊", "🐻", "🐼", "🐯", "🦁", "🐸", "🐵", "🦄", "🐰", "🐨", "🐙", "🦖"];

export const STICKERS: Record<string, string> = {
  ster: "⭐", raket: "🚀", dolfijn: "🐬", zon: "🌞", regenboog: "🌈", draak: "🐉",
  vlinder: "🦋", schildpad: "🐢", eenhoorn: "🦄", vuurtoren: "🗼", ananas: "🍍", robot: "🤖",
  uil: "🦉", walvis: "🐳", paddenstoel: "🍄", kameel: "🐫",
};

// Plaatjes voor volwassenen (ouders, opa en oma). Ze mogen ook een dierenplaatje kiezen.
export const ADULT_AVATARS = ["🧑", "👩", "👨", "🧔", "👵", "👴", "🧑‍🦰", "👩‍🦱", "🧑‍🦳", "😎", "🤓", "🦸"];
