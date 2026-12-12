import { useOnline } from "../lib/online";
import { ui } from "../lib/taalpakket";

// Smalle balk bovenaan zolang er geen internet is (bijv. vliegtuigstand).
export default function OfflineBalk() {
  const online = useOnline();
  if (online) return null;
  return <div className="offline-balk" role="status">{ui("ui.comp.offlinebalk.geen_internet_grijze_onderdelen_werken")}</div>;
}
