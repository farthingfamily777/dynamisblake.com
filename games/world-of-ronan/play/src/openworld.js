// A World of Ronan — Deterministic seeded open world and chunk streaming
import * as THREE from "../vendor/three.module.min.js";
import { mulberry32, safeInt } from "./utils.js";
import { BLOCK_CATALOG, FOE_CATALOG, PROP_CATALOG } from "./worldData.js";
import { getNpcMood, rollNpcProfile } from "./backstories.js";
import { citizenLook, moodToIndex } from "./faces.js";
import { renderCharacter, dressNpc } from "./hero.js";
import { placeHubBuildings, placeTownBuildings, loreTopics } from "./ronan.js";
import { caveForChunk, carveCave } from "./realm.js";

export const CHUNK = 32;
export const DEFAULT_SEED = 12345;
const PROPS = Object.fromEntries(PROP_CATALOG.map(p => [p.id, p]));
const FOES = Object.fromEntries(FOE_CATALOG.map(f => [f.id, f]));
const BLOCKS = Object.fromEntries(BLOCK_CATALOG.map(b => [b.id, b]));

export function cleanSeed(value, fallback = DEFAULT_SEED) {
  let s = String(value ?? "").replace(/[^0-9]/g, "").slice(0, 9);
  while (s.includes("666")) s = s.replace(/666/g, "667");
  if (!s) return fallback;
  return safeInt(Number(s));
}
export function randomSeed() {
  return cleanSeed(String(10000 + Math.floor(Math.random() * 989000)));
}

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

const NAMES = ["Willow", "Amber", "Cedar", "Lark", "Moss", "Sunny", "Fern", "Copper",
  "Bluebell", "Maple", "Clover", "Hazel", "Juniper", "Meadow", "Pebble", "Thistle"];

export function prepareVillage(level, seed) {
  level.openWorld = true;
  level.seed = cleanSeed(seed);
  for (let i = 0; i < 32; i++) {
    for (const [x, z] of [[i, 0], [i, 31], [0, i], [31, i]]) {
      const gate = i >= 14 && i <= 17;
      level.walls[z][x] = gate ? null : "timber";
      if (i === 14 || i === 17) level.walls[z][x] = null;
    }
  }
  for (let i = 0; i < 32; i++) {
    for (const r of [15, 16]) {
      level.ground[i][r] = "cobble";
      level.ground[r][i] = "cobble";
    }
  }
  level.gates = [];
  for (const side of ["north", "south", "west", "east"]) {
    for (const p of [13, 18]) {
      const x = side === "west" ? 0 : side === "east" ? 31 : p;
      const z = side === "north" ? 0 : side === "south" ? 31 : p;
      level.walls[z][x] = "stone";
    }
    level.gates.push(side);
  }
  // Keep the paths through all four gates clear.
  level.props = level.props.filter(p => {
    const nearEdge = p.x < 3 || p.z < 3 || p.x > 29 || p.z > 29;
    const onRoad = (p.x >= 14 && p.x <= 18) || (p.z >= 14 && p.z <= 18);
    return !(nearEdge && onRoad);
  });
  placeHubBuildings(level);
  const lore = loreTopics(level.seed);
  for (const n of level.npcs) {
    n.customTopics = [...(n.customTopics || []), ...lore];
  }
  return level;
}

export function generateChunk(seed, cx, cz) {
  const rng = mulberry32((hash(seed, cx, cz, 7) % 999983) + 1);
  const key = cx + "," + cz;
  const ox = cx * CHUNK, oz = cz * CHUNK;
  const ground = Array.from({ length: CHUNK }, () => Array(CHUNK).fill("grass"));
  const walls = Array.from({ length: CHUNK }, () => Array(CHUNK).fill(null));
  const props = [], npcs = [], foes = [], landmarks = [];
  const occupied = new Set();

  // Guarantee variety just outside the four village gates.
  let kind;
  if (cx === 0 && cz === -1) kind = "shrine";
  else if (cx === 1 && cz === 0) kind = "hamlet";
  else if (cx === 0 && cz === 1) kind = "ruins";
  else if (cx === -1 && cz === 0) kind = "monsters";
  else {
    const r = rng();
    kind = r < 0.17 ? "shrine" : r < 0.34 ? "hamlet" : r < 0.49 ? "ruins" :
      r < 0.66 ? "monsters" : r < 0.75 ? "camp" : "wild";
  }

  const riverPhase = unit(seed, 1, 2, 11) * Math.PI * 2;
  const riverOffset = 48 + Math.floor(unit(seed, 3, 4, 12) * 12);
  const pond = rng() < 0.55 || kind === "wild" && rng() < 0.7;
  const pondX = rng() < 0.5 ? 6 : 25;
  const pondZ = rng() < 0.5 ? 6 : 25;
  const pondR = 3 + rng() * 2.5;

  for (let z = 0; z < CHUNK; z++) {
    for (let x = 0; x < CHUNK; x++) {
      const wx = ox + x, wz = oz + z;
      // Winding rivers run across the world and repeat at seeded intervals.
      const riverCenter = riverOffset + Math.sin(wz * 0.045 + riverPhase) * 9 +
        Math.sin(wz * 0.11 + riverPhase * 0.5) * 2;
      const period = 112;
      let distRiver = (((wx - riverCenter) % period) + period) % period;
      distRiver = Math.min(distRiver, period - distRiver);
      let g = "grass";
      if (distRiver < 1.8) g = "water";
      else if (distRiver < 2.8) g = "sand";
      if (pond) {
        const d = Math.hypot((x - pondX) / 1.15, z - pondZ);
        if (d < pondR) g = "water";
        else if (d < pondR + 1 && g === "grass") g = "sand";
      }
      if (g === "grass" && noise(seed, (ox+x)/18, (oz+z)/18, 9) > 0.57) g = "meadow";
      ground[z][x] = g;
    }
  }

  const setRoad = (x, z) => {
    if (x < 0 || z < 0 || x >= CHUNK || z >= CHUNK) return;
    ground[z][x] = ground[z][x] === "water" || ground[z][x] === "sand" ? "timber" : "cobble";
  };

  // Four main roads leave the village gates and continue outward.
  for (let i = 0; i < CHUNK; i++) {
    if (cx === 0) { setRoad(15, i); setRoad(16, i); }
    if (cz === 0) { setRoad(i, 15); setRoad(i, 16); }
  }

  // Side trails connect every chunk to its neighbors.
  for (let i = 0; i < CHUNK; i++) {
    if (cx !== 0) {
      setRoad(i, 15);
      if (ground[15][i] === "cobble") ground[15][i] = "dirt";
    }
    if (cz !== 0) {
      setRoad(15, i);
      if (cx !== 0 && ground[i][15] === "cobble") ground[i][15] = "dirt";
    }
  }

  const name = NAMES[Math.floor(rng() * NAMES.length)];
  // Landmark sites sit beside the central trail crossing.
  const siteLeft = rng() < 0.5;
  const sx = siteLeft ? 4 : 19;
  const sz = rng() < 0.5 ? 4 : 19;

  const clearSite = (x0, z0, w, h, fill = "grass") => {
    for (let z = z0; z < z0 + h; z++) for (let x = x0; x < x0 + w; x++) {
      if (x < 0 || z < 0 || x >= CHUNK || z >= CHUNK) continue;
      if (x === 15 || x === 16 && cx === 0 || z === 15 || z === 16 && cz === 0) continue;
      ground[z][x] = fill;
      occupied.add(x + "," + z);
    }
  };
  let serial = 0;
  const id = prefix => prefix + "_" + cx + "_" + cz + "_" + (serial++);
  const prop = (type, x, z) => {
    if (x < 1 || z < 1 || x >= 31 || z >= 31) return;
    props.push({ id: id("p"), type, x: ox + x + 0.5, z: oz + z + 0.5 });
    occupied.add(Math.floor(x) + "," + Math.floor(z));
  };
  const npc = (x, z) => {
    const nseed = safeInt(1000 + Math.floor(rng() * 900000));
    npcs.push({ id: id("npc"), seed: nseed, x: ox + x + 0.5, z: oz + z + 0.5, customTopics: [] });
  };
  const foe = (type, x, z) => {
    foes.push({ id: id("foe"), type, x: ox + x + 0.5, z: oz + z + 0.5 });
  };
  const landmark = (type, label, x, z, coins, xp) => {
    landmarks.push({ id: "land_" + key + "_" + type, type, name: label, x: ox + x + 0.5, z: oz + z + 0.5, coins, xp });
  };
  const house = (x0, z0, w, h, wall) => {
    for (let z = z0; z < z0 + h; z++) for (let x = x0; x < x0 + w; x++) {
      const edge = x === x0 || z === z0 || x === x0 + w - 1 || z === z0 + h - 1;
      walls[z][x] = edge ? wall : "roof";
      ground[z][x] = "cobble";
      occupied.add(x + "," + z);
    }
    walls[z0 + h - 1][x0 + Math.floor(w / 2)] = "door";
  };
  const pathToCenter = (x, z) => {
    let px = x, pz = z;
    while (px !== 15) { setRoad(px, pz); px += px < 15 ? 1 : -1; }
    while (pz !== 15) { setRoad(px, pz); pz += pz < 15 ? 1 : -1; }
  };

  if (kind !== "wild") {
    clearSite(sx, sz, 10, 10, kind === "ruins" ? "sand" : "grass");
    const mx = sx + 5, mz = sz + 5;
    pathToCenter(mx, sz + 9);
    if (kind === "shrine") {
      clearSite(sx + 2, sz + 2, 6, 6, "cobble");
      prop("shrine", mx, mz - 1);
      for (const [x, z] of [[sx + 1, sz + 1], [sx + 8, sz + 1], [sx + 1, sz + 8], [sx + 8, sz + 8]]) {
        walls[z][x] = "stone";
      }
      prop("flower", sx + 2, sz + 7);
      prop("flower", sx + 7, sz + 7);
      prop("bench", sx + 2, sz + 4);
      landmark("shrine", name + " Pilgrim Shrine", mx, mz + 1, 15, 20);
    } else if (kind === "ruins") {
      for (let z = sz; z < sz + 10; z++) for (let x = sx; x < sx + 10; x++) {
        const edge = x === sx || x === sx + 9 || z === sz || z === sz + 9;
        if (edge && rng() < 0.48 && !(z === sz + 9 && Math.abs(x - mx) <= 1)) {
          walls[z][x] = rng() < 0.8 ? "stone" : "brick";
        }
        if (!edge && rng() < 0.35) ground[z][x] = "cobble";
      }
      walls[sz + 2][sx + 2] = "stone";
      walls[sz + 2][sx + 7] = "stone";
      prop("shrine", mx, mz);
      landmark("ruins", name + " Ancient Ruins", mx, mz + 2, 20, 25);
    } else if (kind === "hamlet") {
      house(sx, sz, 4, 4, rng() < 0.5 ? "plaster" : "brick");
      house(sx + 6, sz, 4, 4, "plaster");
      prop("well", mx, sz + 6);
      prop("lamp", sx + 1, sz + 7);
      prop("barrel", sx + 8, sz + 6);
      prop("crate", sx + 8, sz + 7);
      npc(sx + 2, sz + 6);
      npc(sx + 6, sz + 8);
      landmark("hamlet", name + " Hamlet", mx, sz + 8, 10, 15);
    } else if (kind === "camp") {
      prop("lamp", mx, mz);
      prop("bench", mx - 2, mz);
      prop("crate", mx + 2, mz - 1);
      prop("barrel", mx + 2, mz + 1);
      prop("stall", mx, mz - 3);
      npc(mx - 1, mz + 2);
      landmark("camp", name + " Travelers' Camp", mx, mz + 2, 10, 15);
    } else if (kind === "monsters") {
      for (const [x, z] of [[sx + 1, sz + 1], [sx + 8, sz + 1], [sx + 1, sz + 8]]) {
        walls[z][x] = "timber";
      }
      prop("crate", sx + 8, sz + 3);
      prop("barrel", sx + 2, sz + 2);
      const types = ["slime", "goblin", "beetle", "skeleton"];
      const distance = Math.abs(cx) + Math.abs(cz);
      const count = distance <= 1 ? 2 : 3;
      for (let i = 0; i < count; i++) {
        const t = distance <= 1 ? types[i % 2] : types[Math.floor(rng() * types.length)];
        foe(t, sx + 3 + i * 2, sz + 4 + (i % 2) * 2);
      }
      landmark("monsters", name + " Monster Camp", mx, sz + 8, 10, 15);
    }
  }

  // Natural vegetation and occasional wandering creatures.
  for (let z = 1; z < 31; z++) {
    for (let x = 1; x < 31; x++) {
      if (occupied.has(x + "," + z)) continue;
      const g = ground[z][x];
      if (g !== "grass" && g !== "meadow") continue;
      // Leave a margin beside trails.
      if (Math.abs(x - 15) <= 1 || (cx === 0 && x === 17) || Math.abs(z - 15) <= 1 || (cz === 0 && z === 17)) continue;
      const forest = noise(seed, (ox + x) / 22, (oz + z) / 22, 3);
      const r = rng();
      if (forest > 0.52) {
        if (r < 0.075) prop("pine", x, z);
        else if (r < 0.09) prop("tree", x, z);
        else if (r < 0.11) prop("bush", x, z);
      } else {
        if (r < 0.012) prop("tree", x, z);
        else if (r < 0.022) prop("pine", x, z);
        else if (r < 0.075) prop("flower", x, z);
        else if (r < 0.09) prop("bush", x, z);
      }
    }
  }
  if (kind === "wild" && rng() < 0.55) {
    for (let tries = 0; tries < 12; tries++) {
      const x = 3 + Math.floor(rng() * 26), z = 3 + Math.floor(rng() * 26);
      if ((ground[z][x] === "grass" || ground[z][x] === "meadow") && !occupied.has(x + "," + z) && x !== 15 && z !== 15) {
        const types = ["slime", "goblin", "beetle", "skeleton"];
        foe(types[Math.floor(rng() * types.length)], x, z);
        break;
      }
    }
  }
  const chunk = { key, cx, cz, kind, ground, walls, props, npcs, foes, landmarks };
  placeTownBuildings(seed, chunk);
  if (chunk.npcs) {
    const lore = loreTopics(hash(seed, cx, cz, 21));
    for (const n of chunk.npcs) n.customTopics = [...(n.customTopics || []), ...lore];
  }
  return chunk;
}

class MeshBuilder {
  constructor() { this.pos = []; this.norm = []; this.uv = []; }
  quad(a, b, c, d, n) {
    // a, b, c, d counterclockwise when viewed from the front.
    this.pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < 6; i++) this.norm.push(...n);
    this.uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
  }
  top(x, y, z) {
    this.quad([x, y, z + 1], [x + 1, y, z + 1], [x + 1, y, z], [x, y, z], [0, 1, 0]);
  }
  cube(x, y, z, faces = 63) {
    const X = x + 1, Y = y + 1, Z = z + 1;
    if (faces & 1) this.top(x, Y, z);
    if (faces & 2) this.quad([x, y, z], [X, y, z], [X, y, Z], [x, y, Z], [0, -1, 0]);
    if (faces & 4) this.quad([x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z], [0, 0, 1]);
    if (faces & 8) this.quad([X, y, z], [x, y, z], [x, Y, z], [X, Y, z], [0, 0, -1]);
    if (faces & 16) this.quad([X, y, Z], [X, y, z], [X, Y, z], [X, Y, Z], [1, 0, 0]);
    if (faces & 32) this.quad([x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z], [-1, 0, 0]);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.norm, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeBoundingSphere();
    return g;
  }
}

export class OpenWorld {
  constructor(engine, village) {
    this.e = engine;
    this.seed = village.seed;
    this.village = village;
    this.chunks = new Map();
    this.dataCache = new Map();
    this.materials = {};
    this.spriteMaterials = {};
    this.defeated = new Set();
    this.damaged = {};
    this.lastCenter = null;

    // Gate lintels are overhead and do not block walking.
    this.gateGroup = new THREE.Group();
    engine.worldGroup.add(this.gateGroup);
    const gates = [
      ["north", i => [i, 2, 0]],
      ["south", i => [i, 2, 31]],
      ["west", i => [0, 2, i]],
      ["east", i => [31, 2, i]],
    ];
    for (const [side, pos] of gates) {
      const b = new MeshBuilder();
      for (let i = 13; i <= 18; i++) b.cube(...pos(i));
      const gate = new THREE.Mesh(b.geometry(), this.material("timber"));
      gate.name = "Town gate lintel: " + side;
      gate.userData.cameraGate = true;
      this.gateGroup.add(gate);
    }
  }

  material(type) {
    if (!this.materials[type]) {
      this.materials[type] = new THREE.MeshLambertMaterial({
        map: this.e.textures[type] || this.e.textures.grass,
        transparent: false,
        opacity: 1,
      });
    }
    return this.materials[type];
  }

  spriteMaterial(key) {
    if (!this.spriteMaterials[key]) {
      this.spriteMaterials[key] = new THREE.SpriteMaterial({
        map: this.e.spriteTextures[key], transparent: true, alphaTest: 0.1,
      });
    }
    return this.spriteMaterials[key];
  }

  data(cx, cz) {
    if (cx === 0 && cz === 0) return this.village;
    const key = cx + "," + cz;
    if (!this.dataCache.has(key)) {
      if (this.dataCache.size > 100) {
        for (const k of this.dataCache.keys()) {
          if (!this.chunks.has(k)) { this.dataCache.delete(k); break; }
        }
      }
      const d = generateChunk(this.seed, cx, cz);
      const cave = caveForChunk(this.seed, d);
      if (cave) carveCave(d, cave);
      this.dataCache.set(key, d);
    }
    return this.dataCache.get(key);
  }

  tile(x, z) {
    const gx = Math.floor(x), gz = Math.floor(z);
    const cx = Math.floor(gx / CHUNK), cz = Math.floor(gz / CHUNK);
    const d = this.data(cx, cz);
    const lx = gx - cx * CHUNK, lz = gz - cz * CHUNK;
    return { ground: d.ground[lz]?.[lx] || "grass", wall: d.walls[lz]?.[lx] || null };
  }

  update(force = false) {
    const p = this.e.player;
    const cx = Math.floor(p.x / CHUNK), cz = Math.floor(p.z / CHUNK);
    const center = cx + "," + cz;
    // Check movement in smaller steps so chunks load before the player sees their edge.
    const sub = Math.floor(p.x / 8) + "," + Math.floor(p.z / 8);
    if (!force && sub === this.lastCenter) return;
    this.lastCenter = sub;

    const wanted = [];
    for (let z = cz - 2; z <= cz + 2; z++) {
      for (let x = cx - 2; x <= cx + 2; x++) {
        if (x === 0 && z === 0) continue;
        const dx = Math.max(x * CHUNK - p.x, 0, p.x - (x + 1) * CHUNK);
        const dz = Math.max(z * CHUNK - p.z, 0, p.z - (z + 1) * CHUNK);
        const dist = Math.hypot(dx, dz);
        const key = x + "," + z;
        if (dist < 34) wanted.push({ x, z, dist, key });
        else if (dist > 42 && this.chunks.has(key)) this.unload(key);
      }
    }
    for (const [key, c] of this.chunks) {
      if (Math.abs(c.cx - cx) > 2 || Math.abs(c.cz - cz) > 2) this.unload(key);
    }
    wanted.sort((a, b) => a.dist - b.dist);
    const missing = wanted.filter(w => !this.chunks.has(w.key));
    if (force) {
      for (const w of missing) this.load(w.x, w.z);
      this.pending = [];
    } else {
      this.pending = missing;
      // The chunk under the player must exist immediately.
      for (const w of missing) if (w.dist === 0) this.load(w.x, w.z);
      this.pending = this.pending.filter(w => !this.chunks.has(w.key));
    }
    void center;
  }

  pump() {
    if (this.pending && this.pending.length) {
      const w = this.pending.shift();
      if (!this.chunks.has(w.key)) this.load(w.x, w.z);
    }
  }

  load(cx, cz) {
    const e = this.e;
    const d = this.data(cx, cz);
    const key = cx + "," + cz;
    const group = new THREE.Group();
    const builders = {};
    const build = t => builders[t] || (builders[t] = new MeshBuilder());
    const ox = cx * CHUNK, oz = cz * CHUNK;

    for (let z = 0; z < CHUNK; z++) for (let x = 0; x < CHUNK; x++) {
      const g = d.ground[z][x];
      // All terrain, including shallow water and bridges, lies on one flat plane.
      build(g).top(ox + x, 0, oz + z);
      const w = d.walls[z][x];
      if (!w) continue;
      if (w === "roof") build("roof").cube(ox + x, 2, oz + z);
      else if (w === "door") {
        build("door").cube(ox + x, 0, oz + z);
        build("plaster").cube(ox + x, 1, oz + z);
      } else {
        const h = Math.max(1, (BLOCKS[w] || BLOCKS.stone).height || 2);
        for (let y = 0; y < h; y++) build(w).cube(ox + x, y, oz + z);
      }
    }
    for (const [type, b] of Object.entries(builders)) {
      const chunkMesh = new THREE.Mesh(b.geometry(), this.material(type));
      chunkMesh.userData.cameraLow = type === "timber";
      group.add(chunkMesh);
    }

    const chunk = { key, cx, cz, data: d, group, props: [], npcs: [], foes: [], solids: [] };
    for (const p of d.props) {
      const def = PROPS[p.type] || PROPS.crate;
      const sprite = new THREE.Sprite(this.spriteMaterial("prop_" + def.id));
      sprite.scale.set(def.w, def.h, 1);
      sprite.position.set(p.x, def.h * 0.5, p.z);
      group.add(sprite);
      const obj = { ...p, def, sprite, chunk: key };
      chunk.props.push(obj);
      e.props.push(obj);
      if (def.solid) {
        const c = { x: p.x, z: p.z, r: 0.42, chunk: key, h: (def.id === "crate" || def.id === "barrel") ? 0.95 : Infinity };
        chunk.solids.push(c);
        e.solidCircles.push(c);
      }
    }
    for (const raw of d.npcs) {
      if (e.npcs.some(n => n.profile.id === raw.id)) continue;
      const profile = rollNpcProfile(raw);
      const mood = getNpcMood(profile.id, profile.baseMood, false);
      const look = citizenLook(profile.seed, { trade: profile.trade, house: d.settlement?.alignment?.house });
      const tex = new THREE.CanvasTexture(renderCharacter(look, { view: "front", mood: moodToIndex(mood) }));
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearFilter;
      tex.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.1 }));
      sprite.position.set(raw.x, 0.86, raw.z);
      group.add(sprite);
      const tagSprite = e._makeNameTag(profile.name, mood);
      tagSprite.position.set(raw.x, 1.98, raw.z);
      group.add(tagSprite);
      const obj = { profile, x: raw.x, z: raw.z, baseY: 0.86, phase: (raw.x % 6), sprite, tex, tagSprite, chunk: key };
      dressNpc(obj, look);
      chunk.npcs.push(obj);
      e.npcs.push(obj);
    }
    for (const raw of d.foes) {
      if (this.defeated.has(raw.id)) continue;
      const def = FOES[raw.type] || FOES.slime;
      const mat = new THREE.SpriteMaterial({ map: e.spriteTextures["foe_" + def.id], transparent: true, alphaTest: 0.1 });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.set(def.w, def.h, 1);
      const baseY = Math.max(0.75, def.h * 0.52);
      sprite.position.set(raw.x, baseY, raw.z);
      group.add(sprite);
      const obj = {
        id: raw.id, def, x: raw.x, z: raw.z, homeX: raw.x, homeZ: raw.z, baseY,
        hp: this.damaged[raw.id] || def.hp, maxHp: def.hp, alive: true,
        hitFlash: 0, attackTimer: 0, phase: raw.z % 6, sprite, chunk: key,
      };
      chunk.foes.push(obj);
      e.foes.push(obj);
      e.scaleFoe?.(obj);
    }
    e.worldGroup.add(group);
    this.chunks.set(key, chunk);
  }

  unload(key) {
    const c = this.chunks.get(key);
    if (!c) return;
    const e = this.e;
    for (const f of c.foes) {
      if (!f.alive) this.defeated.add(f.id);
      else if (f.hp < f.maxHp) this.damaged[f.id] = f.hp;
      f.sprite.material.dispose();
    }
    for (const n of c.npcs) {
      n.sprite.material.map?.dispose();
      n.sprite.material.dispose();
      n.tagSprite.material.map?.dispose();
      n.tagSprite.material.dispose();
      if (e.nearestNpc === n) {
        e.nearestNpc = null;
        e.cb.onNearestNpc?.(null);
      }
    }
    c.group.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
    e.worldGroup.remove(c.group);
    e.props = e.props.filter(o => o.chunk !== key);
    e.npcs = e.npcs.filter(o => o.chunk !== key || o.follow);
    e.foes = e.foes.filter(o => o.chunk !== key);
    e.solidCircles = e.solidCircles.filter(o => o.chunk !== key);
    this.chunks.delete(key);
  }

  dispose() {
    for (const key of [...this.chunks.keys()]) this.unload(key);
    this.gateGroup.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
    this.e.worldGroup.remove(this.gateGroup);
    for (const m of Object.values(this.materials)) m.dispose();
    for (const m of Object.values(this.spriteMaterials)) m.dispose();
  }
}
