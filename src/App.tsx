import { useEffect } from "react";
import Beheer from "./pages/ouder/Beheer";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { getPreviewId, useSession } from "./lib/session";
import KidPreview from "./components/KidPreview";
import KindSfeer from "./huisstijl/KindSfeer";
import { isParent } from "./lib/supabase";
import Login from "./pages/Login";
import ResetPassword from "./pages/ResetPassword";
import AcceptInvite from "./pages/AcceptInvite";
import Speelvriend from "./pages/Speelvriend";
import Onboarding from "./pages/ouder/Onboarding";
import ParentHome from "./pages/ouder/ParentHome";
import PartnerOverzicht from "./pages/PartnerOverzicht";
import { bewaardeRefKoppelen } from "./lib/aanbrengen";
import SpeelvriendHome from "./pages/ouder/SpeelvriendHome";
import ChildSettings from "./pages/ouder/ChildSettings";
import AddChild from "./pages/ouder/AddChild";
import Channels from "./pages/ouder/Channels";
import Invite from "./pages/ouder/Invite";
import Device from "./pages/ouder/Device";
import Support from "./pages/ouder/Support";
import Abonnement from "./pages/ouder/Abonnement";
import GrandparentHome from "./pages/GrandparentHome";
import KidPicker from "./pages/kind/KidPicker";
import KidHome from "./pages/kind/KidHome";
import Learn from "./pages/kind/Learn";
import StickerBook from "./pages/kind/StickerBook";
import Games from "./pages/kind/Games";
import Videos from "./pages/kind/Videos";
import Kassa from "./pages/kind/kassa/Kassa";
import Klok from "./pages/kind/klok/Klok";
import Plek from "./pages/Plek";
import MijnPlekFotos from "./pages/ouder/MijnPlekFotos";
import Uitjes from "./pages/ouder/Uitjes";
import Tekenen from "./pages/kind/tekenen/Tekenen";
import TekenBoek from "./pages/TekenBoek";
import Tekeningen from "./pages/ouder/Tekeningen";
import Inzicht from "./pages/ouder/Inzicht";
import Verhuisgids from "./pages/ouder/Verhuisgids";
import Taalcoaches from "./pages/ouder/Taalcoaches";
import CoachLessen from "./pages/ouder/CoachLessen";
import CoachHome from "./pages/coach/CoachHome";
import Les from "./pages/Les";
import Community from "./pages/ouder/Community";
import Bedrijven from "./pages/ouder/Bedrijven";
import Prikbord from "./pages/ouder/Prikbord";
import SamenSpelenOuder from "./pages/ouder/SamenSpelenOuder";
import Voorlezen from "./pages/kind/voorlezen/Voorlezen";
import VerhaalVanDeDag from "./pages/kind/luisteren/VerhaalVanDeDag";
import VakPagina from "./pages/kind/vakken/Vak";
import Inspreken from "./pages/ouder/Inspreken";
import GastInspreken from "./pages/GastInspreken";
import { VerhuisHoofdstuk, VerhuisPad } from "./pages/kind/verhuizen/Verhuizen";
import Verhuisverhaal from "./pages/ouder/Verhuisverhaal";
import KlusjesOuder from "./pages/ouder/KlusjesOuder";
import Klusjes from "./pages/kind/klusjes/Klusjes";
import Spaarpot from "./pages/kind/klusjes/Spaarpot";
import Zinnen from "./pages/ouder/Zinnen";
import GastOpaOma from "./pages/OpaOma";
import OpaOmaOuder from "./pages/ouder/OpaOmaOuder";
import KindBellen, { BelOveral } from "./pages/kind/bellen/Bellen";

import TerugNaarApp from "./pages/TerugNaarApp";
import TvScherm from "./pages/kind/games/viertal/TvScherm";
import { Meedoen, SamenOpTv } from "./pages/kind/games/viertal/Meedoen";
import { TabletOuderWacht } from "./components/OuderOpTablet";
import { getDevice } from "./lib/device";
import HulpGesprek from "./components/HulpGesprek";

function Loading() {
  return <div className="wrap"><p className="muted">Even laden…</p></div>;
}

// Bepaalt per rol welk startscherm iemand krijgt.
function Home() {
  const { loading, session, member, family, coach } = useSession();
  const loc = useLocation();
  if (loading) return <Loading />;
  // Klaargezette kindertablet: zonder inlog naar het kinderscherm, niet naar e-mail en wachtwoord.
  // (Ook als Android Nestmundo herstart, bijvoorbeeld nadat het startscherm is gekozen.)
  if (!session) return <Navigate to={getDevice() ? "/kinderen" : "/inloggen"} replace state={{ from: loc.pathname }} />;
  if (!member && coach) return <Navigate to="/coach" replace />;
  if (!member) return <Navigate to="/welkom" replace />;
  if (member.role === "child") return <Navigate to="/kind" replace />;
  if (member.role === "grandparent") return <GrandparentHome />;
  if (!family?.onboarded_at) return <Navigate to="/welkom" replace />;
  if (family.soort === "speelvriend") return <SpeelvriendHome />;
  return <ParentHome />;
}

function ParentOnly({ children }: { children: React.ReactNode }) {
  const { loading, session, member } = useSession();
  const loc = useLocation();
  if (loading) return <Loading />;
  if (!session) return <Navigate to="/inloggen" replace state={{ from: loc.pathname + loc.search }} />;
  if (member && !isParent(member.role)) return <Navigate to="/" replace />;
  return <>{children}</>;
}

// Ingelogd gezinslid (ouder, opa/oma of kind).
function MemberOnly({ children }: { children: React.ReactNode }) {
  const { loading, session, member } = useSession();
  if (loading) return <Loading />;
  if (!session || !member) return <Navigate to="/" replace />;
  return <>{children}</>;
}

// Ouder of opa/oma.
function AdultOnly({ children }: { children: React.ReactNode }) {
  const { loading, session, member } = useSession();
  if (loading) return <Loading />;
  if (!session || !member || member.role === "child") return <Navigate to="/" replace />;
  return <>{children}</>;
}

// Ingelogd (gezinslid of coach); de database bepaalt wie welke les mag zien.
function SignedIn({ children }: { children: React.ReactNode }) {
  const { loading, session } = useSession();
  if (loading) return <Loading />;
  if (!session) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function ChildOnly({ children }: { children: React.ReactNode }) {
  const { loading, session, member } = useSession();
  if (loading) return <Loading />;
  if (session && member && isParent(member.role) && getPreviewId()) {
    return <div className="kid"><KidPreview><KindSfeer>{children}</KindSfeer></KidPreview></div>;
  }
  if (!session || member?.role !== "child") return <Navigate to="/kinderen" replace />;
  return <div className="kid"><KindSfeer>{children}</KindSfeer><BelOveral /></div>;
}

// Aanbrengen: een code uit een ?ref-link koppelen zodra een ouder met een gezin is ingelogd.
function RefKoppelen() {
  const { member, family } = useSession();
  const ouder = !!member && isParent(member.role) && !!family?.id;
  useEffect(() => { if (ouder) void bewaardeRefKoppelen(family!.id); }, [ouder, family?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export default function App() {
  return (
    <>
    <RefKoppelen />
    <HulpGesprek />
    <TabletOuderWacht />
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/inloggen" element={<Login />} />
      <Route path="/terug-naar-app" element={<TerugNaarApp />} />
      {/* Spellen voor 2 tot 4 spelers: de tv (niet ingelogd), meedoen met de QR-code, en een ouder die een spel begint. */}
      <Route path="/tv" element={<TvScherm />} />
      <Route path="/doe-mee/:kamer/:token" element={<Meedoen />} />
      <Route path="/samen-op-tv" element={<AdultOnly><SamenOpTv /></AdultOnly>} />
      <Route path="/wachtwoord" element={<ResetPassword />} />
      <Route path="/uitnodiging/:token" element={<AcceptInvite />} />
      <Route path="/speelvriend/:token" element={<Speelvriend />} />
      <Route path="/welkom" element={<ParentOnly><Onboarding /></ParentOnly>} />
      <Route path="/kind-toevoegen" element={<ParentOnly><AddChild /></ParentOnly>} />
      <Route path="/kinderen/:id" element={<ParentOnly><ChildSettings /></ParentOnly>} />
      <Route path="/beheer" element={<ParentOnly><Beheer /></ParentOnly>} />
      <Route path="/kanalen" element={<ParentOnly><Channels /></ParentOnly>} />
      <Route path="/uitnodigen" element={<ParentOnly><Invite /></ParentOnly>} />
      <Route path="/tablet" element={<ParentOnly><Device /></ParentOnly>} />
      <Route path="/verhuisgids" element={<ParentOnly><Verhuisgids /></ParentOnly>} />
      <Route path="/zinnen" element={<ParentOnly><Zinnen /></ParentOnly>} />
      <Route path="/community" element={<ParentOnly><Community /></ParentOnly>} />
      <Route path="/bedrijven" element={<ParentOnly><Bedrijven /></ParentOnly>} />
      <Route path="/prikbord" element={<ParentOnly><Prikbord /></ParentOnly>} />
      <Route path="/samenspelen" element={<ParentOnly><SamenSpelenOuder /></ParentOnly>} />
      <Route path="/checklist" element={<Navigate to="/verhuisgids" replace />} />
      <Route path="/taalcoaches" element={<ParentOnly><Taalcoaches /></ParentOnly>} />
      <Route path="/taalcoaches/lessen" element={<ParentOnly><CoachLessen /></ParentOnly>} />
      <Route path="/coach" element={<CoachHome />} />
      <Route path="/les/:id" element={<SignedIn><Les /></SignedIn>} />
      <Route path="/abonnement" element={<ParentOnly><Abonnement /></ParentOnly>} />
      <Route path="/hulp" element={<ParentOnly><Support /></ParentOnly>} />
      <Route path="/plek/:ref" element={<MemberOnly><Plek /></MemberOnly>} />
      <Route path="/uitjes" element={<AdultOnly><Uitjes /></AdultOnly>} />
      <Route path="/kaart" element={<Navigate to="/uitjes" replace />} />
      <Route path="/plekfotos" element={<AdultOnly><MijnPlekFotos /></AdultOnly>} />
      <Route path="/kinderen" element={<div className="kid nest-sfeer nest-dag"><KidPicker /></div>} />
      <Route path="/kind" element={<ChildOnly><KidHome /></ChildOnly>} />
      <Route path="/kind/verhaal" element={<ChildOnly><VerhaalVanDeDag /></ChildOnly>} />
      <Route path="/kind/leren" element={<ChildOnly><Learn /></ChildOnly>} />
      <Route path="/kind/leren/kassa" element={<ChildOnly><Kassa /></ChildOnly>} />
      <Route path="/kind/leren/klok" element={<ChildOnly><Klok /></ChildOnly>} />
      <Route path="/kind/leren/tekenen" element={<ChildOnly><Tekenen /></ChildOnly>} />
      <Route path="/kind/leren/voorlezen" element={<ChildOnly><Voorlezen /></ChildOnly>} />
      <Route path="/kind/leren/vak/:vak" element={<ChildOnly><VakPagina /></ChildOnly>} />
      <Route path="/opname/:token" element={<GastInspreken />} />
      <Route path="/partner/:token" element={<PartnerOverzicht />} />
      <Route path="/opa/:token" element={<GastOpaOma />} />
      <Route path="/opa-oma" element={<ParentOnly><OpaOmaOuder /></ParentOnly>} />
      <Route path="/kind/bellen" element={<ChildOnly><KindBellen /></ChildOnly>} />
      <Route path="/voorlezen" element={<AdultOnly><Inspreken /></AdultOnly>} />
      <Route path="/kind/tekenboek" element={<ChildOnly><TekenBoek kind /></ChildOnly>} />
      <Route path="/tekenboek" element={<AdultOnly><TekenBoek /></AdultOnly>} />
      <Route path="/tekeningen" element={<ParentOnly><Tekeningen /></ParentOnly>} />
      <Route path="/inzicht" element={<ParentOnly><Inzicht /></ParentOnly>} />
      <Route path="/kind/verhuizen" element={<ChildOnly><VerhuisPad /></ChildOnly>} />
      <Route path="/kind/verhuizen/:id" element={<ChildOnly><VerhuisHoofdstuk /></ChildOnly>} />
      <Route path="/verhuisverhaal" element={<ParentOnly><Verhuisverhaal /></ParentOnly>} />
      <Route path="/klusjes" element={<ParentOnly><KlusjesOuder /></ParentOnly>} />
      <Route path="/zakgeld" element={<Navigate to="/klusjes?tab=zakgeld" replace />} />
      <Route path="/kind/klusjes" element={<ChildOnly><Klusjes /></ChildOnly>} />
      <Route path="/kind/spaarpot" element={<ChildOnly><Spaarpot /></ChildOnly>} />
      <Route path="/kind/stickers" element={<ChildOnly><StickerBook /></ChildOnly>} />
      <Route path="/kind/spelletjes" element={<ChildOnly><Games /></ChildOnly>} />
      <Route path="/kind/filmpjes" element={<ChildOnly><Videos /></ChildOnly>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </>
  );
}
