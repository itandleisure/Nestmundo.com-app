// Live bijwerken bij Samen spelen via Realtime Broadcast.
// De database (trigger samen_sein) stuurt na elke zet een klein seintje naar "samen:<kind-id>" van beide spelers:
// alleen welk spel en welke versie, nooit de spelstand. Het kanaal is privé: de database laat alleen het kind zelf
// (en zijn ouders niet) meeluisteren (policy op realtime.messages). Broadcast kost de database niets per luisteraar,
// anders dan het oude "luisteren naar tabelwijzigingen", dus dit blijft licht met heel veel gezinnen tegelijk.
// Eén kanaal per kind, gedeeld door alle schermen die meeluisteren (lijst en open spel).
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "./supabase";

export interface SamenSein { id: string; versie: number }
type Luisteraar = (s: SamenSein) => void;

const kanalen = new Map<string, { kanaal: RealtimeChannel; luisteraars: Set<Luisteraar> }>();

export function luisterSamen(memberId: string, fn: Luisteraar): () => void {
  let k = kanalen.get(memberId);
  if (!k) {
    const luisteraars = new Set<Luisteraar>();
    const kanaal = supabase.channel(`samen:${memberId}`, { config: { private: true } })
      .on("broadcast", { event: "partij" }, ({ payload }) => {
        const s = payload as SamenSein;
        if (s && typeof s.id === "string") luisteraars.forEach((l) => l(s));
      })
      .subscribe();
    k = { kanaal, luisteraars };
    kanalen.set(memberId, k);
  }
  k.luisteraars.add(fn);
  return () => {
    const nu = kanalen.get(memberId);
    if (!nu) return;
    nu.luisteraars.delete(fn);
    if (nu.luisteraars.size === 0) { supabase.removeChannel(nu.kanaal); kanalen.delete(memberId); }
  };
}
