-- Samen spelen: zetten van de ander komen meteen binnen.
-- De app luistert live naar wijzigingen in samen_partijen (Realtime). Realtime stuurt een wijziging alleen door als
-- de gebruiker die rij zelf mag lezen. De policy "eigen partijen lezen" bestond al, maar de rol authenticated had
-- geen leesrecht op de tabel, dus kwam er nooit iets live binnen. De app viel terug op verversen elke 15 seconden
-- (en elke minuut in de lijst), waardoor een zet lang op zich liet wachten.
-- Alleen lezen, en via de policy alleen partijen waarin het eigen kind meespeelt. De spelstand zelf (waar de
-- bootjes liggen) staat in samen_staat en blijft alleen voor de server.
grant select on public.samen_partijen to authenticated;
