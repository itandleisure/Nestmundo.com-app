// Versienummers van de app en per onderdeel (onderaan het ouderscherm en in Beheer).
// Bij elke wijziging die live gaat: APP_VERSIE met 1 ophogen, en het nummer van elk onderdeel
// dat veranderd is. Bij het bouwen komt dit ook in /version.json, zodat open apps zien dat er een nieuwe versie is.
export const APP_VERSIE = 90;

export const ONDERDELEN: Record<string, number> = {
  Leren: 27,
  Spelletjes: 24,
  Filmpjes: 7,
  Stickerboek: 5,
  Beheer: 10,
  Hulp: 3,
  Uitjes: 25,
  Klusjes: 4,
  "Opa en oma": 5,
};
