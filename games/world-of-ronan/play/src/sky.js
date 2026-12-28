// A World of Ronan — painted 90s comic + Doom sky dome (matte, flat cel bands, inked clouds).
import * as THREE from "../vendor/three.module.min.js";

// Biome atmosphere: [zenith, mid sky, horizon, fog, mountain silhouette]
export const SKY_PALETTES = {
  crown:      ["#3f6fa8", "#6f9cc8", "#d9c9a0", "#cfc4a4", "#4a5568"],
  bloodborne: ["#3a4258", "#6a7088", "#b8a8a0", "#a89c98", "#3a3440"],
  skar:       ["#3a2a30", "#7a4438", "#d08a52", "#b8784e", "#3a2224"],
  bloodmoon:  ["#23283e", "#4a4a6a", "#9a8aa0", "#8a8090", "#22283a"],
  sablewind:  ["#4a86b8", "#9ab8cc", "#ecd6a0", "#e0cc9c", "#a8845a"],
  gratia:     ["#4a84b0", "#86b4cc", "#d6dcb0", "#ccd4ae", "#4e6a58"],
  sixth:      ["#4a5a52", "#7a8a78", "#b8bca0", "#aeb49a", "#3e4a3c"],
  temple:     ["#5a7ea8", "#a8c4dc", "#e6eef2", "#dde6ec", "#7a8ea6"],
  rcc:        ["#3a78a8", "#7fb0cc", "#d8dcc8", "#ccd2c0", "#4a6478"],
  university: ["#443a6a", "#7a6ea0", "#c8bcd0", "#bcb2c6", "#3e3458"],
};

function hex(h) { return h; }

export function paintSky(biomeId = "crown") {
  const pal = SKY_PALETTES[biomeId] || SKY_PALETTES.crown;
  const W = 1024, H = 512;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  // Flat printed color bands (comic sky), horizon at v = 0.5
  const horizon = H * 0.5;
  const bands = 7;
  const top = pal[0], mid = pal[1], hor = pal[2];
  const lerp = (a, b, t) => {
    const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
    const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
    return "rgb(" + pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(",") + ")";
  };
  for (let i = 0; i < bands; i++) {
    const t = i / (bands - 1);
    g.fillStyle = t < 0.6 ? lerp(top, mid, t / 0.6) : lerp(mid, hor, (t - 0.6) / 0.4);
    const y0 = Math.floor((horizon * i) / bands), y1 = Math.ceil((horizon * (i + 1)) / bands);
    g.fillRect(0, y0, W, y1 - y0 + 1);
  }
  // Below the horizon: haze matching the fog so distant ground blends in.
  g.fillStyle = pal[3];
  g.fillRect(0, horizon, W, H - horizon);

  // Seeded pseudo-random
  let s = 977;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

  // Distant mountain / spire silhouettes along the horizon, inked ridge line.
  g.fillStyle = pal[4];
  g.strokeStyle = "#16110d";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(0, horizon + 2);
  let x = 0;
  while (x < W) {
    const w = 40 + rnd() * 70;
    const peak = horizon - (6 + rnd() * 16);
    g.lineTo(x + w * 0.5, peak);
    if (rnd() < 0.25) { // a far castle spire
      g.lineTo(x + w * 0.55, peak - 12);
      g.lineTo(x + w * 0.62, peak);
    }
    g.lineTo(x + w, horizon - 2 - rnd() * 5);
    x += w;
  }
  g.lineTo(W, horizon + 2);
  g.closePath();
  g.fill();
  g.stroke();
  // Painted pine / cypress treeline silhouette along the mountain horizon.
  const treeBase = horizon + 4;
  g.fillStyle = "#1c2830";
  g.strokeStyle = "#12181c";
  let tx = -8;
  let ts = 4242;
  const tr = () => { ts = (ts * 16807) % 2147483647; return ts / 2147483647; };
  while (tx < W + 10) {
    const h = 16 + tr() * 22;
    const w = 5 + tr() * 6;
    g.beginPath();
    g.moveTo(tx, treeBase);
    g.lineTo(tx + w * 0.5, treeBase - h);
    g.lineTo(tx + w, treeBase);
    g.closePath();
    g.fill();
    // stacked tiers
    g.beginPath();
    g.moveTo(tx + w * 0.15, treeBase - h * 0.42);
    g.lineTo(tx + w * 0.5, treeBase - h * 0.78);
    g.lineTo(tx + w * 0.85, treeBase - h * 0.42);
    g.closePath();
    g.fill();
    tx += w * (0.55 + tr() * 0.45);
  }
  g.fillStyle = "#24343c";
  g.fillRect(0, treeBase - 2, W, 5);

  // flat shadow facet on mountains
  // distant haze band just above the ridge line, flat
  g.fillStyle = hor;
  g.globalAlpha = 0.0;
  g.globalAlpha = 1;

  // Crisp cel-shaded comic clouds: cream fill, ink outline, flat grey-blue underside.
  const cloud = (cx, cy, sc) => {
    const puffs = [[0, 0, 34], [30, 6, 26], [-30, 8, 24], [12, -14, 24], [-14, -10, 20], [52, 12, 16], [-50, 14, 14]];
    const draw = (fill, dy) => {
      g.fillStyle = fill;
      g.beginPath();
      for (const [ox, oy, r] of puffs) {
        g.moveTo(cx + (ox + r) * sc, cy + (oy + dy) * sc);
        g.arc(cx + ox * sc, cy + (oy + dy) * sc, r * sc, 0, Math.PI * 2);
      }
      g.fill();
    };
    // ink outline: draw slightly larger dark shape first
    g.save();
    g.strokeStyle = "#16110d";
    draw("#16110d", 0);
    g.restore();
    // outline via stroke of union is hard; approximate by drawing dark circles bigger
    g.fillStyle = "#16110d";
    for (const [ox, oy, r] of puffs) { g.beginPath(); g.arc(cx + ox * sc, cy + oy * sc, r * sc + 2.5, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = "#efe6d2";
    for (const [ox, oy, r] of puffs) { g.beginPath(); g.arc(cx + ox * sc, cy + oy * sc, r * sc, 0, Math.PI * 2); g.fill(); }
    // flat underside shadow block
    g.save();
    g.beginPath();
    for (const [ox, oy, r] of puffs) { g.moveTo(cx + (ox + r) * sc, cy + oy * sc); g.arc(cx + ox * sc, cy + oy * sc, r * sc, 0, Math.PI * 2); }
    g.clip();
    g.fillStyle = "#c9c2b4";
    g.fillRect(cx - 80 * sc, cy + 10 * sc, 160 * sc, 40 * sc);
    g.fillStyle = "#16110d";
    g.fillRect(cx - 80 * sc, cy + 9 * sc, 160 * sc, 1.5);
    g.restore();
  };
  for (let i = 0; i < 9; i++) {
    const cx = (i + 0.5) * (W / 9) + (rnd() - 0.5) * 50;
    const cy = 50 + rnd() * (horizon - 170);
    cloud(cx, cy, 0.55 + rnd() * 0.55);
    if (cx < 90) cloud(cx + W, cy, 0.8);
  }
  void hex;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  return { tex, fog: pal[3] };
}

export function createSkyDome() {
  const { tex, fog } = paintSky("crown");
  const geo = new THREE.SphereGeometry(70, 32, 16);
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false });
  const dome = new THREE.Mesh(geo, mat);
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  dome.userData.biome = "crown";
  dome.userData.fog = fog;
  return dome;
}

export function setSkyBiome(dome, biomeId) {
  if (!dome || dome.userData.biome === biomeId) return null;
  const { tex, fog } = paintSky(biomeId);
  dome.material.map?.dispose();
  dome.material.map = tex;
  dome.material.needsUpdate = true;
  dome.userData.biome = biomeId;
  dome.userData.fog = fog;
  return fog;
}
