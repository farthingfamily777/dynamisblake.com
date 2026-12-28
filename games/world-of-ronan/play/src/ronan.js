// A World of Ronan — Kingdom of Ronan v1 (Later Earth)
// Constitutional monarchy, the 9-seat Constitutional Council, enterable seeded buildings,
// and the guilds of the Kingdom.
import { mulberry32, safeInt, hashString } from "./utils.js";

export const KINGDOM = "Kingdom of Ronan";

export const ROYAL_HOUSES = [
  "House of the Bloodborne",
  "House of the Skar",
  "House of the Bloodmoon",
  "House SableWind",
  "House Gratia",
  "The Sixth House",
];

export const COUNCIL_SEATS = [
  ...ROYAL_HOUSES.map((name) => ({ name, kind: "Royal House" })),
  { name: "The Ronan Temple", kind: "Institutional Seat" },
  { name: "The Ronan Colonial Company", kind: "Institutional Seat" },
  { name: "University of Elemental Arcane Knowledge", kind: "Institutional Seat" },
];

export const BUILDING_TYPES = {
  shop: { name: "Merchant's Shop", short: "Shop" },
  home: { name: "Villager's Home", short: "Home" },
  temple: { name: "Ronan Temple", short: "Temple" },
  tavern: { name: "Tavern", short: "Tavern" },
  rcc: { name: "Ronan Colonial Company Hall", short: "RCC Hall" },
  university: { name: "University of Elemental Arcane Knowledge", short: "University" },
  shadow: { name: "Shadow Dagger Sanctum", short: "Shadow Dagger" },
  barracks: { name: "Ronan Legion Barracks", short: "Legion Barracks" },
};

export const GUILDS = {
  rcc: {
    name: "Ronan Colonial Company",
    short: "RCC",
    hall: "rcc",
    about: "The monopolistic trade empire. It runs its own standing army and the Kingdom's only Navy, which the Crown contracts. A hall for rogues, politicians, pilgrims, bards, agents, spellswords, and battle mages.",
    ranks: ["Deckhand", "Trader", "Factor", "Company Captain", "Trade Lord"],
  },
  university: {
    name: "University of Elemental Arcane Knowledge",
    short: "University",
    hall: "university",
    about: "The Mages Guild of the Kingdom of Ronan, where scholars study Fire, Lightning, Ice, and Poison.",
    ranks: ["Novice", "Adept", "Scholar", "Magister", "Archmage"],
  },
  shadow: {
    name: "Shadow Dagger",
    short: "Shadow Dagger",
    hall: "shadow",
    about: "The discreet guild that pays for bold contracts against troublesome outlaws across the Kingdom.",
    ranks: ["Whisper", "Shade", "Blade", "Night Captain", "Grandmaster"],
  },
  legion: {
    name: "Ronan Legion",
    short: "Legion",
    hall: "barracks",
    about: "The King's standing army. The Legion protects Crown towns and the roads of the Kingdom.",
    ranks: ["Recruit", "Legionary", "Sergeant", "Centurion", "Legate"],
  },
};

export function cleanSeedNumber(n) {
  let v = Math.abs(safeInt(n)) || 12345;
  while (String(v).includes("666")) v += 1;
  return v;
}

export function buildingSeed(worldSeed, id) {
  return cleanSeedNumber(hashString(String(cleanSeedNumber(worldSeed)) + "|" + id) ^ Math.imul(cleanSeedNumber(worldSeed), 2654435761));
}

// ---------------------------------------------------------------- lore topics
export function loreTopics(seed = 1) {
  const rng = mulberry32(cleanSeedNumber(seed));
  const house = ROYAL_HOUSES[Math.floor(rng() * ROYAL_HOUSES.length)];
  const seats = COUNCIL_SEATS.map((s) => s.name).join(", ");
  return [
    { title: "Kingdom of Ronan", text: "The Kingdom of Ronan is a constitutional monarchy. The Crown reigns, and the law is shaped by the Constitutional Council." },
    { title: "Constitutional Council", text: "The Constitutional Council has nine seats: " + seats + "." },
    { title: "Royal Houses", text: "Six royal houses hold council seats: " + ROYAL_HOUSES.join(", ") + ". Around here, folks speak often of " + house + "." },
    { title: "Ronan Legion", text: "The Ronan Legion is the King's standing army. Legion soldiers guard the Crown towns and keep the roads safe." },
    { title: "King Ronan", text: "Long ago, before the Crown and the Council, King Ronan ruled as the original legendary god-king: a Viking-pirate sea-king with a braided beard and an iron crown, whose ships carried both trade and war. The Ronan Colonial Company still mints his profile on its trade coins." },
    { title: "House of the Bloodborne", text: "House of the Bloodborne is the quasi-vampire banking house of the highlands. Its pale lords keep the realm's gold in mountain vaults, lend coin to kings and companies alike, and collect every debt." },
    { title: "House of the Bloodmoon", text: "House of the Bloodmoon is the werewolf house of the twilight forest. Its hunters and pack-lords run the moonlit woods, and old songs say the Bloodmoon court grows wilder when the moon is full." },
    { title: "Ronan Colonial Company", text: "The Ronan Colonial Company is a mighty trade empire, chartered in the name of King Ronan, the legendary Viking-pirate god-king of old. It is a merchant house, a fighting house, and a house of rogues, and it owns some of our towns, the company towns. Rogues, politicians, pilgrims, bards, agents, spellswords, and battle mages all pass through its halls." },
    { title: "RCC Navy", text: "The Kingdom has no royal navy. The Crown contracts the Ronan Colonial Company's Navy, and the Company also keeps a sizable standing army." },
    { title: "Arcane University", text: "The University of Elemental Arcane Knowledge is our Mages Guild. Its halls glow with Fire, Lightning, Ice, and Poison crystals." },
    { title: "Shadow Dagger", text: "The Shadow Dagger guild posts paid contracts on troublesome outlaws. Their sanctum is quiet, dark, and easy to miss." },
  ];
}

// ---------------------------------------------------------------- alignments
export function settlementAlignment(seed, cx, cz) {
  const rng = mulberry32(buildingSeed(seed, "align_" + cx + "_" + cz));
  const r = rng();
  if (r < 0.4) return { kind: "crown", label: "Crown Town" };
  if (r < 0.72) {
    const house = ROYAL_HOUSES[Math.floor(rng() * ROYAL_HOUSES.length)];
    return { kind: "house", label: house + " Town", house };
  }
  return { kind: "rcc", label: "RCC Company Town" };
}

// ---------------------------------------------------------------- starting hub
// Adds the Kingdom of Ronan buildings to the starting settlement (chunk 0,0).
export function placeHubBuildings(level) {
  const buildings = [];
  const add = (b) => buildings.push({ ...b, chunk: "0,0" });
  const doorOf = (x0, z0, w, h, side) => {
    const mx = x0 + Math.floor(w / 2), mz = z0 + Math.floor(h / 2);
    if (side === "south") return { x: mx, z: z0 + h - 1, dx: 0, dz: 1 };
    if (side === "north") return { x: mx, z: z0, dx: 0, dz: -1 };
    if (side === "west") return { x: x0, z: mz, dx: -1, dz: 0 };
    return { x: x0 + w - 1, z: mz, dx: 1, dz: 0 };
  };
  const existing = [
    { x0: 10, z0: 4, w: 5, h: 4, side: "south", type: "shop", name: "Miller's Merchant Shop", wall: "plaster" },
    { x0: 17, z0: 4, w: 5, h: 4, side: "south", type: "temple", name: "Ronan Temple", wall: "brick" },
    { x0: 23, z0: 11, w: 5, h: 4, side: "west", type: "tavern", name: "Lantern & Loaf Tavern", wall: "plaster" },
    { x0: 4, z0: 11, w: 5, h: 4, side: "east", type: "home", name: "Weaver's Home", wall: "plaster" },
    { x0: 18, z0: 23, w: 5, h: 4, side: "north", type: "barracks", name: "Ronan Legion Barracks", wall: "brick" },
  ];
  for (const e of existing) {
    add({ id: "hub_" + e.type + "_" + e.x0 + "_" + e.z0, ...e, door: doorOf(e.x0, e.z0, e.w, e.h, e.side) });
  }
  const fresh = [
    { x0: 24, z0: 3, w: 6, h: 5, side: "south", type: "rcc", name: "Ronan Colonial Company Hall", wall: "brick" },
    { x0: 10, z0: 23, w: 5, h: 5, side: "north", type: "university", name: "University of Elemental Arcane Knowledge", wall: "stone" },
    { x0: 24, z0: 22, w: 6, h: 5, side: "north", type: "shadow", name: "Shadow Dagger Sanctum", wall: "stone" },
    { x0: 3, z0: 17, w: 5, h: 4, side: "north", type: "home", name: "Reed Family Home", wall: "plaster" },
  ];
  for (const e of fresh) {
    for (let z = e.z0; z < e.z0 + e.h; z++) for (let x = e.x0; x < e.x0 + e.w; x++) {
      const edge = x === e.x0 || x === e.x0 + e.w - 1 || z === e.z0 || z === e.z0 + e.h - 1;
      level.walls[z][x] = edge ? e.wall : "roof";
      level.ground[z][x] = "cobble";
    }
    const d = doorOf(e.x0, e.z0, e.w, e.h, e.side);
    level.walls[d.z][d.x] = "door";
    add({ id: "hub_" + e.type + "_" + e.x0 + "_" + e.z0, ...e, door: d });
  }
  // Clear props and foes that would sit inside or right in front of the new buildings.
  const inside = (x, z, pad) => buildings.some((b) =>
    x > b.x0 - pad && x < b.x0 + b.w + pad && z > b.z0 - pad && z < b.z0 + b.h + pad);
  level.props = level.props.filter((p) => !inside(p.x, p.z, 0.2) || !fresh.some((b) =>
    p.x > b.x0 - 0.2 && p.x < b.x0 + b.w + 0.2 && p.z > b.z0 - 0.2 && p.z < b.z0 + b.h + 0.2));
  level.foes = level.foes.filter((f) => !fresh.some((b) =>
    f.x > b.x0 - 1 && f.x < b.x0 + b.w + 1 && f.z > b.z0 - 1 && f.z < b.z0 + b.h + 1));
  level.npcs = level.npcs.filter((n) => !fresh.some((b) =>
    n.x > b.x0 - 0.5 && n.x < b.x0 + b.w + 0.5 && n.z > b.z0 - 0.5 && n.z < b.z0 + b.h + 0.5));
  for (const b of buildings) {
    b.approach = { x: b.door.x + 0.5 + b.door.dx * 1.15, z: b.door.z + 0.5 + b.door.dz * 1.15 };
  }
  level.buildings = buildings;
  level.settlement = { name: "Ronan Crossing", alignment: { kind: "crown", label: "Crown Town" } };
  return level;
}

// ---------------------------------------------------------------- open-world towns
const TOWN_PREFIX = ["Willow", "Amber", "Cedar", "Lark", "Moss", "Sunny", "Fern", "Copper",
  "Bluebell", "Maple", "Clover", "Hazel", "Juniper", "Meadow", "Pebble", "Thistle"];

export function placeTownBuildings(seed, d) {
  const { cx, cz, kind } = d;
  d.buildings = [];
  if (kind !== "hamlet" && kind !== "camp") return d;
  const rng = mulberry32(buildingSeed(seed, "town_" + cx + "_" + cz));
  const ox = cx * 32, oz = cz * 32;
  const align = settlementAlignment(seed, cx, cz);
  const townName = TOWN_PREFIX[Math.floor(rng() * TOWN_PREFIX.length)] + (kind === "hamlet" ? " Town" : " Outpost");
  d.settlement = { name: townName, alignment: align };

  // Clear the chunk of its old hamlet/camp and rebuild it as a town of enterable buildings.
  for (let z = 1; z < 31; z++) for (let x = 1; x < 31; x++) {
    d.walls[z][x] = null;
    if (d.ground[z][x] !== "water") d.ground[z][x] = "grass";
  }
  d.props = d.props.filter((p) => false);
  d.npcs = [];
  d.foes = [];
  // Roads through the middle.
  for (let i = 0; i < 32; i++) {
    for (const r of [15, 16]) {
      if (d.ground[i][r] !== "water") d.ground[i][r] = "cobble";
      if (d.ground[r][i] !== "water") d.ground[r][i] = "cobble";
    }
  }
  let serial = 0;
  const slots = [
    [2, 2], [7, 2], [19, 2], [25, 2],
    [2, 9], [7, 9], [19, 9], [25, 9],
    [2, 19], [7, 19], [19, 19], [25, 19],
  ];
  let types;
  if (kind === "hamlet") {
    types = ["shop", "temple", "tavern", "home", "rcc", "university", "shadow", "barracks", "home", "shop", "home", "tavern"];
  } else {
    types = ["shop", "tavern", "home", "barracks"];
  }
  const wallFor = { shop: "plaster", home: "plaster", temple: "brick", tavern: "plaster", rcc: "brick", university: "stone", shadow: "stone", barracks: "brick" };
  const dry = ([sx, sz]) => {
    for (let z = sz - 1; z <= sz + 6; z++) for (let x = sx - 1; x <= sx + 6; x++) {
      if (d.ground[z]?.[x] === "water") return false;
    }
    return true;
  };
  const openSlots = slots.filter(dry);
  openSlots.forEach(([sx, sz], i) => {
    if (i >= types.length) return;
    const type = types[i];
    const w = 5, h = 5;
    // Skip a slot if water runs through it.
    for (let z = sz - 1; z <= sz + h; z++) for (let x = sx - 1; x <= sx + w; x++) {
      if (d.ground[z]?.[x] === "water") return;
    }
    const north = sz < 15; // buildings north of the east-west road open south toward it
    const side = north ? "south" : "north";
    for (let z = sz; z < sz + h; z++) for (let x = sx; x < sx + w; x++) {
      const edge = x === sx || x === sx + w - 1 || z === sz || z === sz + h - 1;
      d.walls[z][x] = edge ? wallFor[type] : "roof";
      d.ground[z][x] = "cobble";
    }
    const mx = sx + Math.floor(w / 2);
    const dz = north ? sz + h - 1 : sz;
    d.walls[dz][mx] = "door";
    const door = { x: ox + mx, z: oz + dz, dx: 0, dz: north ? 1 : -1 };
    // Path from the door to the road.
    const step = north ? 1 : -1;
    for (let z = dz + step; north ? z <= 15 : z >= 16; z += step) {
      if (d.ground[z][mx] !== "water") d.ground[z][mx] = "cobble";
    }
    const count = types.slice(0, i).filter((t) => t === type).length;
    const base = BUILDING_TYPES[type].name;
    d.buildings.push({
      id: "town_" + cx + "_" + cz + "_" + type + "_" + serial++,
      type, name: count ? base + " " + (count + 1) : base,
      x0: ox + sx, z0: oz + sz, w, h, side, door, chunk: cx + "," + cz,
      approach: { x: door.x + 0.5, z: door.z + 0.5 + door.dz * 1.15 },
      town: townName, alignment: align,
    });
  });
  const prop = (type, x, z) => d.props.push({ id: "tp_" + cx + "_" + cz + "_" + serial++, type, x: ox + x + 0.5, z: oz + z + 0.5 });
  prop("well", 13, 13);
  prop("lamp", 18, 13);
  prop("lamp", 13, 18);
  prop("lamp", 18, 18);
  const nseed = () => safeInt(1000 + Math.floor(rng() * 900000));
  d.npcs.push({ id: "townnpc_" + cx + "_" + cz + "_a", seed: nseed(), x: ox + 14.5, z: oz + 18.5, customTopics: [] });
  d.npcs.push({ id: "townnpc_" + cx + "_" + cz + "_b", seed: nseed(), x: ox + 17.5, z: oz + 18.5, customTopics: [] });
  for (const l of d.landmarks) {
    l.x = ox + 15.5; l.z = oz + 14.5;
    l.name = townName + " (" + align.label + ")";
    if (kind === "hamlet") l.type = "town";
  }
  return d;
}

// ---------------------------------------------------------------- interiors
const FIRST = ["Mara", "Tobin", "Elsie", "Corin", "Petra", "Aldous", "Nessa", "Bram", "Iris", "Oswin", "Lyra", "Hobb", "Sela", "Dain", "Willa", "Garrick"];
const LAST = ["Thorn", "Fairwind", "Copperkettle", "Brightwater", "Ashdown", "Mosswood", "Larkspur", "Stonebrook", "Quill", "Hearth", "Dunmore", "Silverbell"];

const KEEPERS = {
  shop: { trade: "Merchant", title: "Merchant" },
  home: { trade: "Villager", title: "Resident" },
  temple: { trade: "Temple Priest", title: "Priest" },
  tavern: { trade: "Innkeeper", title: "Innkeeper" },
  rcc: { trade: "RCC Factor", title: "Factor" },
  university: { trade: "Arcane Scholar", title: "Scholar" },
  shadow: { trade: "Shadow Dagger Guildmaster", title: "Guildmaster" },
  barracks: { trade: "Legion Captain", title: "Captain" },
};

// Furniture piece: kind drives the look; box is the collision footprint.
function piece(list, kind, x, z, w, d, extra = {}) {
  list.push({ kind, x, z, w, d, ...extra });
}

export function generateInterior(worldSeed, b) {
  const seed = buildingSeed(worldSeed, b.id);
  const rng = mulberry32(seed);
  const type = b.type;
  const W = 13 + Math.floor(rng() * 3) * 2; // 13, 15, 17
  const D = 11 + Math.floor(rng() * 3);     // 11, 12, 13
  const palettes = {
    shop: [["timber", "plaster"], ["cobble", "timber"], ["timber", "brick"]],
    home: [["timber", "plaster"], ["timber", "timber"], ["cobble", "plaster"]],
    temple: [["stone", "stone"], ["cobble", "stone"], ["stone", "brick"]],
    tavern: [["timber", "timber"], ["timber", "plaster"], ["cobble", "brick"]],
    rcc: [["timber", "brick"], ["cobble", "timber"], ["timber", "plaster"]],
    university: [["stone", "stone"], ["cobble", "plaster"], ["stone", "brick"]],
    shadow: [["stone", "stone"], ["cobble", "stone"]],
    barracks: [["stone", "brick"], ["cobble", "stone"], ["stone", "timber"]],
  };
  const pal = palettes[type] || palettes.home;
  const [floor, wall] = pal[Math.floor(rng() * pal.length)];
  const tint = {
    shop: 0xffffff, home: 0xfff0d8, temple: 0xf4f0ff, tavern: 0xffe2b8,
    rcc: 0xe8f0ff, university: 0xe6e0ff, shadow: 0x8a7a9a, barracks: 0xffe8d0,
  }[type] || 0xffffff;

  const walls = Array.from({ length: D }, () => Array(W).fill(false));
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    if (x === 0 || z === 0 || x === W - 1 || z === D - 1) walls[z][x] = true;
  }
  const doorX = Math.floor(W / 2) + (rng() < 0.5 ? 0 : (rng() < 0.5 ? -1 : 1));
  const door = { x: doorX, z: D - 1 };

  const furniture = [];
  const boxes = [];
  const lights = [];
  const npcs = [];
  const decor = [];
  const cx = W / 2;

  const solid = (kind, x, z, w, d, extra) => {
    piece(furniture, kind, x, z, w, d, extra);
    boxes.push({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2, kind });
  };
  const soft = (kind, x, z, w, d, extra) => piece(furniture, kind, x, z, w, d, extra);
  const pillar = (x, z) => solid("pillar", x, z, 0.8, 0.8, { tall: true });
  const shelf = (x, z, w, style) => solid("shelf", x, z, w, 0.7, { style });
  const jitter = (a) => (rng() - 0.5) * a;

  const keeperName = FIRST[Math.floor(rng() * FIRST.length)] + " " + LAST[Math.floor(rng() * LAST.length)];
  const keeper = KEEPERS[type] || KEEPERS.home;

  if (type === "shop") {
    solid("counter", cx + jitter(1), 4.2, 4.2, 0.9);
    shelf(3.2, 1.4, 3.6, "goods");
    shelf(W - 3.2, 1.4, 3.6, "goods");
    if (rng() < 0.7) shelf(1.4, 4.5 + jitter(1), 0.7, "goods");
    solid("crate", W - 2, D - 3.2, 0.9, 0.9);
    solid("barrel", W - 3.1, D - 3, 0.8, 0.8);
    if (rng() < 0.6) solid("crate", 1.9, D - 3, 0.9, 0.9);
    lights.push({ x: 2, z: 2, color: 0xffcf70 }, { x: W - 2, z: D - 2.5, color: 0xffcf70 });
    soft("lantern", cx, 3, 0.4, 0.4);
    npcs.push({ role: "keeper", x: cx, z: 2.9 });
  } else if (type === "home") {
    solid("hearth", 2.2, 1.6, 1.8, 1.1);
    solid("bed", W - 2.4, 2.4, 1.6, 2.6, { color: rng() < 0.5 ? 0x4a6fb5 : 0xa8453c });
    solid("table", cx + jitter(1.5), D / 2 + 0.4, 2.2, 1.3);
    soft("chair", cx - 1.7, D / 2 + 0.4, 0.6, 0.6);
    soft("chair", cx + 1.7, D / 2 + 0.4, 0.6, 0.6);
    solid("chest", 1.8, D - 3, 1.1, 0.7);
    soft("rug", cx, D / 2 + 0.4, 3.6, 2.6, { color: rng() < 0.5 ? 0x8c3b3b : 0x3b6a8c });
    if (rng() < 0.6) soft("plant", W - 1.8, D - 2.4, 0.6, 0.6);
    lights.push({ x: 2.2, z: 2.2, color: 0xffa64d }, { x: cx, z: D / 2, color: 0xffd890 });
    npcs.push({ role: "keeper", x: cx + 2.4, z: D / 2 + 1.8 });
  } else if (type === "temple") {
    for (let z = 3.5; z < D - 2.5; z += 2.6) { pillar(3, z); pillar(W - 3, z); }
    solid("altar", cx, 2.2, 2.6, 1.1);
    soft("flame", cx, 1.9, 0.6, 0.6);
    solid("bookstand", cx + 2.4, 2.6, 0.7, 0.7);
    soft("carpet", cx, D / 2 + 0.5, 2.2, D - 4, { color: 0xb8902e });
    for (let z = 5; z < D - 2; z += 1.8) { soft("pew", cx - 2.4, z, 1.6, 0.6); soft("pew", cx + 2.4, z, 1.6, 0.6); }
    lights.push({ x: cx, z: 2, color: 0xffe08a }, { x: 3, z: D - 3, color: 0xfff0c0 }, { x: W - 3, z: D - 3, color: 0xfff0c0 });
    npcs.push({ role: "keeper", x: cx - 1.8, z: 3.6 });
  } else if (type === "tavern") {
    solid("bar", cx - 1 + jitter(1), 3.2, 4.6, 0.9);
    solid("hearth", W - 2.2, 1.7, 1.8, 1.1);
    shelf(2.2, 1.4, 2.4, "bottles");
    const tables = 2 + Math.floor(rng() * 2);
    for (let i = 0; i < tables; i++) {
      const tx = 2.6 + i * ((W - 5) / Math.max(1, tables - 1));
      const tz = D / 2 + 1.6 + jitter(0.6);
      solid("table", tx, tz, 1.5, 1.5);
      soft("chair", tx, tz - 1.2, 0.6, 0.6);
      soft("chair", tx, tz + 1.2, 0.6, 0.6);
    }
    solid("barrel", 1.7, D - 2.6, 0.8, 0.8);
    lights.push({ x: W - 2.2, z: 2.2, color: 0xffa64d }, { x: cx, z: D / 2, color: 0xffc870 });
    npcs.push({ role: "keeper", x: cx - 1, z: 2 });
    npcs.push({ role: "bard", x: W - 2.4, z: D - 3, trade: "Bard", name: FIRST[Math.floor(rng() * FIRST.length)] + " " + LAST[Math.floor(rng() * LAST.length)] });
  } else if (type === "rcc") {
    solid("desk", 3, 2.6, 2.2, 1.1, { style: "ledger" });
    solid("desk", W - 3, 2.6, 2.2, 1.1, { style: "ledger" });
    solid("maptable", cx, D / 2 + 0.2, 3, 1.8);
    solid("board", cx, 1.4, 3, 0.4, { style: "rcc" });
    solid("crate", 1.8, D - 3, 0.9, 0.9);
    solid("crate", 2.8, D - 3, 0.9, 0.9);
    solid("barrel", W - 1.9, D - 3, 0.8, 0.8);
    decor.push({ kind: "banner", x: 3, z: 1.05, color: 0x1f3f7a }, { kind: "banner", x: W - 3, z: 1.05, color: 0xd8b24a });
    lights.push({ x: cx, z: D / 2, color: 0xffd890 }, { x: 2, z: D - 2, color: 0xffcf70 });
    npcs.push({ role: "keeper", x: 3, z: 3.9 });
    npcs.push({ role: "soldier", x: W - 2.2, z: D / 2 + 0.5, trade: "RCC Soldier", name: FIRST[Math.floor(rng() * FIRST.length)] + " " + LAST[Math.floor(rng() * LAST.length)] });
    npcs.push({ role: "sailor", x: 2.2, z: D / 2 + 1.2, trade: "RCC Navy Sailor", name: FIRST[Math.floor(rng() * FIRST.length)] + " " + LAST[Math.floor(rng() * LAST.length)] });
  } else if (type === "university") {
    const elems = [["Fire", 0xff5a2a], ["Lightning", 0xfff06a], ["Ice", 0x8ad8ff], ["Poison", 0x8ee05a]];
    elems.forEach(([el, color], i) => {
      const x = 2 + i * ((W - 4) / 3);
      solid("crystal", x, 2, 0.8, 0.8, { element: el, color });
      lights.push({ x, z: 2.4, color });
    });
    shelf(1.4, 5, 0.7, "books");
    shelf(1.4, 7.4, 0.7, "books");
    shelf(W - 1.4, 5, 0.7, "books");
    shelf(W - 1.4, 7.4, 0.7, "books");
    solid("studytable", cx - 2.2, D / 2 + 1.4, 2.2, 1.2);
    solid("studytable", cx + 2.2, D / 2 + 1.4, 2.2, 1.2);
    lights.push({ x: cx, z: D - 3, color: 0xd8c8ff });
    npcs.push({ role: "keeper", x: cx, z: 3.6 });
    npcs.push({ role: "archmage", x: cx + 3, z: D / 2 + 3, trade: "Archmage", name: "Archmage " + FIRST[Math.floor(rng() * FIRST.length)] });
  } else if (type === "shadow") {
    solid("board", cx, 1.4, 3, 0.4, { style: "shadow" });
    solid("desk", cx, 3, 2.2, 1.1, { style: "dark" });
    pillar(2.2, D / 2);
    pillar(W - 2.2, D / 2);
    solid("chest", 1.8, D - 2.8, 1.1, 0.7);
    solid("shelf", W - 1.5, D - 4, 0.7, 2, { style: "weapons" });
    decor.push({ kind: "banner", x: 3.2, z: 1.05, color: 0x8e1b2c }, { kind: "banner", x: W - 3.2, z: 1.05, color: 0x6a3aa0 });
    soft("carpet", cx, D / 2 + 1, 2.4, D - 5, { color: 0x4a1830 });
    lights.push({ x: cx, z: 2.4, color: 0xc070ff }, { x: cx, z: D - 3, color: 0xff6080 });
    npcs.push({ role: "keeper", x: cx, z: 4.2 });
  } else if (type === "barracks") {
    solid("rack", 2.6, 1.5, 2.4, 0.6);
    solid("rack", W - 2.6, 1.5, 2.4, 0.6);
    solid("desk", cx, 3, 2.2, 1.1, { style: "ledger" });
    solid("bed", 2.2, D / 2 + 1, 1.5, 2.4, { color: 0x3d5a8a });
    solid("bed", W - 2.2, D / 2 + 1, 1.5, 2.4, { color: 0x3d5a8a });
    decor.push({ kind: "banner", x: cx - 2.6, z: 1.05, color: 0xb3262e }, { kind: "banner", x: cx + 2.6, z: 1.05, color: 0xe0c060 });
    lights.push({ x: cx, z: D / 2, color: 0xffd890 });
    npcs.push({ role: "keeper", x: cx, z: 4.2 });
    npcs.push({ role: "soldier", x: cx - 2.5, z: D / 2 + 2.4, trade: "Legion Soldier", name: FIRST[Math.floor(rng() * FIRST.length)] + " " + LAST[Math.floor(rng() * LAST.length)] });
    npcs.push({ role: "soldier", x: cx + 2.5, z: D / 2 + 2.4, trade: "Legion Soldier", name: FIRST[Math.floor(rng() * FIRST.length)] + " " + LAST[Math.floor(rng() * LAST.length)] });
  }

  const isWall = (x, z) => {
    if (x < 0 || z < 0 || x >= W || z >= D) return true;
    return walls[z][x];
  };
  const blocked = (x, z, r = 0.34) => {
    for (let tz = Math.floor(z - r); tz <= Math.floor(z + r); tz++) for (let tx = Math.floor(x - r); tx <= Math.floor(x + r); tx++) {
      if (!isWall(tx, tz)) continue;
      const px = Math.max(tx, Math.min(x, tx + 1)), pz = Math.max(tz, Math.min(z, tz + 1));
      if ((x - px) ** 2 + (z - pz) ** 2 < r * r) return true;
    }
    return boxes.some((b) => {
      const px = Math.max(b.x0, Math.min(x, b.x1)), pz = Math.max(b.z0, Math.min(z, b.z1));
      return (x - px) ** 2 + (z - pz) ** 2 < r * r;
    });
  };
  const freeSpot = (x, z) => {
    if (!blocked(x, z)) return { x, z };
    for (let ring = 1; ring < 10; ring++) for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const px = x + Math.cos(a) * ring * 0.4, pz = z + Math.sin(a) * ring * 0.4;
      if (!blocked(px, pz)) return { x: px, z: pz };
    }
    return { x, z };
  };
  npcs.forEach((n, i) => {
    const s = freeSpot(n.x, n.z);
    n.x = s.x; n.z = s.z;
    n.id = "int_" + b.id + "_" + n.role + "_" + i;
    n.seed = cleanSeedNumber(seed + i * 7919 + 17);
    if (n.role === "keeper") { n.name = keeperName; n.trade = keeper.trade; }
  });

  const spawn = freeSpot(door.x + 0.5, D - 2.3);
  return {
    seed, type, name: b.name, buildingId: b.id, W, D, floor, wall, tint, walls, door, furniture, boxes, lights, decor, npcs,
    spawn, exitSpot: { x: door.x + 0.5, z: D - 1.55 },
    isWall,
    blocked,
    freeSpot,
    signature: [type, W, D, floor, wall, furniture.map((f) => f.kind).join(","), npcs.map((n) => n.trade).join(",")].join("|"),
  };
}
