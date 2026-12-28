// A World of Ronan (Later Earth) — Catalogs, Default Pilgrim World, and Kit Sample Level

export const GRID_SIZE = 32;

export const BLOCK_CATALOG = [
  { id: "grass", label: "Grass", solid: false, height: 0, color: "#4e9e40" },
  { id: "meadow", label: "Meadow", solid: false, height: 0, color: "#83b94b" },
  { id: "dirt", label: "Dirt", solid: false, height: 0, color: "#7e5636" },
  { id: "cobble", label: "Cobble", solid: false, height: 0, color: "#888682" },
  { id: "sand", label: "Sand", solid: false, height: 0, color: "#e2cc92" },
  { id: "water", label: "Water", solid: false, height: 0, color: "#3080cc", isWater: true },
  { id: "stone", label: "Stone Wall", solid: true, height: 2, color: "#80848c" },
  { id: "brick", label: "Brick Wall", solid: true, height: 2, color: "#a84836" },
  { id: "timber", label: "Wood", solid: true, height: 1, color: "#92663a" },
  { id: "plaster", label: "House Wall", solid: true, height: 2, color: "#e6d8bc" },
  { id: "roof", label: "Roof", solid: true, height: 3, color: "#a43e30" },
  { id: "door", label: "Door", solid: false, height: 2, color: "#784a26", isDoor: true },
];

export const PROP_CATALOG = [
  { id: "tree", label: "Oak Tree", sprite: "art/sprites/prop_tree.png", w: 1.9, h: 2.6, solid: true },
  { id: "pine", label: "Pine Tree", sprite: "art/sprites/prop_pine.png", w: 1.7, h: 2.6, solid: true },
  { id: "bush", label: "Berry Bush", sprite: "art/sprites/prop_bush.png", w: 1.1, h: 0.85, solid: false },
  { id: "flower", label: "Wildflowers", sprite: "art/sprites/prop_flower.png", w: 0.8, h: 0.8, solid: false },
  { id: "crate", label: "Crate", sprite: "art/sprites/prop_crate.png", w: 0.95, h: 0.95, solid: true },
  { id: "barrel", label: "Barrel", sprite: "art/sprites/prop_barrel.png", w: 0.85, h: 0.95, solid: true },
  { id: "lamp", label: "Lamp Post", sprite: "art/sprites/prop_lamp.png", w: 0.9, h: 2.1, solid: false, light: true },
  { id: "well", label: "Town Well", sprite: "art/sprites/prop_well.png", w: 1.6, h: 1.8, solid: true },
  { id: "bench", label: "Bench", sprite: "art/sprites/prop_bench.png", w: 1.3, h: 0.85, solid: false },
  { id: "shrine", label: "Pilgrim Shrine", sprite: "art/sprites/prop_shrine.png", w: 1.6, h: 2.4, solid: true, light: true, heals: true },
  { id: "stall", label: "Market Stall", sprite: "art/sprites/prop_stall.png", w: 1.9, h: 1.9, solid: true },
];

export const FOE_CATALOG = [
  { id: "slime", label: "Pixel Slime", sprite: "art/sprites/foe_slime.png", hp: 35, dmg: 6, speed: 1.7, xp: 18, coins: 8, w: 1.1, h: 1.1 },
  { id: "goblin", label: "Goblin Scout", sprite: "art/sprites/foe_goblin.png", hp: 50, dmg: 9, speed: 2.2, xp: 25, coins: 12, w: 1.2, h: 1.45 },
  { id: "beetle", label: "Giant Beetle", sprite: "art/sprites/foe_beetle.png", hp: 60, dmg: 10, speed: 1.9, xp: 28, coins: 14, w: 1.25, h: 1.15 },
  { id: "skeleton", label: "Bone Warrior", sprite: "art/sprites/foe_skeleton.png", hp: 70, dmg: 12, speed: 2.1, xp: 34, coins: 18, w: 1.2, h: 1.65 },
];

export function createEmptyLevel(name = "New Pilgrim Level") {
  const ground = [];
  const walls = [];
  for (let z = 0; z < GRID_SIZE; z++) {
    const gr = [];
    const wr = [];
    for (let x = 0; x < GRID_SIZE; x++) {
      gr.push("grass");
      wr.push(null);
    }
    ground.push(gr);
    walls.push(wr);
  }
  return {
    version: 1,
    name,
    size: GRID_SIZE,
    spawn: { x: 16, z: 18, yaw: 0 },
    ground,
    walls,
    props: [],
    npcs: [],
    foes: [],
  };
}

function paintRect(grid, x0, z0, x1, z1, val) {
  for (let z = z0; z <= z1; z++) {
    for (let x = x0; x <= x1; x++) {
      if (z >= 0 && z < GRID_SIZE && x >= 0 && x < GRID_SIZE) {
        grid[z][x] = val;
      }
    }
  }
}

function buildHouse(lvl, x0, z0, w, h, wallType = "plaster", doorSide = "south") {
  for (let z = z0; z < z0 + h; z++) {
    for (let x = x0; x < x0 + w; x++) {
      const edge = x === x0 || x === x0 + w - 1 || z === z0 || z === z0 + h - 1;
      lvl.ground[z][x] = "cobble";
      if (edge) {
        lvl.walls[z][x] = wallType;
      } else {
        lvl.walls[z][x] = "roof";
      }
    }
  }
  const mx = x0 + Math.floor(w / 2);
  const mz = z0 + Math.floor(h / 2);
  if (doorSide === "south") lvl.walls[z0 + h - 1][mx] = "door";
  if (doorSide === "north") lvl.walls[z0][mx] = "door";
  if (doorSide === "west") lvl.walls[mz][x0] = "door";
  if (doorSide === "east") lvl.walls[mz][x0 + w - 1] = "door";
}

export function buildMainLaterEarthWorld() {
  const lvl = createEmptyLevel("Later Earth — Ronan Crossing");

  // Cobblestone Town Square in center (10..21, 10..21)
  paintRect(lvl.ground, 10, 10, 21, 21, "cobble");

  // Cobble roads radiating N, S, E, W
  paintRect(lvl.ground, 15, 2, 16, 29, "cobble");
  paintRect(lvl.ground, 2, 15, 29, 16, "cobble");

  // Pond & River Crossing in South-West (2..9, 20..29)
  paintRect(lvl.ground, 2, 21, 9, 28, "sand");
  paintRect(lvl.ground, 3, 22, 8, 27, "water");
  // Wooden footbridge across the pond
  paintRect(lvl.ground, 5, 21, 6, 28, "dirt");

  // Pilgrim's Shrine Terrace in North-West (3..9, 3..9)
  paintRect(lvl.ground, 3, 3, 9, 9, "cobble");
  lvl.walls[3][3] = "stone";
  lvl.walls[3][9] = "stone";
  lvl.walls[9][3] = "stone";
  lvl.walls[9][9] = "stone";

  // Town Houses & Tavern Exterior
  buildHouse(lvl, 10, 4, 5, 4, "plaster", "south");   // North Baker's Cottage
  buildHouse(lvl, 17, 4, 5, 4, "brick", "south");     // North-East Mason Hall
  buildHouse(lvl, 23, 11, 5, 4, "plaster", "west");   // The Lantern & Loaf Tavern!
  buildHouse(lvl, 4, 11, 5, 4, "plaster", "east");    // West Weaver's Home
  buildHouse(lvl, 18, 23, 5, 4, "brick", "north");    // South-East Watchhouse

  // Low border stone markers around outer edge
  for (let i = 0; i < GRID_SIZE; i += 4) {
    lvl.walls[0][i] = "stone";
    lvl.walls[GRID_SIZE - 1][i] = "stone";
    lvl.walls[i][0] = "stone";
    lvl.walls[i][GRID_SIZE - 1] = "stone";
  }

  // Props: Town Square Well, Market Stalls, Lamps, Benches, Shrine, Trees
  lvl.props.push(
    { id: "p_well", type: "well", x: 15.5, z: 15.5 },
    { id: "p_stall1", type: "stall", x: 12.2, z: 12.2 },
    { id: "p_stall2", type: "stall", x: 19.2, z: 12.2 },
    { id: "p_lamp1", type: "lamp", x: 13.5, z: 14.0 },
    { id: "p_lamp2", type: "lamp", x: 17.8, z: 14.0 },
    { id: "p_lamp3", type: "lamp", x: 13.5, z: 17.8 },
    { id: "p_lamp4", type: "lamp", x: 17.8, z: 17.8 },
    { id: "p_lamp5", type: "lamp", x: 22.2, z: 13.5 },
    { id: "p_lamp6", type: "lamp", x: 6.2, z: 6.2 },
    { id: "p_bench1", type: "bench", x: 12.5, z: 18.5 },
    { id: "p_bench2", type: "bench", x: 19.0, z: 18.5 },
    { id: "p_crate1", type: "crate", x: 22.2, z: 11.4 },
    { id: "p_barrel1", type: "barrel", x: 22.2, z: 14.6 },
    { id: "p_barrel2", type: "barrel", x: 11.0, z: 8.6 },
    { id: "p_shrine", type: "shrine", x: 6.0, z: 5.5 },
    // Trees, Pines, Bushes, Wildflowers around the pilgrim roads & wilds
    { id: "p_t1", type: "tree", x: 2.5, z: 17.8 },
    { id: "p_t2", type: "tree", x: 10.5, z: 25.0 },
    { id: "p_t3", type: "tree", x: 13.2, z: 27.5 },
    { id: "p_t4", type: "tree", x: 25.5, z: 8.0 },
    { id: "p_t5", type: "pine", x: 27.5, z: 5.0 },
    { id: "p_t6", type: "pine", x: 28.5, z: 18.5 },
    { id: "p_t7", type: "pine", x: 26.5, z: 24.5 },
    { id: "p_t8", type: "tree", x: 2.2, z: 8.5 },
    { id: "p_b1", type: "bush", x: 8.5, z: 18.5 },
    { id: "p_b2", type: "bush", x: 24.0, z: 18.2 },
    { id: "p_b3", type: "bush", x: 25.5, z: 21.0 },
    { id: "p_f1", type: "flower", x: 4.5, z: 7.5 },
    { id: "p_f2", type: "flower", x: 7.8, z: 7.5 },
    { id: "p_f3", type: "flower", x: 11.5, z: 20.5 },
    { id: "p_f4", type: "flower", x: 19.5, z: 20.5 }
  );

  // Citizens with seeded backstories & modular pixel faces!
  lvl.npcs.push(
    {
      id: "npc_clara",
      name: "Clara Miller",
      seed: 1024,
      x: 13.2,
      z: 13.2,
      customTopics: [
        { title: "town square", text: "Welcome to Ronan Crossing! The well water is cool and sweet, and the market stalls are open all day." },
      ],
    },
    {
      id: "npc_bram",
      name: "Bram Stone",
      seed: 2048,
      x: 18.5,
      z: 13.4,
      customTopics: [
        { title: "spellsword", text: "Earn 50 XP from helping neighbors or clearing wild foes, then open your Menu to learn the Spellsword skill!" },
      ],
    },
    {
      id: "npc_tessa",
      name: "Tessa Caldwell",
      seed: 3072,
      x: 21.6,
      z: 13.0,
      customTopics: [
        { title: "lantern and loaf", text: "Step up to the Lantern & Loaf Tavern! Warm cider, fresh bread, and the liveliest fiddles in Later Earth." },
      ],
    },
    {
      id: "npc_gideon",
      name: "Gideon Shepherd",
      seed: 4096,
      x: 6.8,
      z: 7.2,
      customTopics: [
        { title: "pilgrim shrine", text: "Every pilgrim is welcome at this shrine. Pause here whenever your health or magic runs low and you'll feel renewed." },
      ],
    },
    {
      id: "npc_nora",
      name: "Nora Reed",
      seed: 5120,
      x: 10.6,
      z: 22.4,
      customTopics: [
        { title: "pond crossing", text: "I love watching the ripples from the timber bridge. Careful past the eastern trees—slimes and goblins roam out there!" },
      ],
    }
  );

  // Outlying Wilds: Eye-level foes for combat & XP!
  lvl.foes.push(
    { id: "foe_1", type: "slime", x: 25.0, z: 6.0 },
    { id: "foe_2", type: "slime", x: 27.0, z: 9.0 },
    { id: "foe_3", type: "goblin", x: 26.5, z: 19.5 },
    { id: "foe_4", type: "beetle", x: 24.5, z: 26.0 },
    { id: "foe_5", type: "skeleton", x: 14.0, z: 28.0 },
    { id: "foe_6", type: "goblin", x: 4.5, z: 2.2 }
  );

  lvl.spawn = { x: 15.5, z: 18.8, yaw: 0 };
  lvl.tavernCenter = { x: 24, z: 13 };
  lvl.townBounds = { x0: 8, z0: 8, x1: 23, z1: 23 };
  return lvl;
}

export function buildLittlePlazaSample() {
  const lvl = createEmptyLevel("Little Plaza");
  paintRect(lvl.ground, 10, 10, 21, 21, "cobble");
  paintRect(lvl.ground, 15, 6, 16, 25, "sand");
  paintRect(lvl.ground, 6, 15, 25, 16, "sand");

  // Little corner stone arches
  lvl.walls[10][10] = "stone";
  lvl.walls[10][21] = "stone";
  lvl.walls[21][10] = "stone";
  lvl.walls[21][21] = "stone";
  buildHouse(lvl, 11, 5, 5, 4, "plaster", "south");

  lvl.props.push(
    { id: "lp_well", type: "well", x: 15.5, z: 15.5 },
    { id: "lp_lamp1", type: "lamp", x: 13.5, z: 13.5 },
    { id: "lp_lamp2", type: "lamp", x: 17.5, z: 13.5 },
    { id: "lp_tree1", type: "tree", x: 8.5, z: 12.0 },
    { id: "lp_tree2", type: "pine", x: 23.0, z: 12.0 },
    { id: "lp_bench", type: "bench", x: 13.0, z: 18.0 },
    { id: "lp_flower", type: "flower", x: 18.0, z: 18.0 }
  );

  lvl.npcs.push({
    id: "npc_ariadne",
    name: "Ariadne",
    seed: 7741,
    x: 14.0,
    z: 14.5,
    customTopics: [
      {
        title: "this plaza",
        text: "Welcome to Little Plaza! Everything you place in the Construction Kit—blocks, lamps, foes, and custom topics like this one—comes alive the moment you tap Play this level.",
      },
    ],
  });

  lvl.foes.push({
    id: "lp_slime",
    type: "slime",
    x: 20.5,
    z: 15.5,
  });

  lvl.spawn = { x: 15.5, z: 19.0, yaw: 0 };
  return lvl;
}
