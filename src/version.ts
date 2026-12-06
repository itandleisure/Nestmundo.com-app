// Versienummers van de app en per onderdeel (onderaan het ouderscherm en in Beheer).
// Bij elke wijziging die live gaat: APP_VERSIE met 1 ophogen, en het nummer van elk onderdeel
// dat veranderd is. Bij het bouwen komt dit ook in /version.json, zodat open apps zien dat er een nieuwe versie is.
export const APP_VERSIE = 10;

export const ONDERDELEN: Record<string, number> = {
  Leren: 5,
  Spelletjes: 4,
  Filmpjes: 2,
  Stickerboek: 2,
  Beheer: 5,
  Hulp: 2,
  Inspiratiekaart: 1,
};
