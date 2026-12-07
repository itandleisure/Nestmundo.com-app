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
  { id: "k-draak", naam: { nl: "een draak", es: "un dragón", en: "a dragon" }, src: url(draak) },
  { id: "k-astronaut", naam: { nl: "een astronaut", es: "un astronauta", en: "an astronaut" }, src: url(astronaut) },
  { id: "k-haai", naam: { nl: "een haai", es: "un tiburón", en: "a shark" }, src: url(haai) },
  { id: "k-robot", naam: { nl: "een robot", es: "un robot", en: "a robot" }, src: url(robot) },
  { id: "k-tijger", naam: { nl: "een tijger", es: "un tigre", en: "a tiger" }, src: url(tijger) },
  { id: "k-trex", naam: { nl: "een dinosaurus", es: "un dinosaurio", en: "a dinosaur" }, src: url(trex) },
  { id: "k-papegaai", naam: { nl: "een papegaai", es: "un loro", en: "a parrot" }, src: url(papegaai) },
  { id: "k-kasteel", naam: { nl: "een kasteel", es: "un castillo", en: "a castle" }, src: url(kasteel) },
  { id: "k-octopus", naam: { nl: "een octopus", es: "un pulpo", en: "an octopus" }, src: url(octopus) },
  { id: "k-raceauto", naam: { nl: "een raceauto", es: "un coche de carreras", en: "a race car" }, src: url(raceauto) },
  { id: "k-uil", naam: { nl: "een uil", es: "un búho", en: "an owl" }, src: url(uil) },
];
