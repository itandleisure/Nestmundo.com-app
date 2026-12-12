import { ui } from "./taalpakket";
// Onderdelen die een ouder voor zichzelf aan of uit zet, en vakken in Leren.
export const HOME_SECTIONS = [
  { id: "games", label: ui("ui.lib.sections.spelletjes") },
  { id: "learn", label: ui("ui.lib.sections.leren") },
  { id: "videos", label: ui("ui.lib.sections.filmpjes") },
  { id: "stickers", label: ui("ui.lib.sections.stickerboek") },
  { id: "kaart", label: ui("ui.lib.sections.uitjes") },
] as const;

export const LEARN_SUBJECTS = [
  { id: "sommen", label: ui("ui.lib.sections.rekenen") },
  { id: "woordjes", label: ui("ui.lib.sections.taal_woordjes") },
  { id: "klok", label: ui("ui.lib.sections.klokkijken") },
  { id: "kassa", label: ui("ui.lib.sections.winkeltje_spelen_geld") },
  { id: "tekenen", label: ui("ui.lib.sections.tekenen") },
  { id: "voorlezen", label: ui("ui.lib.sections.voorlezen") },
  { id: "aardrijkskunde", label: ui("ui.lib.sections.aardrijkskunde") },
  { id: "topografie", label: ui("ui.lib.sections.topografie") },
  { id: "geschiedenis", label: ui("ui.lib.sections.geschiedenis") },
  { id: "natuur", label: ui("ui.lib.sections.natuur_en_techniek") },
] as const;

// Leeg (null) betekent: alles aan.
export const isOn = (list: string[] | null | undefined, id: string) => !list || list.includes(id);
