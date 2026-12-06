import { Link } from "react-router-dom";

export default function TimeUp() {
  return (
    <div className="overlay">
      <div className="card" style={{ textAlign: "center" }}>
        <div className="big-emoji">⏰</div>
        <h2>De speeltijd is op</h2>
        <p>Wil je meer spelen? Ga iets leren en verdien extra speeltijd!</p>
        <div className="row" style={{ justifyContent: "center" }}>
          <Link className="btn terra" to="/kind/leren">📚 Leren</Link>
          <Link className="btn secondary" to="/kind">Terug</Link>
        </div>
      </div>
    </div>
  );
}
