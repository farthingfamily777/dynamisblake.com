// Casa O'Faydin — Customizable pixel hero, front and back views
import { faceAtlases } from "./faces.js";
import { storageGet } from "./utils.js";

export const HERO_KEY = "casa_remake_hero_v1";
export const HAIR_STYLES = ["Short", "Spiky", "Long", "Bob", "Curly", "Ponytail", "Top Bun", "Bald"];

export const SKINS = [
  ["Porcelain", "#fde4cc"], ["Light", "#f8d3b4"], ["Peach", "#f1c29b"], ["Warm", "#e6b087"],
  ["Golden", "#dba073"], ["Tan", "#ce8e5e"], ["Bronze", "#be7c4b"], ["Brown", "#a9693c"],
  ["Deep Brown", "#92552d"], ["Umber", "#7b4322"], ["Espresso", "#63341a"], ["Ebony", "#4e2814"],
  ["Rose", "#f28b8b"], ["Red", "#e05252"], ["Orange", "#f5a04a"], ["Yellow", "#f2dc62"],
  ["Lime", "#b5dc62"], ["Green", "#62bd72"], ["Teal", "#4fc2b5"], ["Sky", "#72c5f0"],
  ["Blue", "#5b82e0"], ["Indigo", "#7565c8"], ["Violet", "#ae78d8"], ["Pink", "#ef91c5"],
];

export const HAIRS = [
  ["Black", "#241c18"], ["Dark Brown", "#473122"], ["Brown", "#6e4727"], ["Chestnut", "#9a6633"],
  ["Honey", "#c49448"], ["Blonde", "#d9b76c"], ["Auburn", "#963e24"], ["Red", "#c4522c"],
  ["Gray", "#777b83"], ["White", "#e4e1d8"], ["Green", "#3f9b62"], ["Teal", "#2f9eaa"],
  ["Blue", "#3e65c4"], ["Purple", "#8a4fb5"], ["Pink", "#dc6fa8"],
];

export const TUNICS = [
  ["Green", "#3e8a52"], ["Red", "#b8443a"], ["Orange", "#d9782f"], ["Gold", "#d4a72e"],
  ["Teal", "#2e7f88"], ["Blue", "#386cb0"], ["Navy", "#34416f"], ["Purple", "#8e54a4"],
  ["Pink", "#c95d91"], ["Brown", "#8a5a34"], ["Cream", "#e8dfc8"], ["Charcoal", "#3e3d45"],
];

export const DEFAULT_HERO = {
  eyes: 1, mouth: 3, nose: 4,
  skin: "#f1c29b", hairStyle: 0, hairColor: "#6e4727", tunic: "#3e8a52",
};

function intIn(v, lo, hi, fallback) {
  return Number.isInteger(v) && v >= lo && v <= hi ? v : fallback;
}
function colorIn(v, fallback) {
  return typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) && !v.includes("666") ? v.toLowerCase() : fallback;
}
export function sanitizeHero(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const d = DEFAULT_HERO;
  return {
    eyes: intIn(r.eyes, 0, 99, d.eyes),
    mouth: intIn(r.mouth, 0, 99, d.mouth),
    nose: intIn(r.nose, 0, 99, d.nose),
    skin: colorIn(r.skin, d.skin),
    hairStyle: intIn(r.hairStyle, 0, HAIR_STYLES.length - 1, d.hairStyle),
    hairColor: colorIn(r.hairColor, d.hairColor),
    tunic: colorIn(r.tunic, d.tunic),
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
  return {
    eyes: Math.floor(Math.random() * 100),
    mouth: Math.floor(Math.random() * 100),
    nose: Math.floor(Math.random() * 100),
    skin: any(SKINS)[1],
    hairStyle: Math.floor(Math.random() * HAIR_STYLES.length),
    hairColor: any(HAIRS)[1],
    tunic: any(TUNICS)[1],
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
function placeFeature(ctx, kind, index, mood, centerY, maxW, maxH, skin) {
  const f = getFeature(kind, index, mood);
  if (!f) return;
  const scale = Math.min(1, maxW / f.width, maxH / f.height);
  const w = Math.max(1, Math.round(f.width * scale));
  const h = Math.max(1, Math.round(f.height * scale));
  const x = Math.round(32 - w / 2);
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
        // Keep any light highlight; make the nose outline readable on every skin tone.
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

function addOutline(ctx) {
  const id = ctx.getImageData(0, 0, 64, 96);
  const d = id.data;
  const solid = new Uint8Array(64 * 96);
  for (let i = 0; i < solid.length; i++) solid[i] = d[i * 4 + 3] > 0 ? 1 : 0;
  for (let y = 0; y < 96; y++) {
    for (let x = 0; x < 64; x++) {
      const i = y * 64 + x;
      if (solid[i]) continue;
      if ((x > 0 && solid[i - 1]) || (x < 63 && solid[i + 1]) ||
          (y > 0 && solid[i - 64]) || (y < 95 && solid[i + 64])) {
        d[i * 4] = 36; d[i * 4 + 1] = 27; d[i * 4 + 2] = 32; d[i * 4 + 3] = 255;
      }
    }
  }
  ctx.putImageData(id, 0, 0);
}

/**
 * 64x96 pixel character. view = "front" | "back".
 * frame = 0 standing, 1 or 2 alternating walking steps.
 */
export function renderCharacter(config, { view = "front", frame = 0, mood = 0, canvas = null } = {}) {
  const c = canvas || document.createElement("canvas");
  c.width = 64;
  c.height = 96;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 64, 96);
  const R = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };

  const skin = config.skin;
  const hair = config.hairColor;
  const tunic = config.tunic;
  const style = config.hairStyle;
  const skinD = dark(skin, 0.18);
  const hairD = dark(hair, 0.28);
  const hairL = light(hair, 0.2);
  const tunicD = dark(tunic, 0.28);
  const tunicL = light(tunic, 0.18);
  const back = view === "back";

  // Legs and boots, alternating while walking.
  const leftLift = frame === 1 ? 4 : 0;
  const rightLift = frame === 2 ? 4 : 0;
  for (const [x, lift] of [[22, leftLift], [34, rightLift]]) {
    R(x, 72, 8, 15 - lift, "#4b4650");
    R(x + 1, 72, 2, 14 - lift, "#5d5762");
    R(x - 1, 85 - lift, 10, 8, "#6b4329");
    R(x - 1, 85 - lift, 10, 2, "#8b5a36");
    R(x - 1, 91 - lift, 10, 2, "#3e281c");
  }

  // Arms swing opposite the legs.
  const armL = frame === 1 ? -2 : frame === 2 ? 2 : 0;
  const armR = -armL;
  R(12, 51 + armL, 7, 15, tunicD);
  R(12, 65 + armL, 6, 5, skin);
  R(45, 51 + armR, 7, 15, tunicD);
  R(46, 65 + armR, 6, 5, skin);

  // Tunic
  R(19, 48, 26, 4, tunic);
  R(17, 50, 30, 25, tunic);
  R(17, 50, 3, 25, tunicD);
  R(44, 50, 3, 25, tunicD);
  R(17, 73, 30, 2, tunicD);
  R(18, 66, 28, 3, "#654024");

  if (!back) {
    R(28, 47, 8, 5, skinD);
    R(26, 48, 2, 3, tunicL);
    R(36, 48, 2, 3, tunicL);
    R(28, 51, 8, 2, tunicL);
    R(30, 65, 4, 5, "#e8be42");
    R(31, 66, 2, 3, "#654024");
    // Front seam and satchel strap
    for (let i = 0; i < 16; i++) R(21 + Math.floor(i * 1.3), 50 + i, 2, 1, "#8a5c32");
    R(43, 65, 7, 9, "#8a5c32");
    R(43, 65, 7, 3, "#a87443");
  } else {
    R(25, 48, 14, 2, tunicL);
    R(31, 51, 2, 15, tunicD);
    // Back of the pilgrim's satchel
    for (let i = 0; i < 16; i++) R(41 - Math.floor(i * 1.3), 50 + i, 2, 1, "#8a5c32");
    R(23, 54, 18, 16, "#80532f");
    R(24, 55, 16, 14, "#9b683b");
    R(23, 54, 18, 7, "#b17c47");
    R(24, 60, 16, 1, "#6e4526");
    R(31, 59, 2, 4, "#e8be42");
    R(25, 68, 14, 1, "#6e4526");
  }

  // Hair behind the head
  if (style === 2) {
    R(13, 10, 38, 45, hairD);
    R(14, 10, 36, 43, hair);
  } else if (style === 3) {
    R(13, 10, 38, 34, hair);
  } else if (style === 4) {
    R(13, 7, 38, 25, hair);
    for (const [x, y] of [[12, 12], [12, 20], [12, 27], [48, 12], [48, 20], [48, 27], [16, 4], [24, 2], [33, 2], [41, 4]]) {
      R(x, y, 5, 6, hair);
    }
  } else if (style === 5) {
    if (!back) R(47, 12, 6, 25, hair);
  } else if (style === 6) {
    R(26, 1, 12, 7, hair);
    R(28, 2, 6, 2, hairL);
  }

  // Neck, ears, rounded head
  R(28, 43, 8, 6, skinD);
  R(12, 24, 4, 9, skin);
  R(48, 24, 4, 9, skin);
  R(13, 26, 2, 5, skinD);
  R(49, 26, 2, 5, skinD);
  R(18, 5, 28, 42, skin);
  R(15, 8, 34, 35, skin);
  R(16, 6, 32, 39, skin);
  R(20, 45, 24, 2, skinD);

  if (back) {
    if (style === 7) {
      R(20, 8, 10, 2, light(skin, 0.18));
    } else {
      const bottom = style === 2 ? 54 : style === 3 ? 43 : 40;
      R(17, 5, 30, bottom - 5, hair);
      R(15, 8, 34, bottom - 10, hair);
      R(19, 3, 26, 4, hair);
      if (style === 0 || style === 1 || style === 5 || style === 6 || style === 8) {
        R(17, 38, 6, 3, hair);
        R(25, 39, 14, 2, hairD);
        R(41, 38, 6, 3, hair);
      }
      // Hair strands
      for (const x of [21, 28, 35, 42]) {
        R(x, 10 + (x % 3), 2, Math.max(8, bottom - 20), hairD);
        R(x + 2, 8, 2, 10, hairL);
      }
      if (style === 2) {
        R(15, 38, 34, 15, hair);
        for (const x of [20, 27, 34, 41]) R(x, 36, 2, 16, hairD);
        R(16, 52, 32, 2, hairD);
      }
      if (style === 5) {
        R(28, 25, 8, 4, tunic);
        R(27, 29, 10, 25, hairD);
        R(28, 29, 8, 23, hair);
        R(30, 31, 2, 17, hairL);
      }
    }
  } else {
    if (style !== 7) {
      R(19, 3, 26, 4, hair);
      R(16, 5, 32, 7, hair);
      R(15, 8, 34, 5, hair);
      R(15, 11, 4, 12, hair);
      R(45, 11, 4, 12, hair);
      R(20, 12, 8, 2, hair);
      R(28, 12, 5, 1, hair);
      R(36, 12, 9, 2, hair);
      R(21, 5, 12, 2, hairL);
      if (style === 2) {
        R(14, 12, 5, 41, hair);
        R(45, 12, 5, 41, hair);
      } else if (style === 3) {
        R(14, 12, 5, 31, hair);
        R(45, 12, 5, 31, hair);
      } else if (style === 4) {
        R(15, 12, 4, 17, hair);
        R(45, 12, 4, 17, hair);
        R(22, 7, 3, 2, hairL);
        R(34, 6, 3, 2, hairL);
        R(41, 8, 3, 2, hairD);
      }
    } else {
      R(21, 8, 10, 2, light(skin, 0.18));
    }
  }

  if (style === 1) {
    for (const [x, y, w, h] of [[16, 3, 6, 6], [22, 1, 6, 6], [29, 1, 7, 5], [37, 2, 6, 6], [44, 4, 5, 6]]) {
      R(x, y, w, h, hair);
    }
  }
  if (style === 8) {
    // Citizen pilgrim cap
    R(18, 2, 28, 9, tunicD);
    R(13, 10, 38, 3, tunic);
    if (back) R(18, 2, 28, 9, tunicD);
  }

  if (!back) {
    placeFeature(ctx, "eyes", config.eyes, mood, 20, 26, 10, skin);
    placeFeature(ctx, "noses", config.nose, mood, 30, 12, 7, skin);
    placeFeature(ctx, "mouths", config.mouth, mood, 39, 20, 8, skin);
  }

  addOutline(ctx);
  return c;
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

