// A World of Ronan — Infinite Replayability RPG: Realm of Ronan data
// 10 biomes with Kings & Stewards, house/faction map symbols, 3-tier quest ladder,
// reputation, difficulty modes, and level scaling. Lore adapted from the
// Kingdom of Ronan lore base (original Later Earth canon only).
import { mulberry32, safeInt, clamp } from "./utils.js";

export const CHUNK = 32;
export const MAX_ACTIVE_QUESTS = 5;
export const KING_AUDIENCE_REP = 20;
export const HEARTLAND_RADIUS = 104; // world units from the heart of Ronan Crossing

// ---------------------------------------------------------------- biomes
export const BIOMES = [
  { id: "crown", seat: "The Crown of Ronan", short: "Crown", biome: "Heartland Plains", realm: "Campus Concordiae", roots: "Latin: plain of harmony",
    king: "High King Vitellus", kingFull: "High King Vitellus Aureon of House Aureon", queen: "Queen Herenia", steward: "Steward Saphra",
    symbol: "crown", color: "#86b84e", ground: "#ffffff", council: false },
  { id: "bloodborne", seat: "House of the Bloodborne", short: "Bloodborne", biome: "Highlands & Mountains", realm: "Parvata", roots: "Sanskrit: mountain",
    king: "King Montanus", steward: "Steward Bar-Tura", symbol: "chalice", color: "#8d8f86", ground: "#c9ccc6", council: true },
  { id: "skar", seat: "House of the Skar", short: "Skar", biome: "Volcanic Forge Mesa", realm: "Beth-Nura", roots: "Aramaic: house of fire",
    king: "King Dahan", steward: "Steward Ferran", symbol: "anvil", color: "#8a4632", ground: "#c79a84", council: true },
  { id: "bloodmoon", seat: "House of the Bloodmoon", short: "Bloodmoon", biome: "Twilight Forest", realm: "Silva Sahra", roots: "Latin silva (forest) and Aramaic sahra (moon)",
    king: "King Chandrel", steward: "Steward Silvanus", symbol: "tower", color: "#3f5d4a", ground: "#9fb59a", council: true },
  { id: "sablewind", seat: "House SableWind", short: "SableWind", biome: "Great Desert", realm: "Marudesh", roots: "Sanskrit: desert land",
    king: "King Shamshan", steward: "Steward Arenus", symbol: "feather", color: "#e0b85a", ground: "#f3dda0", council: true },
  { id: "gratia", seat: "House Gratia", short: "Gratia", biome: "River Valley", realm: "Vallis Gratiae", roots: "Latin: valley of grace",
    king: "King Nahriel", steward: "Steward Nadika", symbol: "scales", color: "#5aa36a", ground: "#c6e2b0", council: true },
  { id: "sixth", seat: "The Sixth House", short: "Sixth House", biome: "Misty Swamp", realm: "Padma Palus", roots: "Sanskrit padma (lotus) and Latin palus (marsh)",
    king: "King Paludus", steward: "Steward Mayan", symbol: "bell", color: "#5f6e3c", ground: "#a8b184", council: true },
  { id: "temple", seat: "The Ronan Temple", short: "Temple", biome: "Snow Peaks", realm: "Talgan", roots: "Aramaic talga: snow",
    king: "King Himavan", steward: "Steward Nivalis", symbol: "temple", color: "#dbe8f2", ground: "#e8f1f8", council: true },
  { id: "rcc", seat: "Ronan Colonial Company", short: "RCC", biome: "Grand Port City", realm: "Portus Yamma", roots: "Latin portus (port) and Aramaic yamma (sea)",
    king: "King Samudran", steward: "Steward Marinus", symbol: "ship", color: "#3f86a8", ground: "#bcd8e2", council: true },
  { id: "university", seat: "University of Elemental Arcane Knowledge", short: "University", biome: "Arcane Steppe", realm: "Vidya", roots: "Sanskrit: knowledge",
    king: "King Hekhmon", steward: "Steward Sapiens", symbol: "book", color: "#9a78c8", ground: "#d6c6ea", council: true },
];
export const BIOME_BY_ID = Object.fromEntries(BIOMES.map((b, i) => [b.id, { ...b, index: i }]));

export const FACTIONS = [
  { id: "legion", name: "Ronan Legion", symbol: "legion" },
  { id: "shadow", name: "Shadow Dagger", symbol: "shadow" },
];

// Map house name (as used by town alignments) -> biome id
export const HOUSE_NAME_TO_ID = {
  "House of the Bloodborne": "bloodborne",
  "House of the Skar": "skar",
  "House of the Bloodmoon": "bloodmoon",
  "House SableWind": "sablewind",
  "House Gratia": "gratia",
  "The Sixth House": "sixth",
};

function hash(seed, x, z, salt = 0) {
  let h = Math.imul(seed | 0, 374761393) ^ Math.imul(x | 0, 668265263) ^
    Math.imul(z | 0, 2147483647) ^ Math.imul(salt + 1, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h ^= h >>> 16;
  return h >>> 0;
}
const unit = (seed, x, z, salt = 0) => hash(seed, x, z, salt) / 4294967296;
function noise(seed, x, z, salt = 0) {
  const x0 = Math.floor(x), z0 = Math.floor(z);
  const tx = x - x0, tz = z - z0;
  const sx = tx * tx * (3 - 2 * tx), sz = tz * tz * (3 - 2 * tz);
  const a = unit(seed, x0, z0, salt), b = unit(seed, x0 + 1, z0, salt);
  const c = unit(seed, x0, z0 + 1, salt), d = unit(seed, x0 + 1, z0 + 1, salt);
  return (a + (b - a) * sx) * (1 - sz) + (c + (d - c) * sx) * sz;
}

// Seeded rotation so each world seed lays the nine outer realms differently.
export function biomeRotation(seed) {
  return unit(seed, 7, 3, 41) * Math.PI * 2;
}

export function biomeAt(seed, x, z) {
  const dx = x - 16, dz = z - 16;
  const d = Math.hypot(dx, dz);
  // Wobbly border so biome edges look natural on the map.
  const wobble = (noise(seed, x / 70, z / 70, 43) - 0.5) * 44;
  if (d + wobble < HEARTLAND_RADIUS) return BIOMES[0];
  let a = Math.atan2(dx, -dz) - biomeRotation(seed); // 0 = north, clockwise
  a = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const sector = Math.floor(a / (Math.PI * 2 / 9)) % 9;
  return BIOMES[1 + sector];
}

export function biomeForChunk(seed, cx, cz) {
  return biomeAt(seed, cx * CHUNK + 16, cz * CHUNK + 16);
}

// A representative point for each biome's seat banner on the map.
export function biomeSeatPoint(seed, index) {
  if (index === 0) return { x: 16, z: 16 };
  const mid = (index - 1 + 0.5) * (Math.PI * 2 / 9) + biomeRotation(seed);
  const r = HEARTLAND_RADIUS + 120;
  return { x: 16 + Math.sin(mid) * r, z: 16 - Math.cos(mid) * r };
}

// ---------------------------------------------------------------- difficulty
export const DIFFICULTIES = [
  { id: 1, name: "Story Mode", incoming: 0.35, foeHp: 0.8, regen: 1.6, about: "Easiest. Chill exploration with very gentle foes." },
  { id: 2, name: "Adventurer", incoming: 0.7, foeHp: 0.9, regen: 1.2, about: "Relaxed. Foes hit softer than normal." },
  { id: 3, name: "Heroic", incoming: 1.0, foeHp: 1.0, regen: 1.0, about: "Balanced. The classic Ronan challenge." },
  { id: 4, name: "Champion", incoming: 1.45, foeHp: 1.3, regen: 0.9, about: "Harder. Tougher foes with more health." },
  { id: 5, name: "Hardcore Survival", incoming: 1.85, foeHp: 1.5, regen: 0.8, survival: true, about: "Toughest. Eat and drink to keep Hunger and Thirst up." },
];
export function difficultyInfo(id) {
  return DIFFICULTIES[clamp(safeInt(id) || 3, 1, 5) - 1];
}

// ---------------------------------------------------------------- level scaling
export function levelOf(st) {
  return Math.max(1, safeInt(st?.level || 1));
}
export function foeHpScale(level, diff) {
  return (1 + 0.22 * (level - 1)) * difficultyInfo(diff).foeHp;
}
export function foeDmgScale(level) {
  return 1 + 0.12 * (level - 1);
}
export function xpScale(level) {
  return 1 + 0.15 * (level - 1);
}
export function rewardScale(level) {
  return 1 + 0.12 * (level - 1);
}
export function scaledReward(base, level) {
  return Math.max(1, safeInt(Math.round(base * rewardScale(level))));
}

// ---------------------------------------------------------------- quest ladder
export const QUEST_TIERS = {
  common: { id: "common", name: "Commoner Quest", short: "Commoner", rep: 3, gold: 18, xp: 25 },
  council: { id: "council", name: "Constitutional Council Quest", short: "Council", rep: 5, gold: 40, xp: 55 },
  royal: { id: "royal", name: "Royal Quest", short: "Royal", rep: 8, gold: 80, xp: 110 },
};

export const QUEST_COLORS = ["#ffd23f", "#4fd2ff", "#ff7ad9", "#8dff6a", "#ff9a3f"];

export const CAVE_ITEMS = {
  key: { id: "key", name: "Old Iron Key", short: "Key" },
  necklace: { id: "necklace", name: "Silver Necklace", short: "Necklace" },
  sword: { id: "sword", name: "Knight's Sword", short: "Sword" },
  relic: { id: "relic", name: "Old Relic", short: "Relic" },
  scepter: { id: "scepter", name: "Haunted Scepter Shard", short: "Scepter Shard" },
  crystal: { id: "crystal", name: "Arcane Crystal", short: "Crystal" },
};

// Quest templates. kind: "fetch" (collect an item in a cave), "visit" (reach a landmark), "slay" (defeat foes near a landmark).
export const QUEST_TEMPLATES = [
  // Commoner
  { id: "lost-key", tier: "common", title: "The Lost Key", giver: "Miller the Merchant", item: "key", kind: "fetch", shared: true,
    text: "I dropped my old iron key in the cave outside town. Could you bring it back?" },
  { id: "lost-necklace", tier: "common", title: "The Lost Necklace", giver: "Elsie the Weaver", item: "necklace", kind: "fetch", shared: true,
    text: "My silver necklace was lost in the cave outside town. Please find it for me." },
  { id: "lost-sword", tier: "common", title: "The Lost Sword", giver: "Bram the Smith", item: "sword", kind: "fetch", shared: true,
    text: "A knight's sword went missing in the cave outside town. Bring it home and I'll be grateful." },
  { id: "ogre-chief", tier: "common", title: "Rage of the Ogre Chief", giver: "Varro Popidius", kind: "slay", count: 2, place: "monsters", house: "bloodborne",
    text: "The Ogre Chief's raiders trouble the roads. Defeat 2 foes at a monster camp." },
  { id: "strange-caves", tier: "common", title: "The Strange Caves", giver: "Ranneth", kind: "fetch", item: "relic", place: "cave", house: "sixth",
    text: "Strange caves hide old relics. Bring one back from a cave." },
  { id: "forest-troll", tier: "common", title: "Cry of the Forest Troll", giver: "Nedhellas Fernhollow", kind: "visit", place: "shrine", house: "bloodmoon",
    text: "Light the pilgrim shrine so travelers feel safe from the forest troll." },
  { id: "deep-wood-road", tier: "common", title: "Deep Wood Road", giver: "Yanis Giroux", kind: "visit", place: "camp", house: "bloodmoon",
    text: "Check on the travelers' camp along the deep wood road." },
  // Council
  { id: "unwelcome-grotto", tier: "council", title: "The Unwelcome Grotto", giver: "House of the Skar", kind: "slay", count: 3, place: "cave", house: "skar",
    text: "Clear the foes lurking near a cave grotto." },
  { id: "troll-lair", tier: "council", title: "The Troll Chief's Lair", giver: "House of the Bloodmoon", kind: "visit", place: "ruins", house: "bloodmoon",
    text: "Scout the ancient ruins said to hide the Troll Chief's lair." },
  { id: "caravans-siege", tier: "council", title: "Caravans Under Siege", giver: "House SableWind", kind: "visit", place: "town", house: "sablewind",
    text: "Caravans vanished along the roads. Visit an outlying town and check on its traders." },
  { id: "mountain-oaths", tier: "council", title: "Oaths of the Highlands", giver: "House of the Bloodborne", kind: "visit", place: "shrine", house: "bloodborne",
    text: "Renew the old oaths at a pilgrim shrine." },
  { id: "river-mills", tier: "council", title: "Mills of the River Valley", giver: "House Gratia", kind: "visit", place: "town", house: "gratia",
    text: "House Gratia asks you to visit a town and share news with its millers." },
  { id: "swamp-relics", tier: "council", title: "Relics of the Misty Swamp", giver: "The Sixth House", kind: "fetch", item: "relic", place: "cave", house: "sixth",
    text: "The Sixth House seeks an old relic from a cave." },
  { id: "temple-light", tier: "council", title: "Light of the Snow Peaks", giver: "The Ronan Temple", kind: "visit", place: "shrine", house: "temple",
    text: "The Ronan Temple asks you to visit a shrine and tend its light." },
  { id: "port-ledger", tier: "council", title: "Ledger of the Grand Port", giver: "Ronan Colonial Company", kind: "visit", place: "town", house: "rcc",
    text: "The Ronan Colonial Company needs a message carried to an outlying town." },
  { id: "steppe-crystal", tier: "council", title: "Crystal of the Arcane Steppe", giver: "University of Elemental Arcane Knowledge", kind: "fetch", item: "crystal", place: "cave", house: "university",
    text: "The University seeks an arcane crystal from a cave." },
  // Royal (adapted throne audiences and royal records)
  { id: "haunted-scepter", tier: "royal", title: "The Haunted Scepter", giver: "High King Vitellus", kind: "fetch", item: "scepter", place: "cave",
    text: "Ranneth found a strange scepter, and ghosts now trouble the castle. Recover a scepter shard from a cave so the University can study it." },
  { id: "inn-grant", tier: "royal", title: "Vitellus's Inn", giver: "High King Vitellus", kind: "visit", place: "town",
    text: "Zadeva and Bjorn asked the King to fund their inn. Visit an outlying town and see that the inn grant reaches them." },
  { id: "eclipse", tier: "royal", title: "The Unresolved Eclipse", giver: "High King Vitellus", kind: "slay", count: 3, place: "ruins",
    text: "An eclipse left homes dark, and night creatures roam the ruins. Defeat 3 foes at ancient ruins to regain the blessing of Solara." },
  { id: "wood-blood-flame", tier: "royal", title: "Wood, Blood and Flame", giver: "High King Vitellus", kind: "slay", count: 3, place: "monsters",
    text: "Defend the caravans: defeat 3 foes at a monster camp." },
  { id: "storytelling-contest", tier: "royal", title: "The Storytelling Contest", giver: "High King Vitellus", kind: "visit", place: "town",
    text: "Alelie Beaufort asked for a storytelling contest. Carry the royal invitation to an outlying town." },
];
export const QUEST_BY_ID = Object.fromEntries(QUEST_TEMPLATES.map((q) => [q.id, q]));

// ---------------------------------------------------------------- caves
const CAVE_NAMES = ["Lantern", "Echo", "Mossy", "Hollow", "Whisper", "Amber", "Old Oak", "Silver"];
export function caveForChunk(seed, d) {
  const { cx, cz } = d;
  if (cx === 0 && cz === 0) return null;
  const guaranteed = cx === 1 && cz === -1;
  const rng = mulberry32((hash(seed, cx, cz, 77) % 999983) + 1);
  if (!guaranteed && rng() > 0.2) return null;
  // Find a dry open spot, preferring the chunk corners away from roads.
  const spots = guaranteed ? [[6, 24], [25, 24], [6, 6], [25, 6]] : [[6, 6], [25, 6], [6, 25], [25, 25], [9, 22], [22, 9]];
  for (const [sx, sz] of spots) {
    let ok = true;
    for (let z = sz - 3; z <= sz + 3 && ok; z++) for (let x = sx - 3; x <= sx + 3; x++) {
      if (x < 1 || z < 1 || x > 30 || z > 30) { ok = false; break; }
      if (d.walls[z][x] || d.ground[z][x] === "water") { ok = false; break; }
      if ((d.buildings || []).some((b) => x + cx * CHUNK >= b.x0 - 1 && x + cx * CHUNK <= b.x0 + b.w && z + cz * CHUNK >= b.z0 - 1 && z + cz * CHUNK <= b.z0 + b.h)) { ok = false; break; }
    }
    if (!ok) continue;
    const ox = cx * CHUNK, oz = cz * CHUNK;
    const name = guaranteed ? "Lantern Cave" : CAVE_NAMES[Math.floor(rng() * CAVE_NAMES.length)] + " Cave";
    return {
      id: "cave_" + cx + "_" + cz, name, cx, cz, lx: sx, lz: sz,
      x: ox + sx + 0.5, z: oz + sz + 1.5,
      center: { x: ox + sx + 0.5, z: oz + sz + 0.5 },
      guaranteed,
    };
  }
  return null;
}

export function carveCave(d, cave) {
  const { lx, lz } = cave;
  // A rocky hill with a dark mouth facing south.
  for (let z = lz - 2; z <= lz + 1; z++) for (let x = lx - 2; x <= lx + 2; x++) {
    const edge = x === lx - 2 || x === lx + 2 || z === lz - 2;
    if (z === lz + 1 && Math.abs(x - lx) <= 1) { d.ground[z][x] = "dirt"; continue; }
    if (edge || z === lz - 1) d.walls[z][x] = "stone";
    else d.walls[z][x] = "stone";
    d.ground[z][x] = "dirt";
  }
  // Mouth opening
  d.walls[lz + 1][lx] = null;
  d.walls[lz][lx] = null;
  d.ground[lz + 1][lx] = "dirt";
  d.ground[lz][lx] = "dirt";
  d.props = d.props.filter((p) => Math.hypot(p.x - cave.center.x, p.z - cave.center.z) > 3.6);
  d.landmarks.push({ id: "land_" + cave.id, type: "cave", name: cave.name, x: cave.x, z: cave.z + 1.2, coins: 12, xp: 18 });
  cave.itemSpots = [
    { x: cave.center.x - 1.0, z: cave.center.z + 1.6 },
    { x: cave.center.x + 1.0, z: cave.center.z + 1.6 },
    { x: cave.center.x, z: cave.center.z + 2.6 },
    { x: cave.center.x - 1.6, z: cave.center.z + 2.8 },
    { x: cave.center.x + 1.6, z: cave.center.z + 2.8 },
  ];
  d.cave = cave;
  return cave;
}

// ---------------------------------------------------------------- map symbols (canvas)
export function drawSymbol(ctx, kind, x, y, s = 16) {
  ctx.save();
  ctx.translate(x, y);
  const u = s / 16;
  ctx.scale(u, u);
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = "#1a120b";
  ctx.fillStyle = "#f4ead2";
  ctx.beginPath(); ctx.arc(0, 0, 9.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.lineJoin = "round";
  const poly = (pts, fill) => { ctx.beginPath(); pts.forEach(([a, b], i) => i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.stroke(); };
  if (kind === "crown") {
    poly([[-6, 4], [-6, -3], [-3, 0], [0, -5], [3, 0], [6, -3], [6, 4]], "#f2c230");
    ctx.fillStyle = "#c0392b"; ctx.fillRect(-4, 2, 8, 1.6);
  } else if (kind === "chalice") {
    ctx.strokeStyle = "#9aa0a8"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-6, 6); ctx.lineTo(6, -5); ctx.moveTo(6, 6); ctx.lineTo(-6, -5); ctx.stroke();
    ctx.strokeStyle = "#1a120b"; ctx.lineWidth = 1.2;
    poly([[-3.5, -4], [3.5, -4], [2.5, 1], [-2.5, 1]], "#d8dde3");
    ctx.fillStyle = "#d8dde3"; ctx.fillRect(-0.8, 1, 1.6, 3.5); ctx.fillRect(-3, 4.5, 6, 1.5);
    poly([[-2.5, -6.5], [-1, -5], [0, -7], [1, -5], [2.5, -6.5], [2.5, -4.5], [-2.5, -4.5]], "#f2c230");
  } else if (kind === "anvil") {
    poly([[-7, 2], [-1, -6], [6, 2]], "#5a4a44");
    poly([[-6, -1], [5, -1], [7, 1], [2, 2], [2, 4], [4, 5.5], [-4, 5.5], [-2, 4], [-2, 2], [-5, 1]], "#3a3d44");
    poly([[-2, -7], [0, -3.5], [2, -7], [1.2, -2], [-1.2, -2]], "#ff8a2a");
  } else if (kind === "tower") {
    ctx.fillStyle = "#c0392b"; ctx.beginPath(); ctx.arc(2.5, -3, 4.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    poly([[-4, 6], [-4, -2], [-2, -2], [-2, -4], [0, -4], [0, -2], [2, -2], [2, 6]], "#d8dde3");
    ctx.fillStyle = "#2c3e50"; ctx.fillRect(-1.8, 2.5, 1.8, 3.5);
  } else if (kind === "feather") {
    ctx.strokeStyle = "#3b6fd8"; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -7.5); ctx.lineTo(0, 7.5); ctx.moveTo(-7.5, 0); ctx.lineTo(7.5, 0); ctx.stroke();
    ctx.strokeStyle = "#1a120b";
    poly([[-4, 6], [4, -6], [5, -3], [-1, 6]], "#2b2b33");
    ctx.strokeStyle = "#f4ead2"; ctx.beginPath(); ctx.moveTo(-4, 6); ctx.lineTo(4.5, -5.5); ctx.stroke();
  } else if (kind === "scales") {
    ctx.strokeStyle = "#3f7d3a"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0.5, 7, 0.4, Math.PI - 0.4); ctx.stroke();
    ctx.strokeStyle = "#1a120b"; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, 6); ctx.moveTo(-6, -3); ctx.lineTo(6, -3); ctx.stroke();
    poly([[-6, -3], [-8, 1], [-4, 1]], "#f2c230");
    poly([[6, -3], [4, 1], [8, 1]], "#f2c230");
    poly([[-2.5, -5.5], [-1.2, -4.2], [0, -6.5], [1.2, -4.2], [2.5, -5.5], [2.5, -4], [-2.5, -4]], "#f2c230");
  } else if (kind === "bell") {
    ctx.strokeStyle = "#6a3fa0"; ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 3; const px = Math.cos(a) * 7.6, py = Math.sin(a) * 7.6; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.closePath(); ctx.stroke();
    poly([[-4, 3.5], [-3, -1], [-1.5, -3.5], [1.5, -3.5], [3, -1], [4, 3.5]], "#e0b040");
    ctx.fillStyle = "#6b4a12"; ctx.beginPath(); ctx.arc(0, 5, 1.2, 0, Math.PI * 2); ctx.fill();
  } else if (kind === "temple") {
    poly([[-7, -1], [0, -6], [7, -1]], "#b03a2e");
    ctx.fillStyle = "#f4ead2"; ctx.fillRect(-6, -1, 12, 1.5);
    for (const cx of [-4.5, -1.5, 1.5, 4.5]) { ctx.fillStyle = "#e8dcc0"; ctx.fillRect(cx - 0.7, 0.5, 1.4, 5); ctx.strokeRect(cx - 0.7, 0.5, 1.4, 5); }
    ctx.fillStyle = "#f4ead2"; ctx.fillRect(-6.5, 5.5, 13, 1.5);
    poly([[1, 0], [7.5, 0], [7.5, 5], [1, 5]], "#ffffff");
    ctx.beginPath(); ctx.moveTo(4.2, 0); ctx.lineTo(4.2, 5); ctx.stroke();
  } else if (kind === "ship") {
    ctx.fillStyle = "#2d6fa8"; ctx.fillRect(-8, 4.5, 16, 3);
    poly([[-6.5, 4.5], [6.5, 4.5], [4.5, 7.2], [-4.5, 7.2]], "#7a4a22");
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(0, 4.5); ctx.stroke();
    poly([[0.6, -6.5], [5.5, 3.5], [0.6, 3.5]], "#ffffff");
    poly([[-0.6, -5], [-4.5, 3.5], [-0.6, 3.5]], "#f2c230");
    ctx.strokeStyle = "#d8dde3"; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(-2, 1); ctx.moveTo(-2, -4); ctx.lineTo(-6, 1); ctx.stroke();
  } else if (kind === "book") {
    poly([[-7, -4], [-0.5, -2.5], [-0.5, 5.5], [-7, 4]], "#ffffff");
    poly([[7, -4], [0.5, -2.5], [0.5, 5.5], [7, 4]], "#ffffff");
    ctx.fillStyle = "#ff7a2a"; ctx.beginPath(); ctx.arc(-3.8, 0.8, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#4aa3ff"; ctx.beginPath(); ctx.arc(3.8, 0.8, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f2d230"; ctx.fillRect(-4.6, -6.5, 1.6, 2.2);
    ctx.fillStyle = "#7a4fd0"; ctx.fillRect(3, -6.5, 1.6, 2.2);
  } else if (kind === "legion") {
    poly([[-5.5, -5.5], [5.5, -5.5], [5.5, 1], [0, 6.5], [-5.5, 1]], "#b5763a");
    ctx.strokeStyle = "#e8dcc0"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-3, 5); ctx.lineTo(4, -6); ctx.stroke();
    ctx.fillStyle = "#e8dcc0"; ctx.beginPath(); ctx.moveTo(5, -7.5); ctx.lineTo(3, -4.5); ctx.lineTo(5.5, -4.8); ctx.closePath(); ctx.fill();
  } else if (kind === "shadow") {
    poly([[-6, 6], [-4, -3], [0, -6.5], [4, -3], [6, 6], [2, 4.5], [0, 6.5], [-2, 4.5]], "#2a2433");
    ctx.strokeStyle = "#e8ecf0"; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(0, -4.5); ctx.lineTo(0, 3.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-2.5, -1.5); ctx.lineTo(2.5, -1.5); ctx.stroke();
  } else if (kind === "cave") {
    poly([[-7, 6], [-6, -2], [-2, -6], [3, -6], [7, -1], [7, 6]], "#6d6258");
    ctx.fillStyle = "#120e0a"; ctx.beginPath(); ctx.moveTo(-3.5, 6); ctx.lineTo(-3.5, 0); ctx.arc(0, 0, 3.5, Math.PI, 0); ctx.lineTo(3.5, 6); ctx.closePath(); ctx.fill();
  } else if (kind === "town") {
    poly([[-6, 6], [-6, 0], [-3, -3], [0, 0], [0, 6]], "#c9a06a");
    poly([[0, 6], [0, -1], [3.5, -5], [7, -1], [7, 6]], "#b5844e");
  }
  ctx.restore();
}

export function drawQuestMarker(ctx, x, y, n, color, r = 9) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.25); ctx.lineTo(r, 0); ctx.lineTo(0, r * 1.25); ctx.lineTo(-r, 0); ctx.closePath();
  ctx.fillStyle = color; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = "#140e08"; ctx.stroke();
  ctx.fillStyle = "#140e08";
  ctx.font = "bold " + Math.round(r * 1.25) + "px sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(String(n), 0, 0.5);
  ctx.restore();
}
