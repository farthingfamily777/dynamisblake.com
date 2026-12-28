import { renderCharacter, citizenConfig, headCrop } from "./hero.js";
import { rollNpcLook } from "./looks.js";
// A World of Ronan — Modular 100x3 Pixel Face & Citizen Sprite Compositor
import { mulberry32, pick } from "./utils.js";

const SKIN_TONES = [
  "#fde4cc", "#f8d3b4", "#f1c29b", "#e6b087", "#dba073", "#ce8e5e",
  "#be7c4b", "#a9693c", "#92552d", "#7b4322", "#63341a", "#4e2814",
  "#f4d8c8", "#e2b99e", "#c9966e", "#a2704a", "#855233", "#e8c49a",
];

const HAIR_COLORS = [
  "#241c18", "#473122", "#6e4727", "#9a6633", "#c49448", "#d9b76c",
  "#963e24", "#b85028", "#6f737a", "#b4b8bf", "#302838", "#58342a",
];

const TUNIC_COLORS = [
  "#386cb0", "#b8443a", "#3e8a52", "#8e54a4", "#c8862e", "#2e7f88",
  "#687838", "#a44a6e", "#4b5c78", "#9e5c34",
];

const CLOAK_COLORS = [
  "#264673", "#782b25", "#295c38", "#5b366b", "#8a5a1e", "#1e565c",
  "#495427", "#6e3049", "#344054", "#6e3e22",
];

export const faceAtlases = {
  eyes: null,
  noses: null,
  mouths: null,
  ready: false,
};

function loadImg(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function loadFaceAtlases() {
  if (faceAtlases.ready) return faceAtlases;
  const [eyes, noses, mouths] = await Promise.all([
    loadImg("art/faces/eyes.png"),
    loadImg("art/faces/noses.png"),
    loadImg("art/faces/mouths.png"),
  ]);
  faceAtlases.eyes = eyes;
  faceAtlases.noses = noses;
  faceAtlases.mouths = mouths;
  faceAtlases.ready = true;
  return faceAtlases;
}

export function moodToIndex(mood) {
  if (mood >= 70) return 0; // Happy
  if (mood >= 40) return 1; // Neutral
  return 2;                 // Angry
}

export function moodLabel(mood) {
  if (mood >= 85) return "Delighted";
  if (mood >= 70) return "Friendly";
  if (mood >= 50) return "Warm";
  if (mood >= 40) return "Cautious";
  if (mood >= 20) return "Annoyed";
  return "Angry";
}

export function getFaceTraits(seed) {
  const rng = mulberry32(seed * 31 + 17);
  return {
    skin: pick(rng, SKIN_TONES),
    hairColor: pick(rng, HAIR_COLORS),
    hairStyle: Math.floor(rng() * 6),
    tunic: pick(rng, TUNIC_COLORS),
    cloak: pick(rng, CLOAK_COLORS),
    eyeStyle: Math.floor(rng() * 100),
    noseStyle: Math.floor(rng() * 100),
    mouthStyle: Math.floor(rng() * 100),
  };
}

function darkenHex(hex, amount = 28) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, ((n >> 16) & 255) - amount);
  const g = Math.max(0, ((n >> 8) & 255) - amount);
  const b = Math.max(0, (n & 255) - amount);
  return `rgb(${r},${g},${b})`;
}

export function drawPortrait(canvas, seed, mood, look = null) {
  const ctx = canvas.getContext("2d");
  const mIdx = moodToIndex(mood);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = mIdx === 0 ? "#e6f2d8" : mIdx === 1 ? "#efe4c8" : "#f2d8d0";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const cfg = look || citizenLook(seed);
  const full = renderCharacter(cfg, { view: "front", mood: mIdx });
  const crop = headCrop(cfg);
  ctx.drawImage(full, crop.x, crop.y, crop.size, crop.size, 0, 0, canvas.width, canvas.height);
}

/** Full look for a citizen: seeded face traits plus race, style, build, and height. */
export function citizenLook(seed, info = {}) {
  const traits = citizenConfig(getFaceTraits(seed));
  const look = rollNpcLook(seed, info);
  return { ...look, eyes: traits.eyes, nose: traits.nose, mouth: traits.mouth, outfit: info.outfit || "adventurer" };
}

export function createCitizenSpriteCanvas(seed, mood, info = {}) {
  return renderCharacter(citizenLook(seed, info), { view: "front", mood: moodToIndex(mood) });
}
