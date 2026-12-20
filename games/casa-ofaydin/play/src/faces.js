// Casa O'Faydin — Modular 100x3 Pixel Face & Citizen Sprite Compositor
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

const faceAtlases = {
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

export function drawPortrait(canvas, seed, mood) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);

  const traits = getFaceTraits(seed);
  const mIdx = moodToIndex(mood);

  // Subtle mood-tinted parchment backdrop
  const bg = mIdx === 0 ? "#e6f2d8" : mIdx === 1 ? "#efe4c8" : "#f2d8d0";
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Work in 32x32 virtual pixel coordinates scaled to canvas
  const s = w / 32;
  const rect = (x, y, rw, rh, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x * s), Math.round(y * s), Math.round(rw * s), Math.round(rh * s));
  };

  // Shoulders & tunic
  rect(5, 25, 22, 7, traits.cloak);
  rect(8, 25, 16, 7, traits.tunic);
  // Neck
  rect(13, 21, 6, 5, darkenHex(traits.skin, 18));

  // Back hair for long/bob styles
  if (traits.hairStyle === 2 || traits.hairStyle === 3) {
    rect(5, 7, 22, 18, traits.hairColor);
  }

  // Head shape with crisp dark pixel outline
  rect(6, 5, 20, 18, "#18141c");
  rect(7, 6, 18, 16, traits.skin);
  // Ears
  rect(5, 12, 2, 4, darkenHex(traits.skin, 12));
  rect(25, 12, 2, 4, darkenHex(traits.skin, 12));

  // Hair on top
  if (traits.hairStyle === 0) {
    rect(6, 4, 20, 5, traits.hairColor);
  } else if (traits.hairStyle === 1) {
    rect(5, 3, 22, 6, traits.hairColor);
    rect(5, 8, 3, 4, traits.hairColor);
    rect(24, 8, 3, 4, traits.hairColor);
  } else if (traits.hairStyle === 2) {
    rect(6, 4, 20, 5, traits.hairColor);
    rect(6, 8, 2, 12, traits.hairColor);
    rect(24, 8, 2, 12, traits.hairColor);
  } else if (traits.hairStyle === 3) {
    rect(6, 4, 20, 5, traits.hairColor);
    rect(6, 8, 3, 8, traits.hairColor);
    rect(23, 8, 3, 8, traits.hairColor);
  } else if (traits.hairStyle === 4) {
    // Pilgrim cap
    rect(5, 3, 22, 5, traits.cloak);
    rect(7, 2, 18, 3, traits.tunic);
  } else {
    // Short parted
    rect(7, 4, 18, 4, traits.hairColor);
  }

  // Composite modular pixel eyes, nose, mouth from 100x3 atlases
  if (faceAtlases.eyes) {
    ctx.drawImage(
      faceAtlases.eyes,
      mIdx * 24, traits.eyeStyle * 12, 24, 12,
      Math.round(4 * s), Math.round(7 * s), Math.round(24 * s), Math.round(12 * s)
    );
  }
  if (faceAtlases.noses) {
    ctx.drawImage(
      faceAtlases.noses,
      mIdx * 16, traits.noseStyle * 12, 16, 12,
      Math.round(8 * s), Math.round(11 * s), Math.round(16 * s), Math.round(12 * s)
    );
  }
  if (faceAtlases.mouths) {
    ctx.drawImage(
      faceAtlases.mouths,
      mIdx * 24, traits.mouthStyle * 12, 24, 12,
      Math.round(4 * s), Math.round(14 * s), Math.round(24 * s), Math.round(12 * s)
    );
  }
}

export function createCitizenSpriteCanvas(seed, mood) {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 48;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 32, 48);

  const traits = getFaceTraits(seed);
  const mIdx = moodToIndex(mood);

  // Dark outline silhouette base
  const fill = (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };

  // Boots
  fill(9, 36, 6, 10, "#18141c");
  fill(17, 36, 6, 10, "#18141c");
  fill(10, 37, 4, 8, "#4f321c");
  fill(18, 37, 4, 8, "#4f321c");

  // Cloak + Tunic body
  fill(6, 20, 20, 18, "#18141c");
  fill(7, 21, 18, 16, traits.cloak);
  fill(9, 21, 14, 15, traits.tunic);
  // Belt
  fill(9, 30, 14, 2, "#59381e");
  fill(14, 30, 4, 2, "#e8be42");
  // Hands
  fill(6, 30, 3, 3, traits.skin);
  fill(23, 30, 3, 3, traits.skin);

  // Head
  fill(6, 4, 20, 17, "#18141c");
  fill(7, 5, 18, 15, traits.skin);

  // Hair / Cap
  if (traits.hairStyle === 4) {
    fill(6, 2, 20, 5, traits.cloak);
    fill(8, 1, 16, 3, traits.tunic);
  } else {
    fill(6, 3, 20, 4, traits.hairColor);
    if (traits.hairStyle === 2 || traits.hairStyle === 3) {
      fill(6, 6, 2, 11, traits.hairColor);
      fill(24, 6, 2, 11, traits.hairColor);
    }
  }

  // Modular face drawn onto the sprite head!
  if (faceAtlases.eyes) {
    ctx.drawImage(faceAtlases.eyes, mIdx * 24, traits.eyeStyle * 12, 24, 12, 4, 6, 24, 12);
  }
  if (faceAtlases.noses) {
    ctx.drawImage(faceAtlases.noses, mIdx * 16, traits.noseStyle * 12, 16, 12, 8, 9, 16, 12);
  }
  if (faceAtlases.mouths) {
    ctx.drawImage(faceAtlases.mouths, mIdx * 24, traits.mouthStyle * 12, 24, 12, 4, 12, 24, 12);
  }

  return canvas;
}
