// Versienummers van de app en per onderdeel (onderaan het ouderscherm en in Beheer).
// Bij elke wijziging die live gaat: APP_VERSIE met 1 ophogen, en het nummer van elk onderdeel
// dat veranderd is. Bij het bouwen komt dit ook in /version.json, zodat open apps zien dat er een nieuwe versie is.
export const APP_VERSIE = 75;

export const ONDERDELEN: Record<string, number> = {
  Leren: 21,
  Spelletjes: 20,
  Filmpjes: 6,
  Stickerboek: 3,
  Beheer: 9,
  Hulp: 2,
  Uitjes: 23,
  Klusjes: 3,
  "Opa en oma": 4,
};
