// A World of Ronan — Kingdom of Ronan v1 engine methods: collision hooks, interiors, doors, guilds
import * as THREE from "../vendor/three.module.min.js";
import { audio } from "./audio.js";
import { citizenLook, moodToIndex } from "./faces.js";
import { renderCharacter, dressNpc } from "./hero.js";
import { getNpcMood, getPlayerState, savePlayerState, rollNpcProfile } from "./backstories.js";
import { mulberry32, safeInt, clamp } from "./utils.js";
import { ACTOR_RADIUS } from "./collision.js";
import {
  BUILDING_TYPES, GUILDS, KINGDOM, ROYAL_HOUSES, buildingSeed, generateInterior, loreTopics, settlementAlignment,
} from "./ronan.js";

const SHOP_GOODS = [
  { name: "Honey Bread", price: 4 },
  { name: "Lantern Oil", price: 6 },
  { name: "Traveler's Cloak", price: 14 },
  { name: "Healing Tonic", price: 9 },
];

function canvasTex(c) {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function outfitForInterior(npc, type) {
  if (npc.role === "soldier") return /RCC/.test(npc.trade || "") ? "rcc" : "legion";
  if (npc.role === "sailor") return "sailor";
  if (npc.role === "shadow" || type === "shadow") return "shadow";
  if (npc.role === "archmage" || type === "university") return "scholar";
  return "adventurer";
}

function interiorLook(npc, type, profile, house) {
  const outfit = outfitForInterior(npc, type);
  const look = citizenLook(profile.seed, { trade: profile.trade, role: npc.role, buildingType: type, house, outfit });
  return { ...look, outfit };
}


// Hand-painted pitched shingle roofs (classic gables) laid over each building footprint.
function pitchedRoofGeometry(w, d, eaveY, rise, over) {
  const pos = [], uv = [];
  const x0 = -over, x1 = w + over, z0 = -over, z1 = d + over;
  const tri = (a, b, c, ua, ub, uc) => { pos.push(...a, ...b, ...c); uv.push(...ua, ...ub, ...uc); };
  const alongX = w >= d; // ridge runs along the longer side
  if (alongX) {
    const zm = d / 2, yr = eaveY + rise;
    // south slope
    tri([x0, eaveY, z1], [x1, eaveY, z1], [x1, yr, zm], [0, 0], [w / 2, 0], [w / 2, 1]);
    tri([x0, eaveY, z1], [x1, yr, zm], [x0, yr, zm], [0, 0], [w / 2, 1], [0, 1]);
    // north slope
    tri([x1, eaveY, z0], [x0, eaveY, z0], [x0, yr, zm], [0, 0], [w / 2, 0], [w / 2, 1]);
    tri([x1, eaveY, z0], [x0, yr, zm], [x1, yr, zm], [0, 0], [w / 2, 1], [0, 1]);
  } else {
    const xm = w / 2, yr = eaveY + rise;
    tri([x0, eaveY, z0], [x0, eaveY, z1], [xm, yr, z1], [0, 0], [d / 2, 0], [d / 2, 1]);
    tri([x0, eaveY, z0], [xm, yr, z1], [xm, yr, z0], [0, 0], [d / 2, 1], [0, 1]);
    tri([x1, eaveY, z1], [x1, eaveY, z0], [xm, yr, z0], [0, 0], [d / 2, 0], [d / 2, 1]);
    tri([x1, eaveY, z1], [xm, yr, z0], [xm, yr, z1], [0, 0], [d / 2, 1], [0, 1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

function gableEndGeometry(w, d, eaveY, rise) {
  const pos = [], uv = [];
  const tri = (a, b, c) => { pos.push(...a, ...b, ...c); uv.push(0, 0, 1, 0, 0.5, 1); };
  if (w >= d) {
    const zm = d / 2, yr = eaveY + rise;
    tri([0, eaveY, d], [0, eaveY, 0], [0, yr, zm]);
    tri([w, eaveY, 0], [w, eaveY, d], [w, yr, zm]);
  } else {
    const xm = w / 2, yr = eaveY + rise;
    tri([0, eaveY, 0], [w, eaveY, 0], [xm, yr, 0]);
    tri([w, eaveY, d], [0, eaveY, d], [xm, yr, d]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

export const ronanMethods = {
  // ------------------------------------------------------------ setup
  initRonan() {
    this.interior = null;
    this.interiorGroup = null;
    this.exteriorReturn = null;
    this.nearDoor = null;
    this.buildingDoorTiles = new Set();
    this.contractTargets = [];
    if (!this.openWorld || this.isKitPlay) {
      this.buildings = [];
      return;
    }
    this.buildings = (this.level.buildings || []).slice();
    for (const b of this.buildings) this.buildingDoorTiles.add(b.door.x + "," + b.door.z);
    this.openWorld.ronan = this;
    // Move anyone standing inside a solid spot out of it.
    const p = this._freeSpotNear(this.player.x, this.player.z);
    this.player.x = p.x; this.player.z = p.z;
  },

  isBuildingDoor(tx, tz) {
    if (this.buildingDoorTiles?.has(tx + "," + tz)) return true;
    if (!this.openWorld) return false;
    const cx = Math.floor(tx / 32), cz = Math.floor(tz / 32);
    if (cx === 0 && cz === 0) return false;
    const d = this.openWorld.data(cx, cz);
    return (d.buildings || []).some((b) => b.door.x === tx && b.door.z === tz);
  },

  allBuildings() {
    const list = (this.buildings || []).slice();
    if (this.openWorld) {
      for (const c of this.openWorld.chunks.values()) {
        for (const b of c.data.buildings || []) list.push(b);
      }
    }
    return list;
  },

  findBuilding(id) {
    const hub = (this.buildings || []).find((b) => b.id === id);
    if (hub) return hub;
    const m = /^town_(-?\d+)_(-?\d+)_/.exec(id || "");
    if (m && this.openWorld) {
      const d = this.openWorld.data(Number(m[1]), Number(m[2]));
      return (d.buildings || []).find((b) => b.id === id) || null;
    }
    return null;
  },

  currentSettlement() {
    if (this.interior) {
      const b = this.interior.building;
      return { name: b.town || "Ronan Crossing", alignment: b.alignment || { label: "Crown Town" }, inside: this.interior.name };
    }
    const p = this.player;
    if (p.x >= 0 && p.z >= 0 && p.x < 32 && p.z < 32) return { name: "Ronan Crossing", alignment: { label: "Crown Town" } };
    if (this.openWorld) {
      const cx = Math.floor(p.x / 32), cz = Math.floor(p.z / 32);
      const d = this.openWorld.data(cx, cz);
      if (d.settlement) return { name: d.settlement.name, alignment: d.settlement.alignment };
    }
    return { name: "Open Roads", alignment: { label: "Kingdom Roads" } };
  },

  // ------------------------------------------------------------ doors
  updateDoorPrompt() {
    const p = this.player;
    let found = null;
    if (this.interior) {
      const e = this.interior.exitSpot;
      if (Math.hypot(p.x - e.x, p.z - e.z) < 2.3) found = { exit: true, label: "Exit to " + KINGDOM };
    } else if (this.openWorld && !this.isKitPlay) {
      let best = 2.4;
      for (const b of this.allBuildings()) {
        const d = Math.hypot(p.x - b.approach.x, p.z - b.approach.z);
        const dd = Math.hypot(p.x - (b.door.x + 0.5), p.z - (b.door.z + 0.5));
        const score = Math.min(d, dd);
        if (score < best) { best = score; found = { building: b, label: "Enter " + b.name }; }
      }
    }
    const key = found ? found.label : "";
    if (key !== this._doorKey) {
      this._doorKey = key;
      this.nearDoor = found;
      this.cb.onDoor?.(found);
    } else {
      this.nearDoor = found;
    }
  },

  useDoor() {
    if (!this.nearDoor) return false;
    if (this.nearDoor.exit) this.exitInterior();
    else this.enterBuilding(this.nearDoor.building);
    return true;
  },

  // ------------------------------------------------------------ interiors
  enterBuilding(b, opts = {}) {
    if (!b || this.interior) return false;
    const data = generateInterior(this.openWorld.seed, b);
    data.building = b;
    this.exteriorReturn = {
      x: b.approach.x, z: b.approach.z,
      yaw: Math.atan2(b.door.dx, b.door.dz),
      buildingId: b.id,
    };
    // Remember follower positions outside.
    this._outsideFollowers = this.npcs.filter((n) => n.follow).map((n) => ({ n, x: n.x, z: n.z }));
    this._setExteriorVisible(false);
    this.interior = data;
    this._exteriorNpcs = this.npcs;
    this._exteriorFoes = this.foes;
    this.npcs = [];
    this.foes = [];
    this._buildInteriorScene(data);

    const followers = this._outsideFollowers.map((f) => f.n);
    for (const n of followers) this.npcs.push(n);
    const sp = opts.player || data.spawn;
    this.player.x = sp.x; this.player.z = sp.z;
    this.player.y = 0; this.player.vy = 0;
    if (opts.yaw === undefined) this.player.yaw = 0;
    else this.player.yaw = opts.yaw;
    this.player.pitch = 0;
    followers.forEach((n, i) => {
      const saved = opts.followers?.find((f) => f.id === n.profile.id);
      const spot = saved ? { x: saved.x, z: saved.z } : data.freeSpot(data.spawn.x + (i % 2 ? 1 : -1) * (0.9 + 0.3 * i), data.spawn.z + 0.6 + Math.floor(i / 2) * 0.8);
      const free = data.blocked(spot.x, spot.z) ? data.freeSpot(spot.x, spot.z) : spot;
      n.x = free.x; n.z = free.z;
      n.lastFormationTarget = null;
      n.sprite.position.set(n.x, n.baseY, n.z);
      n.tagSprite.position.set(n.x, n.tagY ?? 1.98, n.z);
    });
    this.nearestNpc = null;
    this.cb.onNearestNpc?.(null);
    this._doorKey = null;
    this.updateDoorPrompt();
    this.scene.background = new THREE.Color(data.type === "shadow" ? 0x120e1a : 0x1d1712);
    this.scene.fog.near = 30; this.scene.fog.far = 60;
    audio.playSfx("ui_click", 0.6);
    if (!opts.silent) this.cb.onToast?.("Entered " + b.name);
    audio.playMusic(data.type === "tavern" ? "tavern" : "town_day");
    this._updateCamera(0);
    this._drawMinimap();
    this.cb.onProgress?.("interior");
    this.cb.onAdventure?.();
    return true;
  },

  exitInterior(opts = {}) {
    if (!this.interior) return false;
    const it = this.interior;
    const followers = this.npcs.filter((n) => n.follow);
    this._disposeInteriorScene();
    this.interior = null;
    this._setExteriorVisible(true);
    this.npcs = this._exteriorNpcs || this.npcs;
    this.foes = this._exteriorFoes || this.foes;
    for (const n of followers) if (!this.npcs.includes(n)) this.npcs.push(n);
    const ret = opts.exterior || this.exteriorReturn || { x: 15.5, z: 18.8, yaw: 0 };
    const spot = this._freeSpotNear(ret.x, ret.z);
    this.player.x = spot.x; this.player.z = spot.z;
    this.player.yaw = ret.yaw ?? 0;
    this.player.y = 0;
    followers.forEach((n, i) => {
      const back = this._outsideFollowers?.find((f) => f.n === n);
      const s = back ? this._freeSpotNear(back.x, back.z) : this._freeSpotNear(spot.x + (i % 2 ? 1 : -1), spot.z + 1);
      n.x = s.x; n.z = s.z;
      n.lastFormationTarget = null;
      n.sprite.position.set(n.x, n.baseY, n.z);
      n.tagSprite.position.set(n.x, n.tagY ?? 1.98, n.z);
    });
    this.scene.background = new THREE.Color(0x82c8fa);
    this.scene.fog.near = 20; this.scene.fog.far = 38;
    if (this.openWorld) { this.openWorld.lastCenter = null; this.openWorld.update(true); }
    this.nearestNpc = null;
    this.cb.onNearestNpc?.(null);
    this._doorKey = null;
    this.updateDoorPrompt();
    if (!opts.silent) this.cb.onToast?.("Back outside in the " + KINGDOM);
    this._updateCamera(0);
    this._drawMinimap();
    this.cb.onProgress?.("interior");
    this.cb.onAdventure?.();
    return true;
  },

  _setExteriorVisible(visible) {
    if (!visible) {
      this._hiddenExterior = [];
      for (const child of this.worldGroup.children) {
        if (child === this.heroSprite) continue;
        if (child.visible) { this._hiddenExterior.push(child); child.visible = false; }
      }
      // Followers stay visible.
      for (const n of this.npcs) if (n.follow) { n.sprite.visible = true; n.tagSprite.visible = true; }
    } else {
      for (const child of this._hiddenExterior || []) child.visible = true;
      this._hiddenExterior = [];
    }
  },

  _buildInteriorScene(it) {
    const g = new THREE.Group();
    this.interiorGroup = g;
    const floorTex = this.textures[it.floor] || this.textures.timber;
    const wallTex = this.textures[it.wall] || this.textures.stone;
    const floorMat = new THREE.MeshLambertMaterial({ map: floorTex, color: it.tint });
    const wallMat = new THREE.MeshLambertMaterial({ map: wallTex, color: it.tint });
    const floorGeo = new THREE.BoxGeometry(1, 0.2, 1);
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const dummy = new THREE.Object3D();
    const floors = new THREE.InstancedMesh(floorGeo, floorMat, it.W * it.D);
    let fi = 0;
    const wallCells = [];
    for (let z = 0; z < it.D; z++) for (let x = 0; x < it.W; x++) {
      dummy.position.set(x + 0.5, -0.1, z + 0.5); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      floors.setMatrixAt(fi++, dummy.matrix);
      if (it.walls[z][x]) wallCells.push([x, z]);
    }
    g.add(floors);
    const wallH = 3;
    const walls = new THREE.InstancedMesh(cube, wallMat, wallCells.length * wallH);
    let wi = 0;
    for (const [x, z] of wallCells) for (let y = 0; y < wallH; y++) {
      dummy.position.set(x + 0.5, y + 0.5, z + 0.5); dummy.updateMatrix();
      walls.setMatrixAt(wi++, dummy.matrix);
    }
    g.add(walls);
    // Exit door on the inside of the south wall.
    const doorTex = this.textures.door;
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.1, 0.12), new THREE.MeshLambertMaterial({ map: doorTex }));
    door.position.set(it.door.x + 0.5, 1.05, it.D - 1 + 0.06);
    g.add(door);

    const box = (w, h, d, color, x, y, z, map = null) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color, map }));
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };
    for (const f of it.furniture) {
      const { x, z, w, d } = f;
      switch (f.kind) {
        case "counter": case "bar":
          box(w, 1.0, d, f.kind === "bar" ? 0x6b4423 : 0x8a5a32, x, 0.5, z, floorTex);
          box(w + 0.1, 0.08, d + 0.1, 0xc9a46a, x, 1.04, z);
          break;
        case "shelf": {
          const horiz = w >= d;
          box(w, 2.0, d, 0x5e3d22, x, 1.0, z, floorTex);
          const colors = f.style === "books" ? [0x8e2b2b, 0x2b4f8e, 0x2e7a3a, 0xb58a2a] :
            f.style === "weapons" ? [0xb0b6bc, 0x8a8f96] : f.style === "bottles" ? [0x3a8a5a, 0x8a3a6a, 0xc8a030] : [0xd8b060, 0xc0503a, 0x6a9a4a];
          for (let s = 0; s < 3; s++) {
            const y = 0.45 + s * 0.55;
            const len = (horiz ? w : d) - 0.15;
            const c = colors[s % colors.length];
            if (horiz) box(len, 0.32, d + 0.06, c, x, y, z);
            else box(w + 0.06, 0.32, len, c, x, y, z);
          }
          break;
        }
        case "crate": box(w, 0.9, d, 0xffffff, x, 0.45, z, this.textures.timber); break;
        case "barrel": {
          const m = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, 0.95, 10), new THREE.MeshLambertMaterial({ map: this.textures.timber, color: 0xd0a070 }));
          m.position.set(x, 0.47, z); g.add(m); break;
        }
        case "hearth":
          box(w, 1.6, d, 0x6e6a66, x, 0.8, z, this.textures.stone);
          box(w - 0.5, 0.7, 0.08, 0xff8a2a, x, 0.45, z + d / 2 + 0.02);
          break;
        case "bed":
          box(w, 0.45, d, 0x6b4423, x, 0.22, z);
          box(w - 0.1, 0.2, d - 0.5, f.color || 0x4a6fb5, x, 0.55, z + 0.2);
          box(w - 0.3, 0.15, 0.4, 0xf4f0e0, x, 0.55, z - d / 2 + 0.3);
          break;
        case "table": case "studytable": case "desk":
          box(w, 0.12, d, f.style === "dark" ? 0x3a2a22 : 0x9a6a3a, x, 0.78, z);
          for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.12, 0.75, 0.12, 0x5e3d22, x + lx * (w / 2 - 0.12), 0.37, z + lz * (d / 2 - 0.12));
          if (f.kind === "studytable" || f.style === "ledger") box(0.5, 0.06, 0.36, 0xf2ead0, x + 0.2, 0.87, z);
          break;
        case "chest":
          box(w, 0.6, d, 0x7a4e28, x, 0.3, z, this.textures.timber);
          box(w + 0.02, 0.08, d + 0.02, 0xd8b24a, x, 0.5, z);
          break;
        case "pillar": {
          const m = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 3, 8), new THREE.MeshLambertMaterial({ map: this.textures.stone }));
          m.position.set(x, 1.5, z); g.add(m); break;
        }
        case "altar":
          box(w, 1.0, d, 0xd8d2c4, x, 0.5, z, this.textures.stone);
          box(w + 0.2, 0.12, d + 0.2, 0xe8e2d4, x, 1.06, z);
          break;
        case "bookstand":
          box(0.2, 1.0, 0.2, 0x5e3d22, x, 0.5, z);
          box(0.7, 0.08, 0.5, 0x8a5a32, x, 1.04, z);
          box(0.5, 0.08, 0.36, 0xf4ead0, x, 1.12, z);
          break;
        case "maptable":
          box(w, 0.8, d, 0x6b4423, x, 0.4, z);
          box(w - 0.2, 0.04, d - 0.2, 0xe8d8a8, x, 0.82, z);
          box(0.8, 0.05, 0.12, 0x2a5aaa, x - 0.4, 0.85, z + 0.2);
          box(0.12, 0.05, 0.7, 0x2a5aaa, x + 0.6, 0.85, z - 0.2);
          break;
        case "board": {
          box(w, 1.5, 0.12, f.style === "shadow" ? 0x2a2030 : 0x6b4423, x, 1.6, z + 0.1);
          for (let i = 0; i < 4; i++) box(0.45, 0.55, 0.04, 0xf2ead0, x - w / 2 + 0.55 + i * 0.62, 1.65 + (i % 2) * 0.2, z + 0.18);
          break;
        }
        case "crystal": {
          box(0.7, 0.6, 0.7, 0x5a5560, x, 0.3, z, this.textures.stone);
          const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), new THREE.MeshLambertMaterial({ color: f.color, emissive: f.color, emissiveIntensity: 0.6 }));
          m.position.set(x, 1.1, z); g.add(m);
          break;
        }
        case "rack":
          box(w, 1.8, d, 0x5e3d22, x, 0.9, z);
          for (let i = 0; i < 3; i++) box(0.08, 1.3, 0.08, 0xc0c6cc, x - w / 2 + 0.5 + i * 0.7, 1.0, z + d / 2 + 0.05);
          break;
        case "chair":
          box(w, 0.45, d, 0x7a5230, x, 0.22, z);
          box(w, 0.6, 0.1, 0x7a5230, x, 0.7, z - d / 2 + 0.05);
          break;
        case "rug": case "carpet": {
          const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, d), new THREE.MeshLambertMaterial({ color: f.color || 0x8c3b3b }));
          m.position.set(x, 0.015, z); g.add(m); break;
        }
        case "pew": box(w, 0.5, d, 0x6b4423, x, 0.25, z); break;
        case "flame": {
          const m = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 6), new THREE.MeshBasicMaterial({ color: 0xffd24a }));
          m.position.set(x, 1.45, z); g.add(m); break;
        }
        case "plant": box(0.4, 0.4, 0.4, 0xa05a32, x, 0.2, z); box(0.7, 0.6, 0.7, 0x3f8a3a, x, 0.7, z); break;
        case "lantern": break;
        default: box(w, 0.8, d, 0x8a5a32, x, 0.4, z);
      }
    }
    for (const dcr of it.decor) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.8, 0.06), new THREE.MeshLambertMaterial({ color: dcr.color }));
      m.position.set(dcr.x, 1.9, dcr.z);
      g.add(m);
    }
    // Exposed timber ceiling beams and hanging lanterns (warm tavern/shop interiors).
    if (it.type !== "shadow") {
      const ceil = new THREE.Mesh(new THREE.PlaneGeometry(it.W, it.D), new THREE.MeshLambertMaterial({ map: this.textures.timber, color: 0x8a6a4a, side: THREE.DoubleSide }));
      ceil.rotation.x = Math.PI / 2;
      ceil.position.set(it.W / 2, wallH, it.D / 2);
      ceil.name = "Interior ceiling";
      ceil.userData.cameraCeiling = true;
      g.add(ceil);
      const beamMat = new THREE.MeshLambertMaterial({ map: this.textures.timber, color: 0x6a4a30 });
      for (let z = 1.5; z < it.D - 0.5; z += 2.5) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(it.W - 2, 0.28, 0.3), beamMat);
        beam.position.set(it.W / 2, wallH - 0.16, z);
        beam.userData.cameraCeiling = true;
        g.add(beam);
      }
      for (let x = 2; x < it.W - 1; x += 3.5) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, it.D - 2), beamMat);
        beam.position.set(x, wallH - 0.4, it.D / 2);
        beam.userData.cameraCeiling = true;
        g.add(beam);
      }
      // hanging lanterns
      const iron = new THREE.MeshLambertMaterial({ color: 0x2a2420 });
      const glow = new THREE.MeshBasicMaterial({ color: 0xf2c25a });
      const spots = [[it.W * 0.3, it.D * 0.35], [it.W * 0.7, it.D * 0.6]];
      for (const [lx, lz] of spots) {
        const chain = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.5, 0.04), iron);
        chain.position.set(lx, wallH - 0.3, lz);
        g.add(chain);
        const cage = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.34), iron);
        cage.position.set(lx, wallH - 0.75, lz);
        g.add(cage);
        const flame = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.2), glow);
        flame.position.set(lx, wallH - 0.75, lz);
        g.add(flame);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.18, 4), iron);
        cap.position.set(lx, wallH - 0.47, lz);
        cap.rotation.y = Math.PI / 4;
        g.add(cap);
      }
    }
    g.add(new THREE.AmbientLight(0xffe2b8, it.type === "shadow" ? 0.35 : 0.62));
    for (const l of it.lights) {
      const pl = new THREE.PointLight(l.color, 1.6, 12, 1.4);
      pl.position.set(l.x, 2.3, l.z);
      g.add(pl);
    }
    // Interior NPCs
    for (const raw of it.npcs) {
      const profile = rollNpcProfile({ id: raw.id, name: raw.name, seed: raw.seed, x: raw.x, z: raw.z, customTopics: this._interiorTopics(it, raw) });
      profile.trade = raw.trade || profile.trade;
      const mood = getNpcMood(profile.id, profile.baseMood, false);
      const look = interiorLook(raw, it.type, profile, it.building?.alignment?.house);
      const tex = canvasTex(renderCharacter(look, { view: "front", mood: moodToIndex(mood) }));
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.1 }));
      sprite.position.set(raw.x, 0.86, raw.z);
      const tagSprite = this._makeNameTag(profile.name, mood);
      tagSprite.position.set(raw.x, 1.98, raw.z);
      g.add(sprite, tagSprite);
      const npcObj = { profile, x: raw.x, z: raw.z, baseY: 0.86, phase: raw.seed % 7, sprite, tex, tagSprite, interiorRole: raw.role, interior: true };
      dressNpc(npcObj, look);
      this.npcs.push(npcObj);
    }
    this.worldGroup.add(g);
  },

  _disposeInteriorScene() {
    const g = this.interiorGroup;
    if (!g) return;
    for (const n of this.npcs) {
      if (!n.interior) continue;
      n.sprite.material.map?.dispose();
      n.sprite.material.dispose();
      n.tagSprite.material.map?.dispose();
      n.tagSprite.material.dispose();
    }
    this.npcs = this.npcs.filter((n) => !n.interior);
    g.traverse((o) => {
      if (o.geometry && !o.isSprite) o.geometry.dispose?.();
    });
    this.worldGroup.remove(g);
    this.interiorGroup = null;
  },

  _interiorTopics(it, raw) {
    const lore = loreTopics(raw.seed);
    const pick = (t) => lore.find((l) => l.title === t);
    const type = it.type;
    const own = {
      shop: { title: "my shop", text: "Welcome to " + it.name + "! Browse the shelves and buy whatever you fancy. Every purchase helps a small shop thrive." },
      home: { title: "my home", text: "Welcome to our home. Warm your hands by the hearth and make yourself comfortable." },
      temple: { title: "Ronan Temple", text: "The Ronan Temple holds a seat on the Constitutional Council. The golden flame here has burned for many generations." },
      tavern: { title: "rest here", text: "Rest by the hearth and I'll restore your health, magic, and stamina. Ask me for rumors too!" },
      rcc: { title: "company hall", text: "This is the Ronan Colonial Company Hall. Our ledgers track trade across the Kingdom, and our Navy sails under Crown contract." },
      university: { title: "the university", text: "Welcome to the University of Elemental Arcane Knowledge, the Mages Guild. Study Fire, Lightning, Ice, and Poison with us." },
      shadow: { title: "shadow dagger", text: "The Shadow Dagger pays well for bold contracts. Read the board, choose a target, and return when the job is done." },
      barracks: { title: "the legion", text: "These are the Ronan Legion Barracks. The Legion is the King's standing army, and we keep the Crown towns and roads safe." },
    }[type];
    const topics = own ? [own] : [];
    const extra = {
      shop: ["Kingdom of Ronan", "Ronan Colonial Company"],
      home: ["Royal Houses", "Ronan Legion"],
      temple: ["Constitutional Council", "Royal Houses"],
      tavern: ["RCC Navy", "Royal Houses"],
      rcc: ["Ronan Colonial Company", "RCC Navy", "Constitutional Council"],
      university: ["Arcane University", "Constitutional Council"],
      shadow: ["Shadow Dagger", "Kingdom of Ronan"],
      barracks: ["Ronan Legion", "RCC Navy"],
    }[type] || [];
    for (const t of extra) if (pick(t)) topics.push(pick(t));
    return topics;
  },

  // ------------------------------------------------------------ interior services
  interiorService() {
    if (!this.interior) return null;
    const n = this.nearestNpc;
    if (!n || !n.interior || n.interiorRole !== "keeper") return null;
    return { shop: "trade", home: null, temple: "bless", tavern: "rest", rcc: "guild", university: "guild", shadow: "guild", barracks: "guild" }[this.interior.type] || null;
  },

  // ------------------------------------------------------------ guilds & contracts
  guildState() {
    const st = getPlayerState(this.isKitPlay);
    st.guilds ||= {};
    st.contracts ||= { active: [], done: [], serial: 0 };
    st.contracts.active ||= [];
    st.contracts.done ||= [];
    return st;
  },

  joinGuild(id) {
    if (!GUILDS[id]) return false;
    const st = this.guildState();
    if (st.guilds[id]) return false;
    st.guilds[id] = 1;
    savePlayerState(st, this.isKitPlay);
    audio.playSfx("level_up_fanfare", 0.6);
    this.cb.onToast?.("Welcome to the " + GUILDS[id].name + "! Rank: " + GUILDS[id].ranks[0]);
    this.cb.onProgress?.("guild");
    return true;
  },

  guildOffers(id) {
    const st = this.guildState();
    const seed = this.openWorld?.seed || 12345;
    const rank = st.guilds[id] || 0;
    const offers = [];
    const towns = this._contractPlaces();
    for (let i = 0; i < 3; i++) {
      const serial = (st.contracts.serial || 0) * 3 + i;
      const rng = mulberry32(buildingSeed(seed, "contract_" + id + "_" + serial + "_" + (st.contracts.done.length)));
      const place = towns[Math.floor(rng() * towns.length)];
      const baseReward = safeInt(20 + Math.floor(rng() * 30) + rank * 10);
      const reward = this.openWorld && this.scaledRewardForLevel ? this.scaledRewardForLevel(baseReward) : baseReward;
      let title, kind;
      if (id === "rcc") {
        const kinds = [["trade", "Deliver trade goods"], ["enforcement", "Guard a company caravan"], ["heist", "Recover a stolen ledger"]];
        [kind, title] = kinds[Math.floor(rng() * kinds.length)];
        title += " at " + place.name;
      } else if (id === "university") {
        const els = ["Fire", "Lightning", "Ice", "Poison"];
        kind = "arcane";
        title = "Study the " + els[Math.floor(rng() * 4)] + " crystal near " + place.name;
      } else if (id === "shadow") {
        kind = "target";
        const names = ["Outlaw", "Bandit", "Rogue", "Highway Robber"];
        title = "Stop the " + names[Math.floor(rng() * 4)] + " near " + place.name;
      } else {
        kind = "patrol";
        title = "Patrol the road near " + place.name;
      }
      offers.push({ id: id + "_" + serial + "_" + place.key, guild: id, kind, title, reward, x: place.x, z: place.z, place: place.name });
    }
    return offers;
  },

  _contractPlaces() {
    const places = [];
    const seed = this.openWorld?.seed || 12345;
    for (let cz = -2; cz <= 2; cz++) for (let cx = -2; cx <= 2; cx++) {
      if (cx === 0 && cz === 0) continue;
      const d = this.openWorld?.data(cx, cz);
      if (!d) continue;
      const l = d.landmarks?.[0];
      const x = l ? l.x : cx * 32 + 15.5, z = l ? l.z + 2 : cz * 32 + 18.5;
      places.push({ key: cx + "_" + cz, name: d.settlement?.name || l?.name || "the wilds", x, z });
    }
    if (!places.length) places.push({ key: "hub", name: "Ronan Crossing", x: 15.5, z: 20 });
    void seed;
    return places;
  },

  acceptContract(offer) {
    const st = this.guildState();
    if (!st.guilds[offer.guild]) return { ok: false, message: "Join the " + GUILDS[offer.guild].name + " first." };
    if (st.contracts.active.some((c) => c.guild === offer.guild)) return { ok: false, message: "Finish your current " + GUILDS[offer.guild].short + " contract first." };
    st.contracts.active.push({ ...offer, progress: "active" });
    st.contracts.serial = (st.contracts.serial || 0) + 1;
    savePlayerState(st, this.isKitPlay);
    this.syncContractTargets();
    audio.playSfx("ui_click", 0.7);
    this.cb.onProgress?.("contract");
    return { ok: true, message: "Contract accepted: " + offer.title + ". Follow the marker on your map." };
  },

  syncContractTargets() {
    if (!this.openWorld) return;
    const st = this.guildState();
    const active = st.contracts.active.filter((c) => c.kind === "target" && c.progress === "active");
    for (const t of this.contractTargets || []) {
      if (!active.some((c) => c.id === t.contractId) && t.alive) {
        t.alive = false;
        t.sprite.parent?.remove(t.sprite);
      }
    }
    this.contractTargets = (this.contractTargets || []).filter((t) => t.alive);
    if (this.interior) return;
    for (const c of active) {
      if (this.contractTargets.some((t) => t.contractId === c.id)) continue;
      const def = { id: "goblin", label: "Wanted Outlaw", sprite: "art/sprites/foe_goblin.png", hp: 45, dmg: 7, speed: 2.0, xp: 20, coins: 5, w: 1.2, h: 1.45 };
      const tex = this.spriteTextures.foe_goblin;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.1, color: 0xd8b0ff }));
      sprite.scale.set(def.w, def.h, 1);
      const spot = this._freeSpotNear(c.x, c.z);
      sprite.position.set(spot.x, 0.75, spot.z);
      this.worldGroup.add(sprite);
      const foe = { id: "target_" + c.id, contractId: c.id, def, x: spot.x, z: spot.z, homeX: spot.x, homeZ: spot.z, baseY: 0.75,
        hp: def.hp, maxHp: def.hp, alive: true, hitFlash: 0, attackTimer: 0, phase: 1, sprite, contractTarget: true };
      this.contractTargets.push(foe);
      this.foes.push(foe);
      this.scaleFoe?.(foe);
    }
  },

  updateContracts() {
    if (!this.openWorld) return;
    const st = this.guildState();
    let changed = false;
    for (const c of st.contracts.active) {
      if (c.progress !== "active") continue;
      if (c.kind === "target") {
        const t = (this.contractTargets || []).find((f) => f.contractId === c.id);
        if (t && !t.alive) { c.progress = "ready"; changed = true; this.cb.onToast?.("Contract target stopped! Return to the guild to collect " + c.reward + " gold."); }
      } else if (!this.interior && Math.hypot(this.player.x - c.x, this.player.z - c.z) < 3) {
        c.progress = "ready"; changed = true;
        this.cb.onToast?.("Contract objective reached! Return to collect " + c.reward + " gold.");
      }
    }
    if (changed) { savePlayerState(st, this.isKitPlay); this.cb.onProgress?.("contract"); }
    this._contractTimer = (this._contractTimer || 0) + 1;
    if (this._contractTimer % 60 === 0) this.syncContractTargets();
  },

  completeContract(id) {
    const st = this.guildState();
    const idx = st.contracts.active.findIndex((c) => c.id === id);
    if (idx < 0) return false;
    const c = st.contracts.active[idx];
    if (c.progress !== "ready") return false;
    st.contracts.active.splice(idx, 1);
    st.contracts.done.push({ id: c.id, guild: c.guild, title: c.title, reward: c.reward });
    st.coins = safeInt(st.coins + c.reward);
    const rank = st.guilds[c.guild] || 1;
    const doneForGuild = st.contracts.done.filter((d) => d.guild === c.guild).length;
    st.guilds[c.guild] = clamp(1 + Math.floor(doneForGuild / 2), 1, GUILDS[c.guild].ranks.length);
    savePlayerState(st, this.isKitPlay);
    this.addReputation?.(2);
    audio.playSfx("coin", 0.9);
    const newRank = st.guilds[c.guild];
    this.cb.onToast?.("Contract complete! +" + c.reward + " gold." + (newRank > rank ? " Rank up: " + GUILDS[c.guild].ranks[newRank - 1] + "!" : ""));
    this.syncContractTargets();
    this.cb.onProgress?.("contract");
    return true;
  },

  contractMarkers() {
    if (!this.openWorld) return [];
    const st = this.guildState();
    return st.contracts.active.map((c) => ({ x: c.x, z: c.z, ready: c.progress === "ready", guild: c.guild }));
  },

  // ------------------------------------------------------------ per-frame

  updatePitchedRoofs() {
    if (!this.openWorld) return;
    if (!this._roofMat) {
      const rt = this.textures.roof.clone();
      rt.wrapS = THREE.RepeatWrapping; rt.wrapT = THREE.RepeatWrapping;
      rt.needsUpdate = true;
      this._roofMat = new THREE.MeshLambertMaterial({ map: rt, side: THREE.DoubleSide });
      this._gableMat = new THREE.MeshLambertMaterial({ map: this.textures.plaster, side: THREE.DoubleSide });
      this._fasciaMat = new THREE.MeshLambertMaterial({ color: 0x3e2a1a });
    }
    if (!this._hubRoofsDone && (this.level.buildings || []).length) {
      this._hubRoofsDone = true;
      this._placeRoofs(this.level.buildings, this.worldGroup);
    }
    for (const chunk of this.openWorld.chunks.values()) {
      if (chunk.pitchedRoofs) continue;
      const list = chunk.data.buildings || [];
      chunk.pitchedRoofs = true;
      if (!list.length) continue;
      if (!this._roofMat) {
        const rt = this.textures.roof.clone();
        rt.wrapS = THREE.RepeatWrapping; rt.wrapT = THREE.RepeatWrapping;
        rt.needsUpdate = true;
        this._roofMat = new THREE.MeshLambertMaterial({ map: rt, side: THREE.DoubleSide });
        this._gableMat = new THREE.MeshLambertMaterial({ map: this.textures.plaster, side: THREE.DoubleSide });
        this._fasciaMat = new THREE.MeshLambertMaterial({ color: 0x3e2a1a });
      }
      this._placeRoofs(list, chunk.group);
    }
  },

  _placeRoofs(list, parent) {
      {
      for (const b of list) {
        if (b.x0 === undefined) continue;
        const grp = new THREE.Group();
        grp.position.set(b.x0, 0, b.z0);
        const eaveY = 3.0, rise = 1.7, over = 0.35;
        const roof = new THREE.Mesh(pitchedRoofGeometry(b.w, b.h, eaveY, rise, over), this._roofMat);
        grp.add(roof);
        grp.add(new THREE.Mesh(gableEndGeometry(b.w, b.h, eaveY, rise), this._gableMat));
        // dark timber fascia boards along the eaves, with ink-dark edge
        const alongX = b.w >= b.h;
        if (alongX) {
          for (const zz of [-over, b.h + over - 0.12]) {
            const f = new THREE.Mesh(new THREE.BoxGeometry(b.w + over * 2, 0.16, 0.12), this._fasciaMat);
            f.position.set(b.w / 2, eaveY - 0.06, zz + 0.06);
            grp.add(f);
          }
        } else {
          for (const xx of [-over, b.w + over - 0.12]) {
            const f = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, b.h + over * 2), this._fasciaMat);
            f.position.set(xx + 0.06, eaveY - 0.06, b.h / 2);
            grp.add(f);
          }
        }
        // ridge beam
        const ridge = alongX
          ? new THREE.Mesh(new THREE.BoxGeometry(b.w + over * 2, 0.16, 0.22), this._fasciaMat)
          : new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, b.h + over * 2), this._fasciaMat);
        ridge.position.set(b.w / 2, eaveY + rise + 0.02, b.h / 2);
        grp.add(ridge);
        grp.userData.pitchedRoof = true;
        parent.add(grp);
      }
      }
  },

  updateRonan() {
    if (!this.openWorld || this.isKitPlay) return;
    if (this.interior) {
      // Keep exterior chunks hidden if streaming ever reveals them.
      for (const c of this.openWorld.chunks.values()) c.group.visible = false;
    }
    this.updatePitchedRoofs();
    this.updateDoorPrompt();
    this.updateContracts();
    // Followers inside interiors: if one gets stuck far away, bring it close.
    if (this.interior) {
      for (const n of this.npcs) {
        if (n.follow !== "follow") continue;
        if (Math.hypot(n.x - this.player.x, n.z - this.player.z) > 9) {
          const s = this.interior.freeSpot(this.player.x, this.player.z + 1);
          n.x = s.x; n.z = s.z;
        }
      }
    }
  },

  drawInteriorMinimap() {
    const ctx = this.minimapCanvas.getContext("2d");
    const it = this.interior;
    const w = this.minimapCanvas.width, h = this.minimapCanvas.height;
    ctx.fillStyle = "#1a1410";
    ctx.fillRect(0, 0, w, h);
    const cell = Math.min(w / (it.W + 2), h / (it.D + 2));
    const ox = (w - it.W * cell) / 2, oz = (h - it.D * cell) / 2;
    for (let z = 0; z < it.D; z++) for (let x = 0; x < it.W; x++) {
      ctx.fillStyle = it.walls[z][x] ? "#6d5140" : "#b89a70";
      ctx.fillRect(ox + x * cell, oz + z * cell, cell + 0.3, cell + 0.3);
    }
    ctx.fillStyle = "#e0b050";
    ctx.fillRect(ox + it.door.x * cell, oz + it.door.z * cell, cell, cell);
    ctx.fillStyle = "#5a3a22";
    for (const b of it.boxes) ctx.fillRect(ox + b.x0 * cell, oz + b.z0 * cell, (b.x1 - b.x0) * cell, (b.z1 - b.z0) * cell);
    ctx.fillStyle = "#ffe066";
    for (const n of this.npcs) ctx.fillRect(ox + n.x * cell - 2, oz + n.z * cell - 2, 4, 4);
    ctx.save();
    ctx.translate(ox + this.player.x * cell, oz + this.player.z * cell);
    ctx.rotate(-this.player.yaw);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(4, 4); ctx.lineTo(-4, 4); ctx.closePath(); ctx.fill();
    ctx.restore();
  },

  serializeInterior() {
    if (!this.interior) return null;
    return {
      buildingId: this.interior.buildingId,
      x: this.player.x, z: this.player.z, yaw: this.player.yaw,
      exterior: this.exteriorReturn,
    };
  },

  restoreInterior(saved, followers) {
    if (!saved || !saved.buildingId) return false;
    const b = this.findBuilding(saved.buildingId);
    if (!b) return false;
    this.enterBuilding(b, { silent: true, player: { x: saved.x, z: saved.z }, yaw: saved.yaw || 0, followers });
    if (saved.exterior) this.exteriorReturn = saved.exterior;
    return true;
  },
};
void ACTOR_RADIUS;
void ROYAL_HOUSES;
void BUILDING_TYPES;
void settlementAlignment;
void SHOP_GOODS;
export { SHOP_GOODS };

ronanMethods.scaledRewardForLevel = function (base) {
  const st = getPlayerState(this.isKitPlay);
  const level = Math.max(1, safeInt(st.level || 1));
  return Math.max(1, safeInt(Math.round(base * (1 + 0.12 * (level - 1)))));
};
