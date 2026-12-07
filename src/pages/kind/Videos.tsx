import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../lib/session";
import { supabase } from "../../lib/supabase";
import { fmtMin, usePlaytimeMeter } from "../../lib/playtime";
import TimeUp from "../../components/TimeUp";

interface Channel { id: string; channel_id: string; title: string; thumbnail_url: string | null; member_ids: string[] }

// Speelt de nieuwste filmpjes van een kanaal af in de officiële YouTube-speler
// (youtube-nocookie.com). Logo en advertenties van YouTube blijven zichtbaar.
function playerUrl(channelId: string) {
  const uploads = "UU" + channelId.slice(2);
  const p = new URLSearchParams({ list: uploads, rel: "0", playsinline: "1", hl: "nl" });
  return `https://www.youtube-nocookie.com/embed/videoseries?${p}`;
}

export default function Videos() {
  const { member } = useSession();
  const [channels, setChannels] = useState<Channel[]>([]);
  const [current, setCurrent] = useState<Channel | null>(null);
  const remaining = usePlaytimeMeter(member?.id, "videos", current !== null);

  // Alleen kanalen die voor deze persoon aan staan (ook als een ouder zelf kijkt of meekijkt als kind).
  useEffect(() => {
    if (!member) return;
    supabase.from("youtube_channels").select("id, channel_id, title, thumbnail_url, member_ids").order("title")
      .then(({ data }) => setChannels(((data as Channel[]) ?? []).filter((c) => c.member_ids?.includes(member.id))));
  }, [member?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="wrap">
      <div className="row" style={{ justifyContent: "space-between", margin: ".5rem 0 1rem" }}>
        {current ? <button className="link" onClick={() => setCurrent(null)}>← Andere kanalen</button> : <Link to="/kind">← Terug</Link>}
        {current && <span className="clock">⏰ {fmtMin(remaining)}</span>}
      </div>
      {!current && <>
        <h1>📺 Filmpjes</h1>
        {channels.length === 0 ? <p>Er staan nog geen kanalen aan. Vraag papa of mama om kanalen aan te zetten.</p> :
          <div className="tiles">
            {channels.map((c) => (
              <button key={c.id} className="tile" onClick={() => setCurrent(c)}>
                {c.thumbnail_url ? <img src={c.thumbnail_url} alt="" width={88} height={88} style={{ borderRadius: "50%" }} /> : <span className="big-emoji">📺</span>}
                {c.title}
              </button>
            ))}
          </div>}
      </>}
      {current && remaining !== 0 && <>
        <h2>{current.title}</h2>
        <div className="player">
          <iframe src={playerUrl(current.channel_id)} title={current.title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin" />
        </div>
      </>}
      {current && remaining === 0 && <TimeUp />}
    </div>
  );
}
