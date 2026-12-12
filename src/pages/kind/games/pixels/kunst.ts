import { vertaald } from "../../../../lib/taalpakket";
// Eigen illustraties voor Pixelnest (6-12 jaar), gemaakt voor Nestmundo. Ze zitten als tekst in de app,
// zodat ze ook zonder internet werken. Bij het spelen worden ze omgezet naar vakjes (zie illustratie.ts).
import draak from "./kunst/draak.svg?raw";
import astronaut from "./kunst/astronaut.svg?raw";
import haai from "./kunst/haai.svg?raw";
import robot from "./kunst/robot.svg?raw";
import tijger from "./kunst/tijger.svg?raw";
import trex from "./kunst/trex.svg?raw";
import papegaai from "./kunst/papegaai.svg?raw";
import kasteel from "./kunst/kasteel.svg?raw";
import octopus from "./kunst/octopus.svg?raw";
import raceauto from "./kunst/raceauto.svg?raw";
import uil from "./kunst/uil.svg?raw";

export interface Kunstwerk { id: string; naam: { nl: string; es: string; en: string }; src: string }

const url = (svg: string) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);

export const KUNST: Kunstwerk[] = [
  { id: "k-draak", naam: vertaald("spel.kunst.een-draak"), src: url(draak) },
  { id: "k-astronaut", naam: vertaald("spel.kunst.een-astronaut"), src: url(astronaut) },
  { id: "k-haai", naam: vertaald("spel.kunst.een-haai"), src: url(haai) },
  { id: "k-robot", naam: vertaald("spel.kunst.een-robot"), src: url(robot) },
  { id: "k-tijger", naam: vertaald("spel.kunst.een-tijger"), src: url(tijger) },
  { id: "k-trex", naam: vertaald("spel.kunst.een-dinosaurus"), src: url(trex) },
  { id: "k-papegaai", naam: vertaald("spel.kunst.een-papegaai"), src: url(papegaai) },
  { id: "k-kasteel", naam: vertaald("spel.kunst.een-kasteel"), src: url(kasteel) },
  { id: "k-octopus", naam: vertaald("spel.kunst.een-octopus"), src: url(octopus) },
  { id: "k-raceauto", naam: vertaald("spel.kunst.een-raceauto"), src: url(raceauto) },
  { id: "k-uil", naam: vertaald("spel.kunst.een-uil"), src: url(uil) },
];
