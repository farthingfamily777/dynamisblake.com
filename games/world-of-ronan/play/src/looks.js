// A World of Ronan — Races, body builds, height scale, and seeded NPC looks (APOG-5)
import { mulberry32 } from "./utils.js";

export const RACES = [
  { id: "human", name: "Human", lore: "Adaptable folk of the Ronan heartland." },
  { id: "sablewind", name: "SableWind", lore: "Blended African, Middle Eastern, Native American, and Mestizo/Aztec heritage." },
  { id: "nordic", name: "Nordic", lore: "Tall northern folk of the snow peaks." },
  { id: "orc", name: "Orc", lore: "Towering warrior clans with proud tusks." },
  { id: "dwarf", name: "Dwarf", lore: "Stocky, stout mountain crafters." },
];
export const RACE_IDS = RACES.map((r) => r.id);

export const STYLES = [
  { id: "masculine", name: "Masculine" },
  { id: "feminine", name: "Feminine" },
];

export const BUILDS = [
  { id: "wiry", name: "Wiry" },
  { id: "athletic", name: "Athletic" },
  { id: "sturdy", name: "Sturdy" },
  { id: "muscular", name: "Muscular" },
  { id: "heavy", name: "Heavy" },
];
export const BUILD_IDS = BUILDS.map((b) => b.id);

// World height (out of 10) for Height Scale 1..5, per race.
export const HEIGHT_TABLE = {
  dwarf: [3, 3.5, 4, 4.5, 5],
  human: [6, 6.5, 7, 7.5, 8],
  sablewind: [7.5, 8, 8.5, 9, 10],
  nordic: [8.5, 9, 9.5, 9.75, 10],
  orc: [8.5, 9, 9.5, 9.75, 10],
};

export function worldHeight(race, heightScale) {
  const table = HEIGHT_TABLE[race] || HEIGHT_TABLE.human;
  const i = Math.max(1, Math.min(5, Math.round(heightScale || 3))) - 1;
  return table[i];
}

export function heightLabel(race, heightScale) {
  const h = worldHeight(race, heightScale);
  const txt = Number.isInteger(h) ? String(h) : h.toFixed(2).replace(/0$/, "");
  return "Height " + heightScale + "/5 (Size " + txt + "/10)";
}

// Race skin palettes (natural tones used for NPCs).
export const RACE_SKINS = {
  human: ["#fde4cc", "#f8d3b4", "#f1c29b", "#e6b087", "#dba073", "#ce8e5e", "#be7c4b", "#a9693c"],
  sablewind: ["#a9693c", "#92552d", "#7b4322", "#63341a", "#4e2814", "#8a5230", "#6f3f24", "#b5764a"],
  nordic: ["#fde4cc", "#f8d3b4", "#f4d8c8", "#f1c29b", "#e8c49a", "#e6b087"],
  orc: ["#7f9a55", "#6b8a45", "#8a9a4e", "#5f7d4a", "#9a8a4a", "#6f7f3e", "#a08a52", "#587048"],
  dwarf: ["#f1c29b", "#e6b087", "#dba073", "#ce8e5e", "#be7c4b", "#e2b99e"],
};

// Wealthy / noble characters: 10% Heavy. Everyone else: 1% Heavy.
export const HEAVY_CHANCE_WEALTHY = 0.10;
export const HEAVY_CHANCE_COMMON = 0.01;

const WEALTHY_RE = /merchant|factor|trade lord|noble|lord|lady|emissary|council|duke|duchess|baron|count|wealthy|magnate/i;

export function isWealthyNpc(info = {}) {
  if (info.wealthy === true) return true;
  const text = [info.trade, info.role, info.title, info.name].filter(Boolean).join(" ");
  if (WEALTHY_RE.test(text)) return true;
  if (info.role === "keeper" && (info.buildingType === "shop" || info.buildingType === "rcc")) return true;
  return false;
}

export function rollBodyBuild(rng, wealthy) {
  const chance = wealthy ? HEAVY_CHANCE_WEALTHY : HEAVY_CHANCE_COMMON;
  if (rng() < chance) return "heavy";
  return BUILD_IDS[Math.floor(rng() * 4)];
}

export function rollRace(rng, house) {
  const r = rng();
  if (house === "House SableWind") {
    if (r < 0.62) return "sablewind";
    if (r < 0.76) return "human";
    if (r < 0.84) return "nordic";
    if (r < 0.92) return "orc";
    return "dwarf";
  }
  if (r < 0.46) return "human";
  if (r < 0.60) return "sablewind";
  if (r < 0.75) return "nordic";
  if (r < 0.87) return "orc";
  return "dwarf";
}

const NPC_HAIR = ["#241c18", "#473122", "#6e4727", "#9a6633", "#c49448", "#d9b76c", "#963e24", "#b85028", "#6f737a", "#b4b8bf", "#302838"];
const NPC_TUNIC = ["#386cb0", "#b8443a", "#3e8a52", "#8e54a4", "#c8862e", "#2e7f88", "#687838", "#a44a6e", "#4b5c78", "#9e5c34"];

/** Deterministic look for an NPC from its seed. */
export function rollNpcLook(seed, info = {}) {
  const s = (Number(seed) || 1) >>> 0;
  const rng = mulberry32((s ^ 0x5bd1e995) >>> 0);
  const wealthy = isWealthyNpc(info);
  const race = rollRace(rng, info.house);
  const style = rng() < 0.5 ? "feminine" : "masculine";
  const build = rollBodyBuild(rng, wealthy);
  const heightScale = 1 + Math.floor(rng() * 5);
  const skins = RACE_SKINS[race];
  const skin = skins[Math.floor(rng() * skins.length)];
  const hairColor = NPC_HAIR[Math.floor(rng() * NPC_HAIR.length)];
  let hairStyle;
  if (style === "feminine") hairStyle = [2, 3, 5, 9, 9, 4][Math.floor(rng() * 6)];
  else hairStyle = [0, 1, 0, 3, 5, 6, 7][Math.floor(rng() * 7)];
  const tunic = NPC_TUNIC[Math.floor(rng() * NPC_TUNIC.length)];
  return {
    race, style, build, heightScale, skin, hairColor, hairStyle, tunic, wealthy,
    eyes: Math.floor(rng() * 100), nose: Math.floor(rng() * 100), mouth: Math.floor(rng() * 100),
  };
}
