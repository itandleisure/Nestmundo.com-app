// Uitslagen van leren (sommen, woordjes, klok, winkeltje) die offline gespeeld zijn bewaren we kort op dit apparaat (alleen kind-id en score),
// en sturen we door naar de server zodra er weer internet is. De server bepaalt de beloning.
import { supabase } from "./supabase";
import { metLimiet } from "./offline";
import type { Reward } from "../components/StarReward";

const KEY = "nm-kassa-wachtrij";   // oude naam laten staan: er kunnen nog uitslagen onder bewaard zijn
interface Pending { member_id: string; subject: string; correct: number; total: number }

function load(): Pending[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]") as Pending[]; } catch { return []; }
}
function save(list: Pending[]) {
  if (list.length) localStorage.setItem(KEY, JSON.stringify(list.slice(-20)));
  else localStorage.removeItem(KEY);
}

const isNetworkError = (msg: string) => !navigator.onLine || /fetch|network|load failed/i.test(msg);

export type RecordResult = Reward | "offline" | "error";

export async function recordShift(p: Pending): Promise<RecordResult> {
  if (!navigator.onLine) { save([...load(), p]); return "offline"; }
  const { data, error } = await metLimiet(supabase.rpc("record_learning", {
    p_member_id: p.member_id, p_subject: p.subject, p_correct: p.correct, p_total: p.total,
  }));
  if (error) {
    if (isNetworkError((error as { message: string }).message)) { save([...load(), p]); return "offline"; }
    return "error";
  }
  return data as Reward;
}

// Stuurt bewaarde uitslagen van dit kind door. Geeft het aantal nieuwe stickers terug.
export async function flushPending(memberId: string): Promise<number> {
  if (!navigator.onLine) return 0;
  const list = load();
  const mine = list.filter((x) => x.member_id === memberId);
  if (!mine.length) return 0;
  const rest = list.filter((x) => x.member_id !== memberId);
  let stickers = 0;
  for (const p of mine) {
    const { data, error } = await metLimiet(supabase.rpc("record_learning", {
      p_member_id: p.member_id, p_subject: p.subject, p_correct: p.correct, p_total: p.total,
    }));
    if (error && isNetworkError((error as { message: string }).message)) rest.push(p);
    else if ((data as { sticker: string | null } | null)?.sticker) stickers++;
  }
  save(rest);
  return stickers;
}
