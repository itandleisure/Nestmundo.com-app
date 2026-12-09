import { useSession } from "../lib/session";
import { nestThema } from "./kleuren";
import "./huisstijl.css";

// Zet de dag- of avondsfeer om elk kinderscherm, volgens de leeftijdsgroep van het kind.
export default function KindSfeer({ children }: { children: React.ReactNode }) {
  const { member } = useSession();
  return <div className={`nest-sfeer ${nestThema(member?.age_band)}`}>{children}</div>;
}
