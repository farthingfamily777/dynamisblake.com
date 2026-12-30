// A World of Ronan — Customizable 90s comic-style pixel hero, front and back views
// Realistically proportioned (~7 heads tall) characters with races, styles, body builds.
import { faceAtlases } from "./faces.js";
import { storageGet } from "./utils.js";
import { RACE_IDS, BUILD_IDS, worldHeight } from "./looks.js";
import { paintCharacter, paintFace } from "./painted.js";

export const HERO_KEY = "casa_remake_hero_v1";
// Index 8 is reserved for the citizen pilgrim cap.
export const HAIR_STYLES = [
  "Short", "Spiky", "Long", "Bob", "Curly", "Ponytail", "Top Bun", "Bald", "Rogue Waves",
  "Slick Back", "Side Part", "Swept Auburn", "Wild Spiked", "Long Flowing", "Short Crop",
];
export const HAIR_STYLE_IDS = [0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15];

export const SKINS = [
  ["Porcelain", "#fde4cc"], ["Light", "#f8d3b4"], ["Peach", "#f1c29b"], ["Warm", "#e6b087"],
  ["Golden", "#dba073"], ["Tan", "#ce8e5e"], ["Bronze", "#be7c4b"], ["Brown", "#a9693c"],
  ["Deep Brown", "#92552d"], ["Umber", "#7b4322"], ["Espresso", "#63341a"], ["Ebony", "#4e2814"],
  ["Orc Olive", "#7f9a55"], ["Orc Emerald", "#5f8a4a"], ["Orc Bronze", "#9a8a4a"],
  ["Rose", "#f28b8b"], ["Red", "#e05252"], ["Orange", "#f5a04a"], ["Yellow", "#f2dc62"],
  ["Lime", "#b5dc62"], ["Green", "#62bd72"], ["Teal", "#4fc2b5"], ["Sky", "#72c5f0"],
  ["Blue", "#5b82e0"], ["Indigo", "#7565c8"], ["Violet", "#ae78d8"], ["Pink", "#ef91c5"],
];

export const HAIRS = [
  ["Black", "#241c18"], ["Dark Brown", "#473122"], ["Brown", "#6e4727"], ["Chestnut", "#9a6633"],
  ["Honey", "#c49448"], ["Blonde", "#d9b76c"], ["Strawberry Blond", "#c98a4e"], ["Auburn", "#963e24"], ["Red", "#c4522c"],
  ["Gray", "#777b83"], ["White", "#e4e1d8"], ["Green", "#3f9b62"], ["Teal", "#2f9eaa"],
  ["Blue", "#3e65c4"], ["Purple", "#8a4fb5"], ["Pink", "#dc6fa8"],
];

export const TUNICS = [
  ["Green", "#3e8a52"], ["Red", "#b8443a"], ["Orange", "#d9782f"], ["Gold", "#d4a72e"],
  ["Teal", "#2e7f88"], ["Blue", "#386cb0"], ["Navy", "#34416f"], ["Purple", "#8e54a4"],
  ["Pink", "#c95d91"], ["Brown", "#8a5a34"], ["Cream", "#e8dfc8"], ["Charcoal", "#3e3d45"],
];

// Starter armor looks. The full paper-doll and shop system comes later.
export const ARMORS = [
  { id: "leather", name: "Leather Jerkin" },
  { id: "chain", name: "Chainmail" },
  { id: "plate", name: "Steel Plate" },
  { id: "robes", name: "Mage Robes" },
  { id: "rogue", name: "Rogue Hood & Cloak" },
  { id: "duster", name: "Cajun-Rogue Duster" },
  { id: "visor", name: "Visor Captain" },
  { id: "scholar", name: "Scholar Casual" },
  { id: "reporter", name: "Gentleman Reporter" },
  { id: "billionaire", name: "Noble Billionaire" },
  { id: "paladin", name: "Caped Paladin" },
  { id: "denim", name: "Denim Wanderer" },
];
export const BEARDS = [
  { id: "none", name: "None" },
  { id: "ginger", name: "Full Ginger Beard" },
  { id: "brown", name: "Short Brown Beard" },
  { id: "goatee", name: "Goatee" },
];
export const BEARD_IDS = BEARDS.map((b) => b.id);
export const HEADWEAR = [
  { id: "none", name: "None" },
  { id: "bandana", name: "Paisley Bandana" },
];
export const HEADWEAR_IDS = HEADWEAR.map((h) => h.id);
// One-tap look: Blake, drawn as a flattering heroic 90s animated-series cartoon.
export const BLAKE_PRESET = {
  race: "human", style: "masculine", build: "sturdy", heightScale: 3,
  skin: "#f8d3b4", hairStyle: 15, hairColor: "#c98a4e",
  beard: "ginger", headwear: "bandana", armor: "denim", tunic: "#34416f",
  eyes: 1, nose: 6, mouth: 3,
};
export const ARMOR_IDS = ARMORS.map((a) => a.id);

export const DEFAULT_HERO = {
  eyes: 1, mouth: 3, nose: 4,
  skin: "#f1c29b", hairStyle: 0, hairColor: "#6e4727", tunic: "#3e8a52",
  race: "human", style: "masculine", build: "athletic", heightScale: 3,
  armor: "leather",
  beard: "none", headwear: "none",
};

function intIn(v, lo, hi, fallback) {
  return Number.isInteger(v) && v >= lo && v <= hi ? v : fallback;
}
function colorIn(v, fallback) {
  return typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) && !v.includes("666") ? v.toLowerCase() : fallback;
}
function pickIn(v, list, fallback) {
  return list.includes(v) ? v : fallback;
}
export function sanitizeHero(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const d = DEFAULT_HERO;
  return {
    eyes: intIn(r.eyes, 0, 99, d.eyes),
    mouth: intIn(r.mouth, 0, 99, d.mouth),
    nose: intIn(r.nose, 0, 99, d.nose),
    skin: colorIn(r.skin, d.skin),
    hairStyle: HAIR_STYLE_IDS.includes(r.hairStyle) || r.hairStyle === 8 ? r.hairStyle : d.hairStyle,
    hairColor: colorIn(r.hairColor, d.hairColor),
    tunic: colorIn(r.tunic, d.tunic),
    armor: pickIn(r.armor, ARMOR_IDS, d.armor),
    race: pickIn(r.race, RACE_IDS, d.race),
    style: pickIn(r.style, ["masculine", "feminine"], d.style),
    build: pickIn(r.build, BUILD_IDS, d.build),
    heightScale: intIn(r.heightScale, 1, 5, d.heightScale),
    beard: pickIn(r.beard, BEARD_IDS, d.beard),
    headwear: pickIn(r.headwear, HEADWEAR_IDS, d.headwear),
  };
}

let savedHero = sanitizeHero(storageGet(HERO_KEY, DEFAULT_HERO));
export function getHero() { return { ...savedHero }; }
export function saveHero(config) {
  const clean = sanitizeHero(config);
  try {
    window.localStorage.setItem(HERO_KEY, JSON.stringify(clean));
  } catch {
    return false;
  }
  savedHero = clean;
  return true;
}

export function randomHero() {
  const any = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const style = Math.random() < 0.5 ? "feminine" : "masculine";
  return {
    eyes: Math.floor(Math.random() * 100),
    mouth: Math.floor(Math.random() * 100),
    nose: Math.floor(Math.random() * 100),
    skin: any(SKINS)[1],
    hairStyle: style === "feminine" ? any([2, 3, 5, 9, 12, 14]) : any(HAIR_STYLE_IDS),
    hairColor: any(HAIRS)[1],
    tunic: any(TUNICS)[1],
    armor: any(ARMOR_IDS),
    race: any(RACE_IDS),
    style,
    build: any(BUILD_IDS),
    heightScale: 1 + Math.floor(Math.random() * 5),
  };
}

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(hex, target, t) {
  const c = rgb(hex).map((v, i) => Math.round(v + (target[i] - v) * t));
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
}
const dark = (hex, t = 0.25) => mix(hex, [24, 16, 20], t);
const light = (hex, t = 0.22) => mix(hex, [255, 255, 255], t);
function luminance(hex) {
  const [r, g, b] = rgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

const featureCache = new Map();
function getFeature(kind, index, mood) {
  const key = kind + ":" + index + ":" + mood;
  if (featureCache.has(key)) return featureCache.get(key);
  const img = faceAtlases[kind];
  if (!img) return null;
  const cw = kind === "noses" ? 16 : 24;
  const c = document.createElement("canvas");
  c.width = cw;
  c.height = 12;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, mood * cw, index * 12, cw, 12, 0, 0, cw, 12);
  const data = ctx.getImageData(0, 0, cw, 12).data;
  let x0 = cw, y0 = 12, x1 = -1, y1 = -1;
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < cw; x++) {
      if (data[(y * cw + x) * 4 + 3] > 0) {
        x0 = Math.min(x0, x); y0 = Math.min(y0, y);
        x1 = Math.max(x1, x); y1 = Math.max(y1, y);
      }
    }
  }
  if (x1 < 0) return null;
  const out = document.createElement("canvas");
  out.width = x1 - x0 + 1;
  out.height = y1 - y0 + 1;
  out.getContext("2d").drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  featureCache.set(key, out);
  return out;
}

// Place each feature in its own band, preserving its proportions.
function placeFeature(ctx, kind, index, mood, cx, centerY, maxW, maxH, skin, zoom) {
  const f = getFeature(kind, index, mood);
  if (!f) return;
  const scale = Math.min(zoom, maxW / f.width, maxH / f.height);
  const w = Math.max(1, Math.round(f.width * scale));
  const h = Math.max(1, Math.round(f.height * scale));
  const x = Math.round(cx - w / 2);
  const y = Math.round(centerY - h / 2);
  if (kind === "noses" || (kind === "mouths" && luminance(skin) < 0.36)) {
    const tinted = document.createElement("canvas");
    tinted.width = f.width;
    tinted.height = f.height;
    const t = tinted.getContext("2d");
    t.drawImage(f, 0, 0);
    const id = t.getImageData(0, 0, f.width, f.height);
    const noseColor = luminance(skin) < 0.36 ? light(skin, 0.42) : dark(skin, 0.48);
    const nc = rgb(noseColor);
    for (let i = 0; i < id.data.length; i += 4) {
      if (!id.data[i + 3]) continue;
      if (kind === "noses") {
        const bright = id.data[i] > 220 && id.data[i + 1] > 190;
        if (!bright) {
          id.data[i] = nc[0]; id.data[i + 1] = nc[1]; id.data[i + 2] = nc[2];
          id.data[i + 3] = 255;
        }
      } else {
        const r = id.data[i], g = id.data[i + 1], b = id.data[i + 2];
        if (!(r > 225 && g > 215 && b > 195)) {
          id.data[i] = Math.min(255, Math.round(r + (255 - r) * 0.42));
          id.data[i + 1] = Math.min(255, Math.round(g + (220 - g) * 0.42));
          id.data[i + 2] = Math.min(255, Math.round(b + (200 - b) * 0.42));
        }
      }
    }
    t.putImageData(id, 0, 0);
    ctx.drawImage(tinted, x, y, w, h);
  } else {
    ctx.drawImage(f, x, y, w, h);
  }
}

export const CHAR_W = 144;
export const CHAR_H = 168;

// 90s comic ink: flat two-tone cel shadow block on the lower-right of each form,
// a thin matte rim light on the upper-left, and a bold 2px ink contour.
function comicInk(ctx) {
  const W = CHAR_W, H = CHAR_H;
  const id = ctx.getImageData(0, 0, W, H);
  const d = id.data;
  const src = new Uint8ClampedArray(d);
  const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && src[(y * W + x) * 4 + 3] > 0;
  const lum = (i) => (src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!solid(x, y)) continue;
      const i = (y * W + x) * 4;
      if (lum(i) < 36) continue;
      const nearEdge = (sx, sy, ks) => ks.some((k) => !solid(x + sx * k, y + sy * k));
      const shadow = nearEdge(1, 0, [3, 5]) || nearEdge(0, 1, [3, 5]) || nearEdge(1, 1, [3, 4]);
      const rim = nearEdge(-1, 0, [2]) || nearEdge(0, -1, [2]);
      if (shadow && !rim) {
        d[i] = Math.round(src[i] * 0.7); d[i + 1] = Math.round(src[i + 1] * 0.68); d[i + 2] = Math.round(src[i + 2] * 0.72);
      } else if (rim && !shadow) {
        d[i] = Math.min(255, Math.round(src[i] * 1.1 + 8)); d[i + 1] = Math.min(255, Math.round(src[i + 1] * 1.1 + 8)); d[i + 2] = Math.min(255, Math.round(src[i + 2] * 1.08 + 6));
      }
    }
  }
  const filled = (x, y) => x >= 0 && y >= 0 && x < W && y < H && src[(y * W + x) * 4 + 3] > 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (filled(x, y)) continue;
      let hit = false;
      for (let dy = -2; dy <= 2 && !hit; dy++) for (let dx = -2; dx <= 2; dx++) {
        if ((dx === 0 && dy === 0) || Math.abs(dx) + Math.abs(dy) > 2) continue;
        if (filled(x + dx, y + dy)) { hit = true; break; }
      }
      if (hit) { d[i * 4] = 22; d[i * 4 + 1] = 17; d[i * 4 + 2] = 13; d[i * 4 + 3] = 255; }
    }
  }
  ctx.putImageData(id, 0, 0);
}
function addOutline(ctx) { comicInk(ctx); }

// Body-build shape multipliers: shoulders, chest, waist, hips, arm thickness, leg thickness.
// NPCs/companions keep the classic starting-point proportions; the Player Character gets
// the chosen 90s animated-series heroic proportions (Bruce Timm / X-Men TAS / Spider-Man TAS).
const NPC_BUILD_SHAPE = {
  wiry:     { sh: 0.86, ch: 0.84, wa: 0.82, hp: 0.86, arm: 0.72, leg: 0.80 },
  athletic: { sh: 1.00, ch: 1.00, wa: 0.92, hp: 1.00, arm: 1.00, leg: 1.00 },
  sturdy:   { sh: 1.12, ch: 1.14, wa: 1.16, hp: 1.14, arm: 1.18, leg: 1.16 },
  muscular: { sh: 1.36, ch: 1.32, wa: 1.04, hp: 1.12, arm: 1.55, leg: 1.26 },
  heavy:    { sh: 2.05, ch: 2.45, wa: 2.95, hp: 2.45, arm: 2.30, leg: 1.75 },
};
const HERO_BUILD_SHAPE = {
  wiry:     { sh: 0.88, ch: 0.86, wa: 0.86, hp: 0.88, arm: 0.82, leg: 0.84 },
  athletic: { sh: 1.00, ch: 1.00, wa: 0.94, hp: 1.00, arm: 1.00, leg: 1.00 },
  sturdy:   { sh: 1.10, ch: 1.12, wa: 1.18, hp: 1.12, arm: 1.14, leg: 1.12 },
  muscular: { sh: 1.24, ch: 1.22, wa: 1.00, hp: 1.08, arm: 1.32, leg: 1.18 },
  heavy:    { sh: 1.62, ch: 1.88, wa: 2.35, hp: 1.92, arm: 1.72, leg: 1.46 },
};

const CX = 72;
const BOTTOM = 165;

function isHeroConfig(raw) {
  if (!raw || typeof raw !== "object") return true;
  if (raw.isHero === true) return true;
  if (raw.isHero === false) return false;
  if (raw.wealthy !== undefined) return false;
  if (raw.outfit && raw.outfit !== "adventurer") return false;
  if (!raw.armor) return false;
  return true;
}

function layout(cfg) {
  const hero = !!cfg._isHero;
  const dwarf = cfg.race === "dwarf";
  const fem = cfg.style === "feminine";
  const heavy = cfg.build === "heavy";
  if (!hero) {
    // Classic NPC / companion proportions (unchanged)
    const b = NPC_BUILD_SHAPE[cfg.build] || NPC_BUILD_SHAPE.athletic;
    const hs = dwarf ? 1.14 : 1;
    const headH = Math.round(22 * hs);
    const headW = Math.round((fem ? 23 : 25) * hs * (heavy ? 1.08 : 1));
    const legLen = dwarf ? 40 : 64;
    const torsoLen = dwarf ? 40 : 46;
    const neckLen = dwarf ? 4 : 6;
    const crotch = BOTTOM - legLen;
    const shoulderY = crotch - torsoLen;
    const chin = shoulderY - neckLen;
    const headTop = chin - headH;
    const base = dwarf ? 1.12 : 1;
    const sh = Math.round((fem ? 17 : 19) * b.sh * base * (cfg.race === "orc" ? 1.08 : 1));
    const ch = Math.round((fem ? 15 : 16) * b.ch * base);
    let wa = Math.round((fem ? 11 : 13) * b.wa * base);
    const hp = Math.round((fem ? 16 : 14) * b.hp * base);
    if (fem && cfg.build === "athletic") wa = Math.round(wa * 0.92);
    return { hero: false, dwarf, fem, heavy, headH, headW, legLen, crotch, shoulderY, chin, headTop, sh, ch, wa, hp,
      armT: Math.max(4, Math.round((fem ? 5 : 6) * b.arm * base)),
      legT: Math.round((fem ? 8 : 9) * b.leg * base), b };
  }
  // Chosen Player Character: ~7.9-8 heads tall 90s animated-series heroic anatomy
  const b = HERO_BUILD_SHAPE[cfg.build] || HERO_BUILD_SHAPE.athletic;
  const hs = dwarf ? 1.16 : 1;
  const headH = Math.round(21 * hs);
  const headW = Math.round((fem ? 16.5 : 18) * hs * (heavy ? 1.12 : 1));
  const legLen = dwarf ? 48 : 78;
  const torsoLen = dwarf ? 44 : 47;
  const neckLen = dwarf ? 4 : 5;
  const crotch = BOTTOM - legLen;
  const shoulderY = crotch - torsoLen;
  const chin = shoulderY - neckLen;
  const headTop = chin - headH;
  const base = dwarf ? 1.08 : 1;
  const sh = Math.min(44, Math.round((fem ? 19.5 : 26) * b.sh * base * (cfg.race === "orc" ? 1.06 : 1)));
  const ch = Math.min(42, Math.round((fem ? 16 : 22) * b.ch * base));
  let wa = Math.min(38, Math.round((fem ? 10 : 12.5) * b.wa * base));
  const hp = Math.min(38, Math.round((fem ? 16.5 : 14) * b.hp * base));
  if (fem && cfg.build === "athletic") wa = Math.round(wa * 0.92);
  return { hero: true, dwarf, fem, heavy, headH, headW, legLen, crotch, shoulderY, chin, headTop, sh, ch, wa, hp,
    armT: Math.max(4, Math.round((fem ? 5.6 : 7.2) * b.arm * base)),
    legT: Math.round((fem ? 9.2 : 11) * b.leg * base), b };
}

function outfitFor(cfg) {
  const o = cfg.outfit || "adventurer";
  const tunic = cfg.tunic;
  const fem = cfg.style === "feminine";
  const base = {
    jacket: tunic, jacketD: dark(tunic, 0.3), jacketL: light(tunic, 0.2),
    shirt: fem ? "#f3e6c8" : light(tunic, 0.45),
    pants: fem ? dark(tunic, 0.45) : "#4a4452",
    boots: fem ? "#5a3520" : "#6b4329",
    belt: "#6a4226", trim: "#e8be42", cape: null, helmet: null, hood: null, kneeBoots: fem,
  };
  if (o === "guard") Object.assign(base, { jacket: "#2f568f", jacketD: "#223f6a", jacketL: "#4a72ad", trim: "#e8be42", helmet: "steel", kneeBoots: false, pants: "#3e3a46" });
  if (o === "legion") Object.assign(base, { jacket: "#a3262e", jacketD: "#741a21", jacketL: "#c2454c", trim: "#e8be42", helmet: "steel", kneeBoots: false, pants: "#3e3a46" });
  if (o === "rcc") Object.assign(base, { jacket: "#1f3f7a", jacketD: "#162c57", jacketL: "#3a5c9c", trim: "#e8be42", helmet: "steel", kneeBoots: false, pants: "#3e3a46" });
  if (o === "sailor") Object.assign(base, { jacket: "#24477f", jacketD: "#19335e", jacketL: "#3d62a0", shirt: "#f2f2f2", helmet: "sailor", kneeBoots: false, pants: "#e8e2d0" });
  if (o === "shadow") Object.assign(base, { jacket: "#2e2440", jacketD: "#1f1830", jacketL: "#443660", trim: "#8e1b2c", hood: "#241c30", pants: "#241f2c", kneeBoots: false });
  if (o === "scholar") Object.assign(base, { cape: dark(tunic, 0.15) });
  if (fem && o === "adventurer" && cfg.build !== "heavy") base.cape = null;
  // Player armor choice only changes the adventurer outfit; NPC uniforms stay as they are.
  if (o === "adventurer" && cfg._isHero !== false) {
    const a = ARMOR_IDS.includes(cfg.armor) ? cfg.armor : "leather";
    base.armor = a;
    if (a === "robes") Object.assign(base, { pants: dark(tunic, 0.35), boots: "#4a3020", kneeBoots: false });
    if (a === "rogue") Object.assign(base, { hood: dark(tunic, 0.42), cape: dark(tunic, 0.3), pants: "#3a3330", boots: "#3e2a1c", kneeBoots: false });
    if (a === "plate") Object.assign(base, { boots: "#4b4038", kneeBoots: false });
    if (a === "duster") Object.assign(base, {
      jacket: "#7b5336", jacketD: "#523522", jacketL: "#9c6d4a",
      pants: "#23222b", boots: "#2c2320", belt: "#3d2a1c", trim: "#c99b44",
      kneeBoots: true, dusterCoat: "#7b5336", headband: true,
    });
    if (a === "visor") Object.assign(base, {
      jacket: "#1f3a6d", jacketD: "#14274c", jacketL: "#335694",
      pants: "#1f3a6d", boots: "#c99a2e", belt: "#c99a2e", trim: "#d4a638",
      kneeBoots: true, visorBand: true,
    });
    if (a === "scholar") Object.assign(base, {
      jacket: tunic, jacketD: dark(tunic, 0.28), jacketL: light(tunic, 0.22),
      shirt: "#f0e8d4", pants: "#574a3e", boots: "#4d3220", belt: "#4a2e1b",
      trim: "#c8a258", kneeBoots: false, rolledSleeves: true,
    });
    if (a === "reporter") Object.assign(base, {
      jacket: "#2e3c54", jacketD: "#1d2738", jacketL: "#455878",
      shirt: "#f4f2ec", pants: "#283449", boots: "#241d1a", belt: "#2a201b",
      trim: "#c9a64c", kneeBoots: false, spectacles: true,
    });
    if (a === "billionaire") Object.assign(base, {
      jacket: "#21232d", jacketD: "#14161e", jacketL: "#353949",
      shirt: "#dce0e8", pants: "#1c1e26", boots: "#18171c", belt: "#2c2a32",
      trim: "#b89a52", kneeBoots: false, longCoat: "#21232d",
    });
    if (a === "denim") Object.assign(base, {
      jacket: "#9dbad6", jacketD: "#7a9cbd", jacketL: "#bcd2e6",
      shirt: "#2b3766", pants: "#4d6f96", boots: "#5a3a24", belt: "#4a3222",
      trim: "#c8a258", kneeBoots: false,
    });
    if (a === "paladin") Object.assign(base, {
      jacket: tunic, jacketD: dark(tunic, 0.28), jacketL: light(tunic, 0.22),
      pants: tunic, boots: "#9f2828", belt: "#d9a932", trim: "#e6bd4e",
      cape: "#9f2828", kneeBoots: true,
    });
  }
  return base;
}

/**
 * 112x168 pixel character, ~7 heads tall. view = "front" | "back".
 * frame = 0 standing, 1 or 2 alternating walking steps.
 */
export function renderCharacter(config, { view = "front", frame = 0, mood = 0, canvas = null, pose = null, time = 0, weapon = null, element = null, colors = null, dir = "overhead", dirSign = 1, detail = 1 } = {}) {
  const hero = isHeroConfig(config);
  const cfg = { ...DEFAULT_HERO, ...(config || {}), _isHero: hero };
  if (!hero) cfg.armor = null;
  return renderPainted(cfg, { view, frame, mood, canvas, pose, time, weapon, element, colors, dir, dirSign, detail });
}

function renderPainted(cfg, { view, frame, mood, canvas, pose, time, weapon, element, colors, dir = "overhead", dirSign = 1, detail = 1 }) {
  const c = canvas || document.createElement("canvas");
  // detail > 1 renders the same art onto a larger canvas (used for close-up portraits).
  const D = Math.max(1, Math.min(4, Number(detail) || 1));
  c.width = CHAR_W * D;
  c.height = CHAR_H * D;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, CHAR_W, CHAR_H);
  const L = layout(cfg);
  const O = outfitFor(cfg);
  const poseName = pose || (frame === 1 ? "walk1" : frame === 2 ? "walk3" : "idle");
  const SS = 3 * D;
  const hi = document.createElement("canvas");
  hi.width = CHAR_W * SS;
  hi.height = CHAR_H * SS;
  const h = hi.getContext("2d");
  h.scale(SS, SS);
  h.lineJoin = "round";
  const drawFace = (fc, { headTop, hw }) => {
    const eyeY = headTop + L.headH * 0.46;
    const noseY = headTop + L.headH * 0.66;
    const mouthY = headTop + L.headH * 0.84;
    paintFace(fc, cfg, { headTop, chin: headTop + L.headH, hw, headH: L.headH, mood });
  };
  paintCharacter(h, cfg, L, O, { view, pose: poseName, time, mood, weapon, element, drawFace, colors, dir, dirSign });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  if (L.hero) {
    // Subtle warm matte hero rim-light (upper-left) + crisp outer ink pop so the PC stands out from NPCs
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.drawImage(hi, -1.1 * D, -0.9 * D, CHAR_W * D, CHAR_H * D);
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = "#fff1cc";
    ctx.fillRect(0, 0, CHAR_W * D, CHAR_H * D);
    ctx.restore();
  }
  ctx.drawImage(hi, 0, 0, CHAR_W * D, CHAR_H * D);
  return c;
}

function renderCharacterPixel(config, { view = "front", frame = 0, mood = 0, canvas = null } = {}) {
  const cfg = { ...DEFAULT_HERO, ...(config || {}) };
  const c = canvas || document.createElement("canvas");
  c.width = CHAR_W;
  c.height = CHAR_H;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, CHAR_W, CHAR_H);
  const R = (x, y, w, h, col) => {
    if (w <= 0 || h <= 0) return;
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  // Horizontal span centered on CX.
  const C = (halfW, y, h, col, dx = 0) => R(CX + dx - halfW, y, halfW * 2, h, col);

  const L = layout(cfg);
  const O = outfitFor(cfg);
  const skin = cfg.skin;
  const hair = cfg.hairColor;
  const style = cfg.hairStyle;
  const skinD = dark(skin, 0.18);
  const skinL = light(skin, 0.14);
  const hairD = dark(hair, 0.3);
  const hairL = light(hair, 0.24);
  const back = view === "back";
  const fem = L.fem;
  const orc = cfg.race === "orc";
  const bootH = L.dwarf ? 9 : (O.kneeBoots ? 20 : 13);
  const hw = L.headW / 2;

  const liftL = frame === 1 ? 5 : 0;
  const liftR = frame === 2 ? 5 : 0;
  const swingL = frame === 1 ? -3 : frame === 2 ? 3 : 0;
  const swingR = -swingL;

  // ---- Cape behind body
  if (O.cape) {
    C(L.sh + 3, L.shoulderY + 1, L.crotch - L.shoulderY + 14, dark(O.cape, 0.2));
    C(L.sh + 1, L.shoulderY + 2, L.crotch - L.shoulderY + 12, O.cape);
  }

  // ---- Hair behind head (long styles)
  const longBack = style === 2 || style === 9;
  if (longBack) {
    const ext = style === 9 ? 12 : 9;
    R(CX - hw - ext, L.headTop + 2, L.headW + ext * 2, L.headH + (style === 9 ? 26 : 22), hairD);
    R(CX - hw - ext + 2, L.headTop + 3, L.headW + ext * 2 - 4, L.headH + (style === 9 ? 23 : 19), hair);
  } else if (style === 3) {
    R(CX - hw - 4, L.headTop + 2, L.headW + 8, L.headH + 8, hair);
  } else if (style === 4) {
    R(CX - hw - 5, L.headTop - 2, L.headW + 10, L.headH + 4, hair);
    for (let i = 0; i < 5; i++) {
      R(CX - hw - 7, L.headTop + 2 + i * 5, 5, 6, hair);
      R(CX + hw + 2, L.headTop + 2 + i * 5, 5, 6, hair);
    }
    R(CX - hw + 2, L.headTop - 5, 8, 6, hair);
    R(CX + 2, L.headTop - 6, 8, 6, hair);
  } else if (style === 5 && !back) {
    R(CX + hw - 1, L.headTop + 6, 6, 22, hair);
    R(CX + hw, L.headTop + 7, 3, 20, hairD);
  } else if (style === 6) {
    R(CX - 6, L.headTop - 7, 12, 8, hair);
    R(CX - 4, L.headTop - 6, 5, 2, hairL);
  }

  // ---- Legs
  const gap = L.heavy ? 3 : 2;
  const legW = L.legT;
  for (const [side, lift] of [[-1, liftL], [1, liftR]]) {
    const x0 = side < 0 ? CX - gap - legW : CX + gap;
    const bottom = BOTTOM - lift;
    const pantsTop = L.crotch - 4;
    R(x0, pantsTop, legW, bottom - bootH + 1 - pantsTop, O.pants);
    R(side < 0 ? x0 + 1 : x0 + legW - 3, pantsTop, 2, bottom - bootH - pantsTop, light(O.pants, 0.14));
    // boot
    const bx = side < 0 ? x0 - 1 : x0 - 1;
    R(bx, bottom - bootH, legW + 2, bootH, O.boots);
    R(bx, bottom - bootH, legW + 2, 2, light(O.boots, 0.25));
    R(bx, bottom - 2, legW + 2, 2, dark(O.boots, 0.4));
    if (O.kneeBoots) R(bx, bottom - bootH, legW + 2, 3, "#e8be42");
    // foot extends forward slightly on the outer side
    if (side < 0) R(bx - 2, bottom - 4, 3, 4, O.boots);
    else R(bx + legW + 1, bottom - 4, 3, 4, O.boots);
  }
  // hips / pelvis
  C(L.hp, L.crotch - 12, 10, O.pants);
  C(L.hp, L.crotch - 4, 2, dark(O.pants, 0.25));

  // ---- Arms
  const armLen = Math.round((L.crotch - L.shoulderY) * 0.92);
  for (const [side, sw] of [[-1, swingL], [1, swingR]]) {
    const t = L.armT;
    const ax = side < 0 ? CX - L.sh - t + 2 : CX + L.sh - 2;
    const top = L.shoulderY + 3 + sw;
    const sleeveLen = Math.round(armLen * (fem ? 0.62 : 0.55));
    R(ax, top, t, sleeveLen, O.jacketD);
    R(ax + (side < 0 ? 0 : t - 2), top, 2, sleeveLen, O.jacket);
    // forearm (skin) with bracer
    R(ax + 1, top + sleeveLen, t - 1, armLen - sleeveLen - 5, skin);
    R(ax + 1, top + sleeveLen, t - 1, 3, "#7a5230");
    // hand
    R(ax, top + armLen - 5, t, 6, skin);
    R(ax, top + armLen - 1, t, 1, skinD);
    if (L.b.arm > 1.3) R(ax + (side < 0 ? t - 1 : 0), top + 3, 1, sleeveLen - 5, light(O.jacketD, 0.2));
  }

  // ---- Torso (jacket) with shaped silhouette
  const torsoTop = L.shoulderY;
  const torsoBot = L.crotch - 6;
  const waistY = torsoTop + Math.round((torsoBot - torsoTop) * 0.62);
  for (let y = torsoTop; y < torsoBot; y++) {
    let half;
    if (y < torsoTop + 4) half = L.sh - (3 - (y - torsoTop));
    else if (y < waistY) {
      const t = (y - torsoTop - 4) / Math.max(1, waistY - torsoTop - 4);
      half = L.sh + (L.ch - L.sh) * Math.min(1, t * 2) - (L.ch - L.wa) * Math.max(0, t * 2 - 1) * 0.0;
      half = L.sh - (L.sh - L.wa) * t * (L.heavy ? 0.0 : 1) + (L.heavy ? (L.wa - L.sh) * t : 0);
    } else {
      const t = (y - waistY) / Math.max(1, torsoBot - waistY);
      half = L.wa + (L.hp - L.wa) * t;
    }
    if (L.heavy) {
      const mid = (torsoTop + torsoBot) / 2;
      const span = (torsoBot - torsoTop) / 2;
      const k = 1 - Math.min(1, Math.abs(y - mid) / span);
      half = half + 5 * k * k;
    }
    half = Math.round(half);
    R(CX - half, y, half * 2, 1, O.jacket);
    R(CX - half, y, 2, 1, O.jacketD);
    R(CX + half - 2, y, 2, 1, O.jacketD);
  }
  // shoulders caps
  R(CX - L.sh - 1, torsoTop, L.sh * 2 + 2, 3, O.jacketL);
  if (L.b.sh >= 1.25) {
    R(CX - L.sh - 3, torsoTop, 5, 6, O.jacketL);
    R(CX + L.sh - 2, torsoTop, 5, 6, O.jacketL);
  }

  // ---- Neck
  const neckW = L.heavy ? 12 : fem ? 7 : 9;
  R(CX - neckW / 2, L.chin - 2, neckW, L.shoulderY - L.chin + 4, skinD);

  if (!back) {
    // Shirt opening / collar
    const openW = fem ? 7 : 6;
    R(CX - openW / 2, torsoTop + 2, openW, fem ? 12 : 9, O.shirt);
    R(CX - openW / 2 - 3, torsoTop + 1, 3, fem ? 12 : 9, O.jacketL);
    R(CX + openW / 2, torsoTop + 1, 3, fem ? 12 : 9, O.jacketL);
    if (fem) {
      // fitted jacket front with gold buttons
      for (let i = 0; i < 3; i++) R(CX - 1, torsoTop + 16 + i * 5, 2, 2, O.trim);
    } else {
      R(CX - 1, torsoTop + 11, 2, waistY - torsoTop - 11, O.jacketD);
    }
    if (O.helmet === "steel" || cfg.outfit === "guard") {
      R(CX - L.ch + 2, torsoTop + 5, (L.ch - 2) * 2, torsoBot - torsoTop - 8, O.jacket);
      R(CX - 2, torsoTop + 5, 4, torsoBot - torsoTop - 8, O.trim);
      R(CX - L.ch + 4, torsoTop + 12, (L.ch - 4) * 2, 3, O.trim);
    }
    if (cfg.outfit === "sailor") {
      R(CX - 6, torsoTop + 2, 12, 8, "#f2f2f2");
      R(CX - 7, torsoTop + 2, 3, 9, "#1f3f7a");
      R(CX + 4, torsoTop + 2, 3, 9, "#1f3f7a");
    }
    // Belt with buckle
    const beltY = waistY + Math.round((torsoBot - waistY) * 0.45);
    C(L.wa + 1, beltY, 4, O.belt);
    R(CX - 3, beltY - 1, 6, 6, O.trim);
    R(CX - 1, beltY + 1, 2, 2, O.belt);
    // jacket hem shadow
    C(L.hp, torsoBot - 2, 2, O.jacketD);
    if (cfg.outfit === "shadow") C(L.wa + 1, beltY, 2, "#8e1b2c");
  } else {
    // back seam
    R(CX - 1, torsoTop + 4, 2, torsoBot - torsoTop - 8, O.jacketD);
    const beltY = waistY + Math.round((torsoBot - waistY) * 0.45);
    C(L.wa + 1, beltY, 4, O.belt);
    C(L.hp, torsoBot - 2, 2, O.jacketD);
    if (!O.helmet && cfg.outfit !== "shadow") {
      // pilgrim satchel on the back
      for (let i = 0; i < 18; i++) R(CX + L.sh - 4 - Math.round(i * (L.sh * 1.6) / 18), torsoTop + 2 + i, 3, 1, "#8a5c32");
      const sw = Math.min(22, L.ch * 2 - 4);
      R(CX - sw / 2, torsoTop + 12, sw, 18, "#80532f");
      R(CX - sw / 2 + 1, torsoTop + 13, sw - 2, 16, "#9b683b");
      R(CX - sw / 2, torsoTop + 12, sw, 7, "#b17c47");
      R(CX - 1, torsoTop + 18, 3, 4, "#e8be42");
    }
    if (cfg.outfit === "shadow") C(L.wa + 1, beltY, 2, "#8e1b2c");
  }

  // ---- Head
  const headTop = L.headTop;
  const chin = L.chin;
  // ears
  R(CX - hw - 3, headTop + Math.round(L.headH * 0.45), 4, 8, skin);
  R(CX + hw - 1, headTop + Math.round(L.headH * 0.45), 4, 8, skin);
  if (orc) {
    R(CX - hw - 6, headTop + Math.round(L.headH * 0.42), 4, 4, skin);
    R(CX + hw + 2, headTop + Math.round(L.headH * 0.42), 4, 4, skin);
  }
  R(CX - hw + 3, headTop, L.headW - 6, L.headH, skin);
  R(CX - hw, headTop + 3, L.headW, L.headH - 7, skin);
  R(CX - hw + 1, headTop + 1, L.headW - 2, L.headH - 3, skin);
  // jaw taper
  R(CX - hw + 3, chin - 3, L.headW - 6, 3, skin);
  R(CX - hw + 5, chin - 1, L.headW - 10, 1, skinD);
  // cheek shading
  R(CX - hw + 1, headTop + Math.round(L.headH * 0.55), 2, 6, skinD);
  R(CX + hw - 3, headTop + Math.round(L.headH * 0.55), 2, 6, skinD);

  const hood = O.hood;
  if (hood) {
    R(CX - hw - 5, headTop - 4, L.headW + 10, L.headH + 8, hood);
    R(CX - hw - 3, headTop - 6, L.headW + 6, 4, hood);
    if (!back) {
      R(CX - hw + 2, headTop + 5, L.headW - 4, L.headH - 6, skin);
      R(CX - hw + 4, chin - 3, L.headW - 8, 3, skin);
      R(CX - hw + 1, headTop + 4, L.headW - 2, 3, dark(hood, 0.3));
    }
  } else if (back) {
    if (style === 7) {
      R(CX - 6, headTop + 3, 10, 2, skinL);
    } else {
      const bottom = longBack ? chin + 20 : style === 3 ? chin + 6 : chin - 1;
      R(CX - hw - (style === 9 ? 10 : 2), headTop - 2, L.headW + (style === 9 ? 20 : 4), bottom - headTop + 2, hair);
      R(CX - hw - (style === 9 ? 12 : 4), headTop + 3, L.headW + (style === 9 ? 24 : 8), bottom - headTop - 6, hair);
      for (const x of [-8, -3, 3, 8]) {
        R(CX + x, headTop + 3, 2, Math.max(6, bottom - headTop - 8), hairD);
        R(CX + x + 2, headTop + 1, 1, 8, hairL);
      }
      if (style === 5) {
        R(CX - 4, headTop + 10, 8, 3, O.jacket);
        R(CX - 4, headTop + 13, 8, 22, hair);
        R(CX - 2, headTop + 15, 2, 16, hairL);
      }
      if (style === 9) {
        R(CX - hw - 12, headTop + 4, 4, 3, hairL);
        R(CX + hw + 8, headTop + 10, 4, 3, hairL);
        // silver streak
        R(CX - hw - 6, headTop - 1, 4, bottom - headTop, "#ece8de");
        R(CX - hw - 5, headTop + 6, 2, bottom - headTop - 10, "#ffffff");
      }
    }
  } else {
    if (style !== 7) {
      if (style === 9) {
        // 90s Rogue-style voluminous feathered waves with a silver streak
        R(CX - hw - 10, headTop - 3, L.headW + 20, 12, hair);
        R(CX - hw - 13, headTop + 4, 8, L.headH + 18, hair);
        R(CX + hw + 5, headTop + 4, 8, L.headH + 18, hair);
        R(CX - hw - 15, headTop + 12, 5, 8, hair);
        R(CX + hw + 10, headTop + 12, 5, 8, hair);
        R(CX - hw - 12, headTop + 22, 6, 6, hairD);
        R(CX + hw + 7, headTop + 22, 6, 6, hairD);
        R(CX - hw - 6, headTop - 6, L.headW + 12, 5, hair);
        R(CX - hw + 1, headTop - 1, hw - 2, 6, hair);
        R(CX + 2, headTop + 1, hw - 3, 5, hair);
        R(CX - 2, headTop + 2, 4, 6, hair);
        // volume highlights
        R(CX - hw - 8, headTop + 1, 6, 2, hairL);
        R(CX + hw + 2, headTop + 2, 6, 2, hairL);
        R(CX - 4, headTop - 5, 8, 2, hairL);
        // signature silver streak sweeping from the forehead
        R(CX - hw - 2, headTop - 4, 5, 4, "#ece8de");
        R(CX - hw - 6, headTop, 5, 10, "#f4f1e8");
        R(CX - hw - 9, headTop + 9, 4, 14, "#ece8de");
        R(CX - hw - 10, headTop + 22, 4, 8, "#ffffff");
      } else {
        R(CX - hw + 2, headTop - 3, L.headW - 4, 5, hair);
        R(CX - hw - 2, headTop, L.headW + 4, 6, hair);
        R(CX - hw - 3, headTop + 4, 5, 10, hair);
        R(CX + hw - 2, headTop + 4, 5, 10, hair);
        R(CX - hw + 2, headTop + 6, 6, 2, hair);
        R(CX + 3, headTop + 6, hw - 5, 2, hair);
        R(CX - hw + 4, headTop - 2, 9, 2, hairL);
        if (style === 2) {
          R(CX - hw - 5, headTop + 6, 5, L.headH + 14, hair);
          R(CX + hw, headTop + 6, 5, L.headH + 14, hair);
        } else if (style === 3) {
          R(CX - hw - 4, headTop + 6, 5, L.headH + 4, hair);
          R(CX + hw - 1, headTop + 6, 5, L.headH + 4, hair);
        } else if (style === 4) {
          R(CX - hw - 3, headTop + 5, 5, 12, hair);
          R(CX + hw - 2, headTop + 5, 5, 12, hair);
        } else if (fem && (style === 0 || style === 1)) {
          R(CX - hw - 3, headTop + 6, 4, 12, hair);
          R(CX + hw - 1, headTop + 6, 4, 12, hair);
        }
      }
    } else {
      R(CX - 6, headTop + 3, 10, 2, skinL);
    }
  }
  if (style === 1 && !hood) {
    for (const [dx, dy, w, h] of [[-12, -6, 6, 6], [-6, -8, 6, 7], [1, -8, 6, 6], [7, -6, 6, 6]]) {
      R(CX + dx, headTop + dy + 2, w, h, hair);
    }
  }
  if (style === 8 && !hood) {
    R(CX - hw - 1, headTop - 4, L.headW + 2, 9, O.jacketD);
    R(CX - hw - 6, headTop + 4, L.headW + 12, 3, cfg.tunic);
  }
  if (O.helmet === "steel") {
    R(CX - hw - 2, headTop - 4, L.headW + 4, 11, "#6d7680");
    R(CX - hw, headTop - 3, L.headW - 6, 4, "#aab3bc");
    R(CX - hw - 4, headTop + 6, L.headW + 8, 3, "#59616b");
    R(CX - 2, headTop - 8, 4, 5, "#a3262e" === O.jacket ? "#e8be42" : "#c9ced4");
    if (!back) {
      R(CX - hw - 2, headTop + 8, 3, 9, "#6d7680");
      R(CX + hw - 1, headTop + 8, 3, 9, "#6d7680");
    }
  } else if (O.helmet === "sailor") {
    R(CX - hw - 1, headTop - 4, L.headW + 2, 7, "#1f3f7a");
    R(CX - hw - 2, headTop + 3, L.headW + 4, 2, "#f2f2f2");
  }

  if (!back) {
    const eyeY = headTop + Math.round(L.headH * 0.46);
    const noseY = headTop + Math.round(L.headH * 0.66);
    const mouthY = headTop + Math.round(L.headH * 0.84);
    if (fem) {
      // lashes accent for the 90s heroine look
      R(CX - hw + 4, eyeY - 4, 4, 1, hairD);
      R(CX + hw - 8, eyeY - 4, 4, 1, hairD);
    }
    placeFeature(ctx, "eyes", cfg.eyes ?? 1, mood, CX, eyeY, hw * 2 - 4, 9, skin, 1.15);
    placeFeature(ctx, "noses", cfg.nose ?? 4, mood, CX, noseY, 10, 6, skin, 1.1);
    placeFeature(ctx, "mouths", cfg.mouth ?? 3, mood, CX, mouthY, 15, 6, skin, 1.1);
    if (fem) {
      R(CX - 3, mouthY, 6, 1, "#c4504e");
    }
    if (cfg.race === "dwarf" && !fem) {
      // full dwarf beard
      R(CX - hw + 3, mouthY + 2, L.headW - 6, chin - mouthY + 6, hair);
      R(CX - hw + 5, chin + 6, L.headW - 10, 4, hairD);
      R(CX - 5, mouthY + 1, 10, 3, hairD);
    }
    if (orc) {
      // subtle tusks
      R(CX - 6, mouthY - 3, 2, 5, "#f1ead2");
      R(CX + 4, mouthY - 3, 2, 5, "#f1ead2");
    }
  } else if (cfg.race === "dwarf" && !fem && !hood) {
    R(CX - 5, chin + 2, 10, 6, hairD);
  }

  addOutline(ctx);
  return c;
}

/** Head crop rectangle (for face previews and portraits). */
export function headCrop(config) {
  const L = layout({ ...DEFAULT_HERO, ...(config || {}), _isHero: isHeroConfig(config) });
  const size = L.headH + 16;
  return { x: CX - size / 2, y: Math.max(0, L.headTop - 9), size };
}

export function citizenConfig(traits) {
  return {
    eyes: traits.eyeStyle,
    nose: traits.noseStyle,
    mouth: traits.mouthStyle,
    skin: traits.skin,
    hairColor: traits.hairColor,
    hairStyle: traits.hairStyle === 4 ? 8 : traits.hairStyle,
    tunic: traits.tunic,
  };
}

// ---------------------------------------------------------------- world scaling
// A size-7 human stands BASE_H world units tall; other sizes scale linearly.
export const BASE_H = 1.72;
export function characterWorldSize(cfg) {
  const c = cfg || DEFAULT_HERO;
  const h = BASE_H * (worldHeight(c.race, c.heightScale) / 7);
  // Dwarves are stout: slightly wider relative to height.
  const stout = c.race === "dwarf" ? 1.12 : 1;
  const w = h * (CHAR_W / CHAR_H) * stout;
  return { w, h, worldHeight: worldHeight(c.race, c.heightScale) };
}

/** Scale an NPC/hero billboard to its character size and stand it on the ground. */
export function applyCharacterScale(sprite, cfg, crouch = 1) {
  const s = characterWorldSize(cfg);
  sprite.scale.set(s.w, s.h * crouch, 1);
  return (s.h * crouch) / 2;
}

/** Give an NPC billboard its look, scaled to its race/height, standing on the ground. */
export function dressNpc(npc, look) {
  npc.look = look;
  if (npc.profile) npc.profile.look = look;
  const s = characterWorldSize(look);
  npc.spriteW = s.w;
  npc.spriteH = s.h;
  npc.baseY = s.h / 2;
  npc.tagY = s.h + 0.26;
  npc.worldHeight = s.worldHeight;
  npc.sprite.scale.set(s.w, s.h, 1);
  npc.sprite.position.y = npc.baseY;
  if (npc.tagSprite) npc.tagSprite.position.y = npc.tagY;
  return npc;
}