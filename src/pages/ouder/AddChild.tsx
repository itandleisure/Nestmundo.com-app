import { useNavigate } from "react-router-dom";
import ChildForm from "../../components/ChildForm";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";

export default function AddChild() {
  const { family } = useSession();
  const nav = useNavigate();
  if (!family) return null;
  return (
    <>
      <TopBar />
      <div className="wrap" style={{ maxWidth: 620 }}>
        <div className="card">
          <h1>Kind toevoegen</h1>
          <ChildForm familyId={family.id} onDone={() => nav("/")} />
        </div>
      </div>
    </>
  );
}
