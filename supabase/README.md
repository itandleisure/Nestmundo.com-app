# Supabase

- `migrations/` – de database. Wordt automatisch toegepast op het Supabase-project zodra een wijziging op `main` komt
  (GitHub-koppeling in Supabase: working directory `.`, branch `main`, "Deploy to production" aan).
- `functions/` – serverfuncties (`child-login`, `youtube-lookup`, `youtube-videos`, `vertaal-tips`, `search-console`, `testgezin-melding`, `ouder-melding`, `samenspelen`, `viertal`), ook automatisch uitgerold vanaf `main`.
- `config.toml` – alleen de functies en lokale testinstellingen; productie-instellingen (Auth e.d.) staan in het Supabase-dashboard.
