# Nestmundo app (app.nestmundo.com)

De gezinsapp van Nestmundo: ouders richten het gezin in, kinderen leren en verdienen daarmee speeltijd
voor spelletjes en filmpjes.

## Wat zit erin (eerste versie)

- **Inloggen**: ouders met e-mail en wachtwoord. Kinderen met een plaatjescode, alleen op een
  apparaat dat een ouder heeft klaargezet (de gezinstablet). Opa/oma en een tweede ouder via een uitnodigingslink.
- **Keuzehulp** bij de eerste keer: taal, taal die de kinderen leren, doelen, gezinsnaam, kinderen.
- **Rollen**: hoofdouder, ouder, kind, opa/oma. Platformrollen: beheerder (en later moderator).
- **Leren met beloning**: sommen en woordjes (de app spreekt het woord uit, het kind kiest het plaatje).
  Ook klokkijken (NL/ES/EN) en het kassaspel. Bij 6 van de 8 goed: een sticker en extra speeltijd. De beloning wordt op de server berekend.
- **Speeltijdklok** per kind per dag, instelbaar per onderdeel (spelletjes, filmpjes), plus extra minuten van ouders.
- **Spelletjes**: Memory, Ballonnen prikken en Tanden poetsen (volgt de leeftijdsgroep van het kind, met niveau 1-5; werkt zonder internet).
- **Filmpjes**: alleen YouTube-kanalen die ouders kiezen, in de officiële speler (youtube-nocookie.com).
  Logo en advertenties van YouTube worden niet afgedekt.
- **Hulp en vragen**: supporttickets, beantwoord vanuit het beheer.

Privacy: alleen het e-mailadres van ouders is verplicht. Van kinderen bewaren we een naam of bijnaam,
een plaatje en optioneel het geboortejaar. Geen locatie.

## Hoe het in elkaar zit

- `src/` – de webapp (React + Vite).
- `supabase/migrations/` – de database. Wordt automatisch toegepast op Supabase zodra een wijziging op `main` komt.
- `supabase/functions/` – serverfuncties: `child-login` (inloggen met plaatjescode) en `youtube-lookup`
  (kanaal opzoeken). Ook automatisch uitgerold vanaf `main`.

## Instellingen

| Waar | Naam | Waarde |
| --- | --- | --- |
| Vercel (omgevingsvariabele) | `VITE_SUPABASE_URL` | `https://pnudjevqmhnqdcarcuor.supabase.co` |
| Vercel (omgevingsvariabele) | `VITE_SUPABASE_PUBLISHABLE_KEY` | de publishable key (openbaar) |
| Supabase, Edge Functions, Secrets | `YOUTUBE_API_KEY` | sleutel van de YouTube Data API (optioneel; zonder sleutel plakken ouders de kanaal-link met `/channel/UC…`) |
| Supabase, Edge Functions, Secrets | `ALLOWED_ORIGINS` | `https://app.nestmundo.com` (optioneel, dit is de standaard) |

## Lokaal draaien

```bash
npm install
npm run dev
```
