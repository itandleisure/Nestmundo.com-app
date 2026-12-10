import { useOnline } from "../lib/online";

// Smalle balk bovenaan zolang er geen internet is (bijv. vliegtuigstand).
export default function OfflineBalk() {
  const online = useOnline();
  if (online) return null;
  return <div className="offline-balk" role="status">📴 Geen internet. Grijze onderdelen werken weer zodra je online bent.</div>;
}
