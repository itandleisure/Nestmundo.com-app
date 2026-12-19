import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../lib/session";
import { supabase } from "../../lib/supabase";
import { fmtMin, usePlaytimeMeter } from "../../lib/playtime";
import TimeUp from "../../components/TimeUp";
import Welkom from "../../huisstijl/Welkom";
import { VakIcoon } from "../../huisstijl/Iconen";
import { huidigeLeesTaal, ui } from "../../lib/taalpakket";

interface Channel { id: string; channel_id: string; title: string; thumbnail_url: string | null; member_ids: string[] }
interface Video { id: string; title: string; thumbnail: string }
interface Lijst { videos: Video[]; shorts: Video[] }

// Eén filmpje in de officiële YouTube-speler (youtube-nocookie.com). Logo en advertenties blijven zichtbaar.
function videoUrl(id: string) {
  const p = new URLSearchParams({ rel: "0", playsinline: "1", autoplay: "1", hl: huidigeLeesTaal() });
  return `https://www.youtube-nocookie.com/embed/${id}?${p}`;
}
// Reserve als de lijst niet geladen kan worden: de gewone filmpjes van het kanaal (zonder Shorts) achter elkaar.
function reserveUrl(channelId: string) {
  const p = new URLSearchParams({ list: "UULF" + channelId.slice(2), rel: "0", playsinline: "1", hl: huidigeLeesTaal() });
  return `https://www.youtube-nocookie.com/embed/videoseries?${p}`;
}

export default function Videos() {
  const { member } = useSession();
  const [channels, setChannels] = useState<Channel[]>([]);
  const [channel, setChannel] = useState<Channel | null>(null);
  const [lijst, setLijst] = useState<Lijst | null | "laden" | "fout">(null);
  const [soort, setSoort] = useState<"videos" | "shorts">("videos");
  const [video, setVideo] = useState<Video | "reserve" | null>(null);
  // Voor het overzicht van de ouders: welk kanaal en welk filmpje.
  const remaining = usePlaytimeMeter(member?.id, "videos", video !== null,
    { wat: channel?.channel_id, titel: video && video !== "reserve" ? video.title : null });

  // Alleen kanalen die voor deze persoon aan staan (ook als een ouder zelf kijkt of meekijkt als kind).
  useEffect(() => {
    if (!member) return;
    supabase.from("youtube_channels").select("id, channel_id, title, thumbnail_url, member_ids").order("title")
      .then(({ data }) => setChannels(((data as Channel[]) ?? []).filter((c) => c.member_ids?.includes(member.id))));
  }, [member?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function open(c: Channel) {
    setChannel(c); setVideo(null); setSoort("videos"); setLijst("laden");
    const { data, error } = await supabase.functions.invoke("youtube-videos", { body: { channel_id: c.channel_id } });
    const l = data as Lijst | null;
    if (error || !l || (!l.videos?.length && !l.shorts?.length)) { setLijst("fout"); return; }
    setLijst(l);
    if (!l.videos.length) setSoort("shorts");
  }

  const terug = video ? () => setVideo(null) : channel ? () => { setChannel(null); setLijst(null); } : null;
  const items = lijst && typeof lijst === "object" ? lijst[soort] : [];

  return (
    <div className="wrap">
      <div className="row" style={{ justifyContent: "space-between", margin: ".5rem 0 1rem" }}>
        {terug ? <button className="link" onClick={terug}>← {video ? ui("ui.kind.videos.andere_filmpjes") : ui("ui.kind.videos.andere_kanalen")}</button> : <Link className="nest-terug" to="/kind">{ui("ui.kind.videos.terug")}</Link>}
        {video && remaining != null && <span className="clock">⏰ {fmtMin(remaining)}</span>}
      </div>

      {!channel && <>
        <Welkom maatje="kiko" tekst={ui("ui.kind.videos.welk_filmpje_kijken_we")} sub={ui("ui.kind.videos.alleen_kanalen_van_papa_mama")} rechts={<VakIcoon naam="filmpjes" size={64} />} />
        {channels.length === 0 ? <p>{ui("ui.kind.videos.nog_geen_kanalen")}</p> :
          <div className="tiles">
            {channels.map((c) => (
              <button key={c.id} className="tile" onClick={() => open(c)}>
                {c.thumbnail_url ? <img src={c.thumbnail_url} alt="" width={88} height={88} style={{ borderRadius: "50%" }} /> : <span className="big-emoji">📺</span>}
                {c.title}
              </button>
            ))}
          </div>}
      </>}

      {channel && !video && <>
        <h1>{channel.title}</h1>
        {lijst === "laden" && <p className="muted">{ui("ui.kind.videos.filmpjes_laden")}</p>}
        {lijst === "fout" && <>
          <p className="muted">{ui("ui.kind.videos.lijst_lukt_niet")}</p>
          <button onClick={() => setVideo("reserve")}>{ui("ui.kind.videos.kijken")}</button>
        </>}
        {lijst && typeof lijst === "object" && <>
          {lijst.videos.length > 0 && lijst.shorts.length > 0 && <div className="row" style={{ marginBottom: ".75rem" }}>
            <button className={`chip ${soort === "videos" ? "on" : ""}`} onClick={() => setSoort("videos")}>{ui("ui.kind.videos.filmpjes")}</button>
            <button className={`chip ${soort === "shorts" ? "on" : ""}`} onClick={() => setSoort("shorts")}>📱 Shorts</button>
          </div>}
          <div className={`vidlist ${soort}`}>
            {items.map((v) => (
              <button key={v.id} className="vid" onClick={() => setVideo(v)}>
                <img src={v.thumbnail} alt="" loading="lazy" />
                <span>{v.title}</span>
              </button>
            ))}
          </div>
        </>}
      </>}

      {channel && video && remaining !== 0 && <>
        {video !== "reserve" && <h2>{video.title}</h2>}
        <div className="player">
          <iframe src={video === "reserve" ? reserveUrl(channel.channel_id) : videoUrl(video.id)}
            title={video === "reserve" ? channel.title : video.title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin" />
        </div>
      </>}
      {video && remaining === 0 && <TimeUp memberId={member?.id} />}
    </div>
  );
}
