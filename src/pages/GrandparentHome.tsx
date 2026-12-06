import TopBar from "../components/TopBar";
import { useSession } from "../lib/session";

export default function GrandparentHome() {
  const { member, family } = useSession();
  return (
    <>
      <TopBar />
      <div className="wrap">
        <div className="card">
          <h1>Welkom, {member?.display_name}</h1>
          <p>Je bent lid van {family?.name}. Binnenkort kun je hier foto's en filmpjes van de kleinkinderen zien,
            samen spelletjes spelen en berichtjes sturen.</p>
        </div>
      </div>
    </>
  );
}
