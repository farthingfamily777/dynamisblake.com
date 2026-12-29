import { comicTexture, updateWorldFx } from "./comicFx.js";
import { aimMethods } from "./aim.js";
// A World of Ronan (Later Earth) — 2.5D Pixel-Art Three.js Engine
import * as THREE from "../vendor/three.module.min.js";
import { defaultHudSlots } from "./loadout.js";
import { audio } from "./audio.js";
import { createCitizenSpriteCanvas, citizenLook, moodToIndex } from "./faces.js";
import { getHero, renderCharacter, dressNpc, characterWorldSize, CHAR_W, CHAR_H } from "./hero.js";
import { getNpcMood, getPlayerState, peekPlayerState, rollNpcProfile, savePlayerState } from "./backstories.js";
import { BLOCK_CATALOG, FOE_CATALOG, GRID_SIZE, PROP_CATALOG } from "./worldData.js";
import { clamp, safeInt } from "./utils.js";
import { OpenWorld } from "./openworld.js";
import { combatMethods, COMBAT_TEXTURES, defaultLoadout } from "./combat.js";
import { adventureMethods } from "./adventure.js";
import { formationMethods } from "./formation.js";
import { collisionMethods, ACTOR_RADIUS } from "./collision.js";
import { ronanMethods } from "./ronanEngine.js";
import { realmEngineMethods } from "./realmEngine.js";
import { createSkyDome, setSkyBiome } from "./sky.js";
import { cameraCollisionMethods } from "./cameraCollision.js";

const BLOCK_MAP = Object.fromEntries(BLOCK_CATALOG.map((b) => [b.id, b]));
const PROP_MAP = Object.fromEntries(PROP_CATALOG.map((p) => [p.id, p]));
const FOE_MAP = Object.fromEntries(FOE_CATALOG.map((f) => [f.id, f]));

const TEXTURE_PATHS = {
  grass: "art/textures/grass.png",
  grass_side: "art/textures/grass_side.png",
  meadow: "art/textures/meadow.png",
  dirt: "art/textures/dirt.png",
  cobble: "art/textures/cobble.png",
  stone: "art/textures/stone.png",
  brick: "art/textures/brick.png",
  timber: "art/textures/timber.png",
  plaster: "art/textures/plaster.png",
  roof: "art/textures/roof.png",
  sand: "art/textures/sand.png",
  water: "art/textures/water.png",
  door: "art/textures/door.png",
};

const FX_PATHS = {
  spark: "art/sprites/fx_spark.png",
  magic: "art/sprites/fx_magic.png",
  hit: "art/sprites/fx_hit.png",
  dust: "art/sprites/fx_dust.png",
};

export class CasaEngine {
  constructor(canvas, minimapCanvas, callbacks = {}) {
    this.canvas = canvas;
    this.minimapCanvas = minimapCanvas;
    this.cb = callbacks;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xcfc4a4);
    this.scene.fog = new THREE.Fog(0xcfc4a4, 22, 52);
    this.skyDome = createSkyDome();
    this.scene.add(this.skyDome);
    this.setSkyBiome = setSkyBiome;

    this.camera = new THREE.PerspectiveCamera(68, 1, 0.1, 80);

    // Warm sunlit lighting
    const hemi = new THREE.HemisphereLight(0xfff1d6, 0x4e5a3c, 0.98);
    this.hemiLight = hemi;
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffe2b0, 1.12);
    this.sunLight = sun;
    sun.position.set(16, 28, 14);
    this.scene.add(sun);

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    this.texLoader = new THREE.TextureLoader();
    this.textures = {};
    this.spriteTextures = {};

    this.level = null;
    this.isKitPlay = false;
    this.running = false;
    this.paused = false;

    // Player physics & stats
    this.player = {
      x: 15.5,
      y: 0,
      z: 18.8,
      vy: 0,
      yaw: 0,
      pitch: 0,
      grounded: true,
      hp: 100,
      maxHp: 100,
      mp: 100,
      maxMp: 100,
      stamina: 100,
      maxStamina: 100,
      stance: "sword", // "sword" | "magic" | "spellsword"
      cameraMode: "third", // third person only
      attackCooldown: 0,
      invulnTimer: 0,
      stepTimer: 0,
    };

    this.loadout = defaultLoadout();
    this.hudSlots = defaultHudSlots();
    this.activeHudSlot = 0;
    this.activeAbility = "sword";
    this.weaponColors = {};
    this.openWorld = null;
    this.effects = [];
    this.heroSprite = null;
    this.npcs = [];
    this.foes = [];
    this.props = [];
    this.particles = [];
    this.projectiles = [];
    this.flashLights = [];
    this.solidCircles = [];

    // Input state
    this.keys = new Set();
    this.joy = { x: 0, y: 0 };
    this.draggingLook = false;
    this.lastPointer = { x: 0, y: 0 };

    this.nearestNpc = null;
    this.musicCheckTimer = 0;
    this.shrineHealTimer = 0;
    this.lastTime = 0;
    this._raf = null;

    this._initAssets();
    this._bindInputs();
    this.resize();
  }

  _loadPixelTex(url) {
    const tex = this.texLoader.load(url);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _initAssets() {
    for (const [k, url] of Object.entries(TEXTURE_PATHS)) {
      this.textures[k] = this._loadPixelTex(url);
    }
    for (const [k, url] of Object.entries(FX_PATHS)) {
      this.spriteTextures[k] = this._loadPixelTex(url);
    }
    for (const [k, url] of Object.entries(COMBAT_TEXTURES)) {
      this.spriteTextures[k] = this._loadPixelTex(url);
    }
    for (const p of PROP_CATALOG) {
      this.spriteTextures[`prop_${p.id}`] = this._loadPixelTex(p.sprite);
    }
    for (const f of FOE_CATALOG) {
      this.spriteTextures[`foe_${f.id}`] = this._loadPixelTex(f.sprite);
    }
  }

  _bindInputs() {
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("keydown", (e) => {
      if (!this.running || this.paused) return;
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
      const code = e.code;
      this.keys.add(code);
      if (code === "Space") {
        e.preventDefault();
        this.jump();
      } else if (code === "KeyE" || code === "KeyF") {
        if (this.nearDoor && (!this.nearestNpc || this._doorPreferred())) {
          this.useDoor();
        } else if (this.nearestNpc && this.cb.onTalkNpc) {
          this.cb.onTalkNpc(this.nearestNpc);
        }
      } else if (code === "KeyJ") {
        this.attackOrCast();
      } else if (code === "KeyR" || code === "Tab") {
        e.preventDefault();
        this.cycleStance();
      } else if ((code === "ShiftLeft" || code === "ShiftRight" || code === "KeyC") && !e.repeat) {
        this.toggleSneak();
      }
    });
    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
    });

    // Pointer look on 3D canvas (works for mouse drag & touch drag!)
    const c = this.canvas;
    c.addEventListener("pointerdown", (e) => {
      if (!this.running || this.paused) return;
      audio.unlock();
      // Touch: only drags on the right side of the screen turn and tilt the camera.
      if (e.pointerType === "touch" && e.clientX < window.innerWidth * 0.42) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      this.draggingLook = true;
      this._lookMoved = 0;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this._downPos = { x: e.clientX, y: e.clientY, t: performance.now() };
      c.setPointerCapture?.(e.pointerId);
    });
    c.addEventListener("pointermove", (e) => {
      if (!this.draggingLook || !this.running || this.paused) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this._lookMoved = (this._lookMoved || 0) + Math.abs(dx) + Math.abs(dy);
      this.player.yaw -= dx * 0.0055;
      this.player.pitch = clamp(this.player.pitch - dy * 0.004, -0.95, 0.7);
    });
    const endDrag = (e) => {
      if (!this.draggingLook) return;
      this.draggingLook = false;
      if (this._downPos) {
        const dist = Math.hypot(e.clientX - this._downPos.x, e.clientY - this._downPos.y);
        const dt = performance.now() - this._downPos.t;
        // Quick tap/click on canvas: if pointer is mouse left button, attack or talk
        if (dist < 10 && dt < 260 && e.pointerType === "mouse") {
          this.attackOrCast();
        }
      }
    };
    c.addEventListener("pointerup", endDrag);
    c.addEventListener("pointercancel", endDrag);

    // Desktop mouse look: a click on the world locks the pointer; moving the mouse aims.
    c.addEventListener("click", (e) => {
      if (!this.running || this.paused) return;
      if (document.pointerLockElement === c) return;
      if ((this._lookMoved || 0) > 6) return;
      try { c.requestPointerLock?.(); } catch (_) { /* pointer lock unavailable */ }
    });
    document.addEventListener("mousemove", (e) => {
      if (document.pointerLockElement !== c || !this.running || this.paused) return;
      const dx = e.movementX || 0, dy = e.movementY || 0;
      this.player.yaw -= dx * 0.0026;
      this.player.pitch = clamp(this.player.pitch - dy * 0.0022, -0.95, 0.7);
    });
  }

  setJoystick(nx, ny) {
    this.joy.x = clamp(nx, -1, 1);
    this.joy.y = clamp(ny, -1, 1);
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  clearWorld() {
    this._disposeHeroTextures();
    if (this.openWorld) {
      this.openWorld.dispose();
      this.openWorld = null;
    }
    this.resetCombat();
    this.nearestNpc = null;
    while (this.worldGroup.children.length > 0) {
      const child = this.worldGroup.children[0];
      this.worldGroup.remove(child);
      if (child.geometry) child.geometry.dispose?.();
      if (child.material) {
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose?.());
        else child.material.dispose?.();
      }
    }
    this.npcs = [];
    this.foes = [];
    this.props = [];
    this.particles = [];
    this.projectiles = [];
    this.flashLights = [];
    this.solidCircles = [];
    this.heroSprite = null;
    this.interior = null;
    this.interiorGroup = null;
    this.nearDoor = null;
    this._doorKey = null;
    this.contractTargets = [];
    this.scene.background = new THREE.Color(0x82c8fa);
  }

  loadLevel(levelData, { isKitPlay = false } = {}) {
    this.clearWorld();
    this.level = levelData;
    this.isKitPlay = isKitPlay;

    const size = levelData.size || GRID_SIZE;

    // 1. Build batched InstancedMesh for ground tiles
    const groundBuckets = {};
    for (let z = 0; z < size; z++) {
      for (let x = 0; x < size; x++) {
        const t = (levelData.ground[z] && levelData.ground[z][x]) || "grass";
        (groundBuckets[t] ||= []).push([x, z]);
      }
    }
    const tileGeo = new THREE.BoxGeometry(1, 0.5, 1);
    const dummy = new THREE.Object3D();

    for (const [type, coords] of Object.entries(groundBuckets)) {
      const topTex = this.textures[type] || this.textures.grass;
      const sideTex = type === "grass" ? this.textures.grass_side : topTex;
      const mats =
        type === "grass"
          ? [
              new THREE.MeshLambertMaterial({ map: sideTex }),
              new THREE.MeshLambertMaterial({ map: sideTex }),
              new THREE.MeshLambertMaterial({ map: topTex }),
              new THREE.MeshLambertMaterial({ map: this.textures.dirt }),
              new THREE.MeshLambertMaterial({ map: sideTex }),
              new THREE.MeshLambertMaterial({ map: sideTex }),
            ]
          : new THREE.MeshLambertMaterial({
              map: topTex,
              transparent: false,
              opacity: 1,
            });
      const mesh = new THREE.InstancedMesh(tileGeo, mats, coords.length);
      const yPos = -0.25;
      coords.forEach(([x, z], idx) => {
        dummy.position.set(x + 0.5, yPos, z + 0.5);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      this.worldGroup.add(mesh);
    }

    // 2. Build batched InstancedMesh for wall blocks (stone, brick, plaster, roof, timber, door)
    const wallBuckets = {};
    for (let z = 0; z < size; z++) {
      for (let x = 0; x < size; x++) {
        const w = levelData.walls[z] && levelData.walls[z][x];
        if (!w) continue;
        const def = BLOCK_MAP[w] || BLOCK_MAP.stone;
        const h = Math.max(1, def.height || 2);
        if (w === "roof") {
          // Elevated roof slab
          (wallBuckets.roof ||= []).push([x, 2, z]);
        } else if (w === "door") {
          (wallBuckets.door ||= []).push([x, 0, z]);
          (wallBuckets.plaster ||= []).push([x, 1, z]);
        } else {
          for (let y = 0; y < h; y++) {
            (wallBuckets[w] ||= []).push([x, y, z]);
          }
        }
      }
    }
    const cubeGeo = new THREE.BoxGeometry(1, 1, 1);
    for (const [type, coords] of Object.entries(wallBuckets)) {
      const tex = this.textures[type] || this.textures.stone;
      const mat = new THREE.MeshLambertMaterial({ map: tex });
      const mesh = new THREE.InstancedMesh(cubeGeo, mat, coords.length);
      coords.forEach(([x, y, z], idx) => {
        dummy.position.set(x + 0.5, y + 0.5, z + 0.5);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.userData.cameraLow = type === "timber";
      this.worldGroup.add(mesh);
    }

    // 3. Place 2D billboard sprites for Props (with warm lamp lights!)
    let lightCount = 0;
    for (const p of levelData.props || []) {
      const def = PROP_MAP[p.type] || PROP_MAP.crate;
      const tex = this.spriteTextures[`prop_${def.id}`];
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.1 });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.set(def.w, def.h, 1);
      sprite.position.set(p.x, def.h * 0.5, p.z);
      this.worldGroup.add(sprite);
      this.props.push({ ...p, def, sprite });
      if (def.solid) {
        this.solidCircles.push({ x: p.x, z: p.z, r: 0.42, h: (def.id === "crate" || def.id === "barrel") ? 0.95 : Infinity });
      }
      if (def.light && lightCount < 8) {
        const pl = new THREE.PointLight(0xffcf70, 1.5, 8.5, 1.6);
        pl.position.set(p.x, def.h * 0.85, p.z);
        this.worldGroup.add(pl);
        lightCount++;
      }
    }

    // 4. Place Citizens (2D pixel billboard sprites with modular faces & live mood!)
    for (const rawNpc of levelData.npcs || []) {
      const profile = rollNpcProfile(rawNpc);
      const mood = getNpcMood(profile.id, profile.baseMood, this.isKitPlay);
      const look = citizenLook(profile.seed, { trade: profile.trade });
      const canvas = renderCharacter(look, { view: "front", mood: moodToIndex(mood) });
      const tex = new THREE.CanvasTexture(canvas);
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearFilter;
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.1 });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(rawNpc.x, 0.86, rawNpc.z);
      this.worldGroup.add(sprite);

      // Crisp pixel name tag above NPC
      const tagSprite = this._makeNameTag(profile.name, mood);
      tagSprite.position.set(rawNpc.x, 1.98, rawNpc.z);
      this.worldGroup.add(tagSprite);

      const npcObj = {
        profile,
        x: rawNpc.x,
        z: rawNpc.z,
        baseY: 0.86,
        phase: Math.random() * Math.PI * 2,
        sprite,
        tex,
        tagSprite,
      };
      dressNpc(npcObj, look);
      this.npcs.push(npcObj);
    }

    // 5. Place Eye-Level Foes (2D pixel billboard sprites!)
    for (const rawFoe of levelData.foes || []) {
      const def = FOE_MAP[rawFoe.type] || FOE_MAP.slime;
      const tex = this.spriteTextures[`foe_${def.id}`];
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.1 });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.set(def.w, def.h, 1);
      // Positioned at comfortable eye-level height for easy combat
      const baseY = Math.max(0.75, def.h * 0.52);
      sprite.position.set(rawFoe.x, baseY, rawFoe.z);
      this.worldGroup.add(sprite);

      this.foes.push({
        id: rawFoe.id || `foe_${Math.random().toString(36).slice(2, 7)}`,
        def,
        x: rawFoe.x,
        z: rawFoe.z,
        homeX: rawFoe.x,
        homeZ: rawFoe.z,
        baseY,
        hp: def.hp,
        maxHp: def.hp,
        alive: true,
        hitFlash: 0,
        attackTimer: 0,
        phase: Math.random() * Math.PI * 2,
        sprite,
      });
    }

    // 6. Customized hero 3rd-person 2D pixel billboard sprite
    this.heroSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      transparent: true,
      alphaTest: 0.1,
    }));
    this.heroSprite.scale.set(1.1, 1.65, 1);
    this.applyHeroSize();
    this.heroSprite.visible = true;
    this.worldGroup.add(this.heroSprite);
    this.player.walking = false;
    this.player.walkTime = 0;
    this.refreshHeroSprite();

    // 7. Reset player position & vitals
    const sp = levelData.spawn || { x: 15.5, z: 18.8, yaw: 0 };
    this.player.x = sp.x;
    this.player.z = sp.z;
    this.player.y = 0;
    this.player.vy = 0;
    this.player.yaw = sp.yaw || 0;
    this.player.pitch = 0;
    this.player.grounded = true;
    this.player.hp = this.player.maxHp;
    this.player.mp = this.player.maxMp;
    this.player.stamina = this.player.maxStamina;

    if (levelData.openWorld && !isKitPlay) {
      this.villageSolids = this.solidCircles.slice();
      this.openWorld = new OpenWorld(this, levelData);
      this.openWorld.update(true);
      this.scene.fog.near = 24;
      this.scene.fog.far = 54;
    } else {
      this.scene.fog.near = 22;
      this.scene.fog.far = 52;
    }
    this.initAdventure();
    this.initRonan();
    this.initRealm?.();
    this._updateCamera(0);
    this._drawMinimap();
    this.cb.onHudUpdate?.(this.getHudState());
  }

  _disposeHeroTextures() {
    if (this.heroTextures) {
      for (const views of Object.values(this.heroTextures)) {
        for (const tex of views) tex.dispose();
      }
    }
    this.heroTextures = null;
  }

  applyHeroSize() {
    if (!this.heroSprite) return;
    const s = characterWorldSize(getHero());
    this.heroSize = { w: s.w * (1.1 / (1.72 * CHAR_W / CHAR_H)), h: s.h * (1.65 / 1.72) };
  }

  refreshHeroSprite() {
    this._disposeHeroTextures();
    this.applyHeroSize();
    const config = getHero();
    this.heroConfig = config;
    this.heroTextures = { front: [], back: [], left: [], right: [] };
    for (const view of ["front", "back", "left", "right"]) {
      for (let frame = 0; frame < 3; frame++) {
        const canvas = renderCharacter(config, { view, frame });
        const tex = new THREE.CanvasTexture(canvas);
        tex.magFilter = THREE.LinearFilter;
        tex.minFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
        tex.colorSpace = THREE.SRGBColorSpace;
        this.heroTextures[view].push(tex);
      }
    }
    this._selectHeroView();
    if (this.heroSprite) this.heroSprite.material.needsUpdate = true;
  }


  _animateNpc(npc, t) {
    const map = npc.sprite && npc.sprite.material && npc.sprite.material.map;
    if (!map || !map.image || !npc.look) return;
    const moved = npc._lastX !== undefined && Math.hypot(npc.x - npc._lastX, npc.z - npc._lastZ) > 0.002;
    npc._lastX = npc.x; npc._lastZ = npc.z;
    const phase = npc.phase || 0;
    let pose = "idle";
    if (moved) pose = ["walk1", "walk2", "walk3", "walk4"][Math.floor(t * 7 + phase) % 4];
    const tq = pose === "idle" ? Math.round((t + phase) * 4) / 4 : 0;
    // Show townsfolk and followers from the direction the camera sees them.
    let view = "front";
    if (this.camera && npc.facing !== undefined) {
      const dx = npc.x - this.camera.position.x, dz = npc.z - this.camera.position.z;
      const d = Math.hypot(dx, dz) || 1;
      const fx = Math.sin(npc.facing), fz = Math.cos(npc.facing);
      const away = (fx * dx + fz * dz) / d;
      const lateral = (fx * -dz + fz * dx) / d;
      if (away > 0.45) view = "back";
      else if (away < -0.45) view = "front";
      else view = lateral >= 0 ? "right" : "left";
      // Nearby townspeople turn to greet a player who is not sneaking.
      if (!npc.follow && !moved && Math.hypot(npc.x - this.player.x, npc.z - this.player.z) < 3.2 && !this.player.sneaking) view = "front";
    }
    const key = view + "|" + pose + "|" + tq;
    if (map.userData.poseKey === key) return;
    const mood = npc.moodIndex ?? 1;
    renderCharacter(npc.look, { view, mood, canvas: map.image, pose, time: tq });
    map.userData.poseKey = key;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearFilter;
    map.needsUpdate = true;
  }

  _selectHeroView() {
    if (!this.heroSprite || !this.heroTextures) return;
    // The hero faces into the world, along the direction the player aims.
    const forwardX = -Math.sin(this.player.yaw);
    const forwardZ = -Math.cos(this.player.yaw);
    const toCameraX = this.camera.position.x - this.player.x;
    const toCameraZ = this.camera.position.z - this.player.z;
    const facingCamera = forwardX * toCameraX + forwardZ * toCameraZ;
    let view = facingCamera <= 0 ? "back" : "front";
    const acting = this.heroAction && performance.now() / 1000 - this.heroAction.start < this.heroAction.dur;
    if (this.player.walking && this.player.sideStep && !acting) {
      view = this.player.sideStep < 0 ? "left" : "right";
    }
    let frame = 0;
    if (this.player.walking && this.player.grounded) {
      frame = [1, 0, 2, 0][Math.floor(this.player.walkTime * 9) % 4];
    }
    const tex = this.heroTextures[view][frame];
    if (this.heroSprite.material.map !== tex) {
      this.heroSprite.material.map = tex;
    }
    this.heroView = view;
    this.heroFrame = frame;
    this._paintHeroPose(view, frame, tex);
  }

  // Repaint the active hero texture with the current animation pose.
  // The texture object stays the same, so view/frame checks keep matching.
  _heroPose(frame) {
    const p = this.player;
    const now = performance.now() / 1000;
    const act = this.heroAction;
    if (act && now - act.start < act.dur) {
      const u = (now - act.start) / act.dur;
      const stage = u < 0.34 ? 0 : u < 0.68 ? 1 : 2;
      if (act.kind === "melee") return { pose: ["melee1", "melee2", "melee3"][stage], weapon: act.weapon, dir: act.dir || "overhead", dirSign: act.dirSign == null ? 1 : act.dirSign };
      if (act.kind === "bow") return { pose: stage === 2 ? "bow2" : "bow1", weapon: "bow" };
      if (act.kind === "xbow") return { pose: stage === 0 ? "xbow" : "xbow2", weapon: "crossbow" };
      if (act.kind === "throw") return { pose: stage === 0 ? "throw1" : "throw2", weapon: act.weapon };
      if (act.kind === "cast") return { pose: ["cast1", "cast2", "cast3"][stage], element: act.weapon, weapon: act.weapon };
    }
    if (this.kneeling) return { pose: "kneel" };
    if (!p.grounded) return { pose: "jump" };
    if (this.landTimer > 0) return { pose: "land" };
    if (p.sneaking) {
      if (p.walking) return { pose: ["sneak1", "sneak", "sneak2", "sneak"][Math.floor((p.walkTime || 0) * 6) % 4] };
      return { pose: "sneak" };
    }
    if (p.walking && p.grounded) {
      const step = Math.floor((p.walkTime || 0) * 9) % 4;
      return { pose: ["walk1", "walk2", "walk3", "walk4"][step] };
    }
    return { pose: "idle", time: now };
  }

  _paintHeroPose(view, frame, tex) {
    if (!tex || !this.heroConfig) return;
    const choice = this._heroPose(frame);
    // Idle texture stays stable (saved-hero checks compare it); breathing is a sprite bob below.
    const tq = 0;
    const key = [view, choice.pose, tq, choice.weapon || "", choice.element || "", choice.dir || "", choice.dirSign || 1, JSON.stringify(this.weaponColors || {})].join("|");
    if (tex.userData.poseKey === key) return;
    renderCharacter(this.heroConfig, {
      view, frame, canvas: tex.image, pose: choice.pose, time: tq,
      weapon: choice.weapon || null, element: choice.element || null, colors: this.weaponColors || null,
      dir: choice.dir || "overhead", dirSign: choice.dirSign == null ? 1 : choice.dirSign,
    });
    tex.userData.poseKey = key;
    tex.needsUpdate = true;
    this.heroPose = choice.pose;
    if (this.heroSprite && this.heroSize) {
      const breath = choice.pose === "idle" ? Math.sin(performance.now() / 1000 * 2.2) : 0;
      this.heroSprite.scale.y = this.heroSize.h * (1 + breath * 0.012);
    }
  }

  _makeNameTag(name, mood) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 56;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "rgba(28, 22, 16, 0.85)";
    ctx.fillRect(6, 8, 244, 40);
    ctx.strokeStyle = mood >= 70 ? "#7ee06e" : mood >= 40 ? "#e6c46a" : "#e86e5c";
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 10, 240, 36);
    ctx.font = "700 21px 'Ronan Serif', Cinzel, Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff6de";
    ctx.fillText(name.slice(0, 18), 128, 29);

    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    spr.scale.set(1.75, 0.38, 1);
    return spr;
  }

  refreshNpcSprite(npcId, newMood) {
    const npc = this.npcs.find((n) => n.profile.id === npcId);
    if (!npc || npc.guard) return;
    const canvas = npc.look
      ? renderCharacter(npc.look, { view: "front", mood: moodToIndex(newMood) })
      : createCitizenSpriteCanvas(npc.profile.seed, newMood);
    const newTex = new THREE.CanvasTexture(canvas);
    newTex.magFilter = THREE.LinearFilter;
    newTex.minFilter = THREE.LinearFilter;
    newTex.colorSpace = THREE.SRGBColorSpace;
    npc.sprite.material.map.dispose();
    npc.sprite.material.map = newTex;
    npc.sprite.material.needsUpdate = true;

    // Update name tag border color
    const tagParent = npc.tagSprite.parent || this.worldGroup;
    tagParent.remove(npc.tagSprite);
    npc.tagSprite.material.map.dispose();
    npc.tagSprite.material.dispose();
    npc.tagSprite = this._makeNameTag(npc.profile.name, newMood);
    npc.tagSprite.position.set(npc.x, npc.tagY ?? 1.98, npc.z);
    tagParent.add(npc.tagSprite);

    // Celebratory or fiery pixel sparks!
    this.spawnBurst(npc.x, 1.3, npc.z, newMood >= 70 ? "spark" : "hit", 10, newMood >= 70 ? 0xffeb70 : 0xff7048);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.paused = false;
    this.lastTime = performance.now();
    const loop = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      if (!this.paused) {
        this._tick(dt, now * 0.001);
      }
      if (this.skyDome) {
        this.skyDome.position.copy(this.camera.position);
        this.skyDome.visible = !this.interior;
      }
      updateWorldFx(this);
      this.renderer.render(this.scene, this.camera);
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = null;
  }

  setPaused(flag) {
    this.paused = Boolean(flag);
  }

  // The hero never dies. At 0 HP the hero drops to one knee, nearby foes back off,
  // and after about 4 seconds the hero stands up with 25% HP and a moment of safety.
  beginKneel() {
    if (this.kneeling) return;
    this.kneeling = true;
    this.kneelTimer = 4.0;
    this.foeBackoff = 4.0;
    this.player.hp = 0;
    this.heroAction = null;
    this.cb.onKneel?.(true);
  }

  _updateKneel(dt) {
    this.foeBackoff = Math.max(0, (this.foeBackoff || 0) - dt);
    if (!this.kneeling) return;
    this.kneelTimer -= dt;
    this.player.hp = 0;
    if (this.kneelTimer <= 0) {
      this.kneeling = false;
      this.kneelTimer = 0;
      this.player.hp = Math.max(1, Math.round(this.player.maxHp * 0.25));
      this.player.invulnTimer = Math.max(this.player.invulnTimer || 0, 2.5);
      this.cb.onKneel?.(false);
      this.cb.onProgress?.("recover");
    }
  }

  // The game is third person only. Kept so older callers do nothing harmful.
  toggleCameraMode() {
    this.player.cameraMode = "third";
    if (this.heroSprite) {
      this.heroSprite.visible = true;
    }
    this._updateCamera(0);
    audio.playSfx("camera_flip_whoosh", 0.7);
    this.cb.onHudUpdate?.(this.getHudState());
  }

  jump() {
    if (this.kneeling) return;
    if (!this.player.grounded || this.player.stamina < 8) return;
    this.player.vy = 6.9; // Bouncy, joyful jump!
    this.player.grounded = false;
    this.player.stamina = Math.max(0, this.player.stamina - 8);
    audio.playSfx("jump", 0.8);
    this.spawnBurst(this.player.x, 0.25, this.player.z, "dust", 6, 0xfff0d0);
    this.cb.onHudUpdate?.(this.getHudState());
  }

  _damageFoe(foe, dmg, opts = {}) {
    if (!opts.companion && this.player.sneaking && (opts.sneak ?? (this.updateStealth() === "Hidden"))) {
      dmg *= 2;
      this.cb.onToast?.("2× Sneak Attack!");
      this.alertTime = 2;
      this.stealth = "Detected";
    }
    if (this.hymnTime > 0 && !opts.companion) dmg = Math.round(dmg * 1.4);
    foe.hp -= dmg;
    foe.hitFlash = 0.22;
    foe.sprite.material.color.setHex(0xff8060);
    audio.playSfx("sword_hit", 0.9);
    this.spawnBurst(foe.x, foe.baseY + 0.2, foe.z, "hit", 10, 0xffaa44);

    if (foe.hp <= 0 && foe.alive) {
      foe.alive = false;
      this.worldGroup.remove(foe.sprite);
      this.spawnBurst(foe.x, foe.baseY + 0.3, foe.z, "hit", 16, 0xffdc55);
      audio.playSfx("coin", 0.85);

      const st = getPlayerState(this.isKitPlay);
      const prevLevel = st.level;
      const killReward = this.openWorld && !this.isKitPlay && this.scaledKillRewards ? this.scaledKillRewards(foe) : { xp: foe.def.xp, coins: foe.def.coins };
      st.xp = safeInt(st.xp + killReward.xp);
      st.coins = safeInt(st.coins + killReward.coins);
      st.foesDefeated = safeInt(st.foesDefeated + 1);
      // Mark any active clear_pests quest ready!
      for (const npc of this.npcs) {
        if (npc.profile.favor.kind === "clear_pests" && st.quests[npc.profile.id] === "active") {
          st.quests[npc.profile.id] = "ready";
        }
      }
      if (this.openWorld) this.openWorld.defeated.add(foe.id);
      const saved = savePlayerState(st, this.isKitPlay);
      this.cb.onProgress?.("combat");
      if (saved.level > prevLevel) {
        audio.playSfx("level_up_fanfare", 0.9);
        this.cb.onToast?.(`Level ${saved.level}! +${killReward.xp} XP, +${killReward.coins} coins`);
      } else {
        this.cb.onToast?.(`Defeated ${foe.def.label}! +${killReward.xp} XP, +${killReward.coins} coins`);
      }
      this.onFoeDefeatedForQuests?.();
    }
  }

  spawnBurst(x, y, z, kind = "spark", count = 8, lightHex = 0xffe070) {
    const tex = comicTexture(kind === "dust" ? "puff" : kind === "hit" ? "chip" : "spark");
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({ map: tex, color: kind === "dust" ? 0xb9aa8d : lightHex, transparent: true, opacity: 1, depthWrite: false });
      const spr = new THREE.Sprite(mat);
      const sc = kind === "hit" ? 0.14 : kind === "dust" ? 0.12 : 0.11;
      spr.scale.set(sc, sc, 1);
      spr.position.set(x, y, z);
      this.worldGroup.add(spr);
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.8;
      this.particles.push({
        sprite: spr,
        vx: Math.cos(ang) * spd,
        vy: 1.5 + Math.random() * 2.5,
        vz: Math.sin(ang) * spd,
        fxBase: sc,
        life: 0.42 + Math.random() * 0.25,
        maxLife: 0.65,
      });
    }
    // Reuse one light to keep rendering stable on phones.
    this._flash(x, y, z, lightHex);
  }

  _wallAt(x, z) {
    if (this.interior) return this.interior.isWall(Math.floor(x), Math.floor(z));
    if (this.openWorld) {
      const w = this.openWorld.tile(x, z).wall;
      return Boolean(w && w !== "door");
    }
    const size = this.level?.size || GRID_SIZE;
    if (x < 0 || z < 0 || x >= size || z >= size) return true;
    const w = this.level.walls[Math.floor(z)]?.[Math.floor(x)];
    return Boolean(w && w !== "door");
  }

  _groundAt(x, z) {
    if (this.interior) return this.interior.floor;
    if (this.openWorld) return this.openWorld.tile(x, z).ground;
    const gx = clamp(Math.floor(x), 0, GRID_SIZE - 1);
    const gz = clamp(Math.floor(z), 0, GRID_SIZE - 1);
    return this.level?.ground[gz]?.[gx] || "grass";
  }

  _isSolidAt(x, z) {
    return this._circleBlocked(x, z, ACTOR_RADIUS);
  }

  _doorPreferred() {
    const d = this.nearDoor;
    if (!d) return false;
    const spot = d.exit ? this.interior?.exitSpot : d.building?.approach;
    if (!spot || !this.nearestNpc) return true;
    const dd = Math.hypot(this.player.x - spot.x, this.player.z - spot.z);
    const dn = Math.hypot(this.player.x - this.nearestNpc.x, this.player.z - this.nearestNpc.z);
    return dd <= dn + 0.6;
  }

  _tick(dt, t) {
    this._updateKneel?.(dt);
    // 1. Movement input (keyboard + touch joystick)
    let moveFwd = 0;
    let moveRight = 0;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) moveFwd += 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) moveFwd -= 1;
    if (this.keys.has("KeyD")) moveRight += 1;
    if (this.keys.has("KeyA")) moveRight -= 1;
    if (this.keys.has("ArrowLeft") || this.keys.has("KeyQ")) this.player.yaw += 2.2 * dt;
    if (this.keys.has("ArrowRight")) this.player.yaw -= 2.2 * dt;

    moveFwd -= this.joy.y;
    moveRight += this.joy.x;
    if (this.kneeling) { moveFwd = 0; moveRight = 0; }

    const mag = Math.hypot(moveFwd, moveRight);
    if (mag > 1) {
      moveFwd /= mag;
      moveRight /= mag;
    }

    const speed = this.player.sneaking ? 2.6 : 5.4;
    const sinY = Math.sin(this.player.yaw);
    const cosY = Math.cos(this.player.yaw);
    const vx = (-sinY * moveFwd + cosY * moveRight) * speed;
    const vz = (-cosY * moveFwd - sinY * moveRight) * speed;

    const beforeX = this.player.x;
    const beforeZ = this.player.z;
    const moved = this._slideMove(this.player.x, this.player.z, vx * dt, vz * dt, ACTOR_RADIUS, this.player.y || 0);
    this.player.x = moved.x;
    this.player.z = moved.z;
    this.player.walking = Math.hypot(this.player.x - beforeX, this.player.z - beforeZ) > 0.0001;
    this.player.sideStep = this.player.walking && Math.abs(moveRight) > Math.abs(moveFwd) * 1.2 ? Math.sign(moveRight) : 0;
    this.player.walkTime = this.player.walking ? (this.player.walkTime || 0) + dt : 0;

    // Footsteps
    if (mag > 0.2 && this.player.grounded) {
      this.player.stepTimer -= dt;
      if (this.player.stepTimer <= 0) {
        this.player.stepTimer = this.player.sneaking ? 0.7 : 0.38;
        const tile = this._groundAt(this.player.x, this.player.z);
        audio.playSfx(tile === "cobble" ? "footstep_stone" : "footstep_dirt", this.player.sneaking ? 0.08 : 0.35);
      }
    }

    // 2. Vertical Jump Physics
    // Low fences, crates, and barrels can be stood on after a jump; walking off them drops down.
    const support = this._supportHeight(this.player.x, this.player.z, ACTOR_RADIUS);
    if (this.player.grounded && this.player.y > support + 0.02) {
      this.player.grounded = false;
      this.player.vy = Math.min(this.player.vy, 0);
    }
    if (!this.player.grounded || this.player.vy !== 0) {
      const prevY = this.player.y;
      this.player.vy -= 18.5 * dt;
      this.player.y += this.player.vy * dt;
      const floor = this.player.vy <= 0 && prevY >= support - 0.04 ? support : 0;
      if (this.player.y <= floor) {
        this.player.y = floor;
        this.player.vy = 0;
        this.player.grounded = true;
        this.landTimer = 0.22;
        audio.playSfx("land", 0.5);
        this.spawnBurst(this.player.x, 0.15, this.player.z, "dust", 4, 0xfff0d0);
      }
    }

    // 3. Regen stamina, magic, and shrine healing
    this.player.stamina = Math.min(this.player.maxStamina, this.player.stamina + 16 * dt);
    this.player.mp = Math.min(this.player.maxMp, this.player.mp + 7.5 * dt);
    this.player.attackCooldown = Math.max(0, this.player.attackCooldown - dt);
    this.landTimer = Math.max(0, (this.landTimer || 0) - dt);
    this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);

    // Check Pilgrim's Shrine healing & quest landmarks (pond/well/shrine)
    this.shrineHealTimer -= dt;
    for (const pr of this.props) {
      const d = Math.hypot(this.player.x - pr.x, this.player.z - pr.z);
      if (pr.def.heals && d < 2.6 && this.shrineHealTimer <= 0 && (this.player.hp < 100 || this.player.mp < 100)) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 25);
        this.player.mp = Math.min(this.player.maxMp, this.player.mp + 25);
        this.shrineHealTimer = 2.0;
        audio.playSfx("fairy_refill_chime", 0.65);
        this.spawnBurst(pr.x, 1.5, pr.z, "spark", 8, 0xffe478);
        this.cb.onToast?.("Pilgrim's Shrine restores your strength!");
      }
      if ((pr.type === "well" || pr.type === "shrine") && d < 2.8) {
        this._markQuestKindReady("heirloom");
      }
    }
    // Pond landmark for lost_pet favor
    const here = this._groundAt(this.player.x, this.player.z);
    if (here === "sand" || here === "water") {
      this._markQuestKindReady("lost_pet");
    }

    // 4. Animate NPCs & find nearest talkable NPC
    let closest = null;
    let closestDist = 3.2;
    let closestScore = Infinity;
    for (const npc of this.npcs) {
      npc.sprite.position.y = npc.baseY + Math.sin(t * 2.2 + npc.phase) * 0.04;
      this._animateNpc(npc, t);
      const d = Math.hypot(npc.x - this.player.x, npc.z - this.player.z);
      // Followers in a wide formation remain available to talk to.
      const score = npc.follow ? (d <= 10 ? Math.max(d, 2.9) : Infinity) : d;
      if ((d < 3.2 || (npc.follow && d <= 10)) && score < (closest ? closestScore : Infinity)) {
        closestDist = d;
        closestScore = score;
        closest = npc;
      }
    }
    if (closest !== this.nearestNpc) {
      this.nearestNpc = closest;
      this.cb.onNearestNpc?.(closest);
    }

    // 5. Update Eye-Level Foes
    let nearFoe = false;
    for (const foe of this.foes) {
      if (!foe.alive) continue;
      if (foe.hitFlash > 0) {
        foe.hitFlash -= dt;
        if (foe.hitFlash <= 0) foe.sprite.material.color.setHex(0xffffff);
      }
      const dx = this.player.x - foe.x;
      const dz = this.player.z - foe.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 10) nearFoe = true;

      if (this.foeBackoff > 0 && Math.hypot(foe.x - this.player.x, foe.z - this.player.z) < 9) {
        // The hero is catching their breath: nearby foes stop attacking and back off.
        const bx = foe.x - this.player.x, bz = foe.z - this.player.z;
        const bd = Math.hypot(bx, bz) || 1;
        if (bd < 6.5) {
          const step = foe.def.speed * dt * 0.9;
          const bm = this._slideMove(foe.x, foe.z, (bx / bd) * step, (bz / bd) * step, ACTOR_RADIUS);
          foe.x = bm.x;
          foe.z = bm.z;
        }
      } else if (foe.stun > 0) {
        // Stunned foes cannot move or attack.
      } else if (foe.chunk && Math.hypot(foe.x - foe.homeX, foe.z - foe.homeZ) > 14) {
        const hx = foe.homeX - foe.x, hz = foe.homeZ - foe.z;
        const hd = Math.hypot(hx, hz);
        foe.x += hx / hd * foe.def.speed * dt;
        foe.z += hz / hd * foe.def.speed * dt;
      } else if (dist < (this.player.sneaking ? 4.5 : 8.5) && dist > 1.25) {
        const step = foe.def.speed * dt * (foe.slow > 0 ? 0.4 : 1);
        const nxF = foe.x + (dx / dist) * step;
        const nzF = foe.z + (dz / dist) * step;
        const fm = this._slideMove(foe.x, foe.z, nxF - foe.x, nzF - foe.z, ACTOR_RADIUS);
        foe.x = fm.x;
        foe.z = fm.z;
      } else if (dist <= 1.35) {
        foe.attackTimer -= dt;
        if (foe.attackTimer <= 0 && this.player.invulnTimer <= 0 && !(foe.stun > 0)) {
          foe.attackTimer = 1.35;
          this.player.invulnTimer = 0.65;
          let damage = foe.scaledDmg ?? foe.def.dmg;
          if (this.incomingDamage) damage = this.incomingDamage(damage);
          if (this.player.shieldTime > 0) {
            const absorbed = Math.min(this.player.shieldPower, damage);
            this.player.shieldPower -= absorbed;
            damage -= absorbed;
            this._burst(this.player.x, this.player.y + 1, this.player.z, 0x65c8ff, 6, 0.18);
            if (this.player.shieldPower <= 0) this._clearShield();
          }
          if (this.kneeling) continue;
          this.player.hp = Math.max(0, this.player.hp - damage);
          if (this.player.hp <= 0) this.beginKneel();
          this.cb.onProgress?.("combat");
          audio.playSfx("bug_hiss", 0.6);
          this.spawnBurst(this.player.x, this.player.y + 1.0, this.player.z, "hit", 5, 0xff6040);
        }
      }
      foe.sprite.position.set(foe.x, foe.baseY + Math.abs(Math.sin(t * 4.2 + foe.phase)) * 0.14, foe.z);
    }

    // 6. Update projectiles, spells, and allies
    this._updateCombat(dt, t);

    // 7. Update Particles & Flash Lights
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vy -= 9.8 * dt;
      pt.sprite.position.x += pt.vx * dt;
      pt.sprite.position.y = Math.max(0.08, pt.sprite.position.y + pt.vy * dt);
      pt.sprite.position.z += pt.vz * dt;
      pt.sprite.material.opacity = clamp(pt.life / pt.maxLife, 0, 1);
      if (pt.life <= 0) {
        this.worldGroup.remove(pt.sprite);
        pt.sprite.material.dispose();
        this.particles.splice(i, 1);
      }
    }
    for (let i = this.flashLights.length - 1; i >= 0; i--) {
      const fl = this.flashLights[i];
      fl.life -= dt;
      fl.light.intensity = Math.max(0, fl.life * 10);
      if (fl.life <= 0) {
        this.worldGroup.remove(fl.light);
        this.flashLights.splice(i, 1);
      }
    }

    // 8. Music Zone Check
    this.musicCheckTimer -= dt;
    if (this.musicCheckTimer <= 0) {
      this.musicCheckTimer = 1.2;
      if (nearFoe) {
        audio.playMusic("combat");
      } else if (
        this.level?.tavernCenter &&
        Math.hypot(this.player.x - this.level.tavernCenter.x, this.player.z - this.level.tavernCenter.z) < 5.5
      ) {
        audio.playMusic("tavern");
      } else if (
        this.level?.townBounds &&
        this.player.x >= this.level.townBounds.x0 &&
        this.player.x <= this.level.townBounds.x1 &&
        this.player.z >= this.level.townBounds.z0 &&
        this.player.z <= this.level.townBounds.z1
      ) {
        audio.playMusic("town_day");
      } else {
        audio.playMusic("overworld");
      }
    }

    if (this.openWorld) {
      this.openWorld.update(false);
      this.openWorld.pump();
      for (const c of this.openWorld.chunks.values()) {
        for (const l of c.data.landmarks) {
          if (Math.hypot(l.x - this.player.x, l.z - this.player.z) < 3.5) {
            const st = getPlayerState(false);
            st.discovered ||= [];
            if (!st.discovered.includes(l.id)) {
              st.discovered.push(l.id);
              st.coins = safeInt(st.coins + l.coins);
              st.xp = safeInt(st.xp + l.xp);
              savePlayerState(st, false);
              audio.playSfx("level_up_fanfare", 0.7);
              this._burst(l.x, 1.3, l.z, 0xffdf70, 18, 0.25);
              this.cb.onToast?.("Discovered " + l.name + "! +" + l.coins + " coins, +" + l.xp + " XP");
              this.cb.onProgress?.("discovery");
            }
          }
        }
      }
    }
    this._updateAdventure?.(dt, t);
    this.updateRonan?.();
    this.updateRealm?.(dt);
    this._updateCamera(t);
    this._mapTimer = (this._mapTimer || 0) - dt;
    if (this._mapTimer <= 0) {
      this._mapTimer = 0.1;
      this._drawMinimap();
    }
    this.cb.onHudUpdate?.(this.getHudState());
    this.cb.onTick?.(dt);
  }

  _markQuestKindReady(kind) {
    const st = getPlayerState(this.isKitPlay);
    let changed = false;
    for (const npc of this.npcs) {
      if (npc.profile.favor.kind === kind && st.quests[npc.profile.id] === "active") {
        st.quests[npc.profile.id] = "ready";
        changed = true;
        this.cb.onToast?.(`Favor ready! Return to ${npc.profile.name}.`);
      }
    }
    if (changed) savePlayerState(st, this.isKitPlay);
  }

  // Over-the-shoulder third-person camera. The camera looks along the hero's aim (yaw and pitch),
  // so the crosshair at screen center is exactly the camera's forward ray. The camera sits to the
  // hero's right, which puts the hero slightly left of center and keeps the crosshair view clear.
  _updateCamera(t) {
    const p = this.player;
    p.cameraMode = "third";
    const kneel = Boolean(this.kneeling);
    const crouch = p.sneaking ? 0.72 : kneel ? 0.8 : 1;
    if (this.heroSprite) {
      const hs = this.heroSize || { w: 1.1, h: 1.65 };
      this.heroSprite.scale.set(hs.w, hs.h * crouch, 1);
      this.heroSprite.position.set(p.x, p.y + (hs.h / 2) * crouch, p.z);
      this.heroSprite.visible = true;
    }
    const yaw = p.yaw, pitch = p.pitch || 0;
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const fx = -Math.sin(yaw) * cp, fy = sp, fz = -Math.cos(yaw) * cp;
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const indoor = Boolean(this.interior);
    const dist = indoor ? 2.45 : 3.7;
    // Scale the shoulder offset with the screen aspect so portrait phones keep the hero on screen,
    // slightly left of center, with the crosshair view clear.
    const aspect = this.camera.aspect || 1;
    let shoulder = (indoor ? 0.60 : 0.72) * Math.max(0.3, Math.min(1, aspect / 1.35));
    const pivotY = p.y + (p.sneaking ? (indoor ? 1.1 : 1.2) : kneel ? (indoor ? 0.95 : 1.05) : (indoor ? 1.22 : 1.52));
    const lift = indoor ? 0.02 : 0.22;
    this._prepareCameraCollision(dist + 1.2);
    const camBlocked = this._cameraBlocked;

    // The shoulder itself must not cross a wall beside the hero.
    if (this._cameraInterior !== this.interior) {
      this._camDist = undefined;
      this._cameraInterior = this.interior;
    }
    let safeShoulder = 0;
    const sideSteps = Math.max(1, Math.ceil(shoulder / 0.08));
    for (let i = 1; i <= sideSteps; i++) {
      const q = shoulder * i / sideSteps;
      if (camBlocked(p.x + rx * q, Math.max(0.3, pivotY + lift), p.z + rz * q)) break;
      safeShoulder = q;
    }
    shoulder = safeShoulder;
    const ax = p.x + rx * shoulder, az = p.z + rz * shoulder;
    const at = (d) => [ax - fx * d, Math.max(0.3, indoor ? Math.min(2.22, pivotY - fy * d + lift) : pivotY - fy * d + lift), az - fz * d];

    let use = dist;
    const steps = Math.ceil(dist / 0.1);
    let previous = 0;
    for (let i = 1; i <= steps; i++) {
      const d = Math.min(dist, i * 0.1);
      if (camBlocked(...at(d))) {
        // Refine the contact, then leave a little clearance before the surface.
        let lo = previous, hi = d;
        for (let k = 0; k < 4; k++) {
          const mid = (lo + hi) / 2;
          if (camBlocked(...at(mid))) hi = mid; else lo = mid;
        }
        use = Math.max(0, lo - 0.03);
        break;
      }
      previous = d;
    }
    // Ease back out smoothly after a wall, snap in quickly.
    const safe = use;
    const prev = this._camDist ?? use;
    use = use < prev ? use : prev + (use - prev) * 0.12;
    use = Math.min(use, safe);
    // If the starting point itself is beside a wall, keep the camera on the hero's side.
    const [cx, cy, cz] = use > 0 ? at(use) :
      (camBlocked(p.x, pivotY + lift, p.z) ? [p.x, Math.max(0.3, pivotY), p.z] : at(0));
    this._camDist = use;
    this.camera.position.set(cx, cy, cz);
    this.camera.rotation.order = "YXZ";
    this.camera.rotation.y = yaw;
    // Slight downward bias so the level crosshair rests on enemy bodies (short foes like slimes)
    // instead of floating above them; the aim ray follows the camera, so shots match the crosshair.
    this.camera.rotation.x = pitch - 0.10;
    this.camera.rotation.z = 0;
    // When a wall or doorway squeezes the camera up against the hero, fade the hero sprite
    // so it does not fill the screen; it fades back in as the camera pulls out.
    if (this.heroSprite) {
      const cd = Math.hypot(cx - p.x, cz - p.z);
      const op = cd >= 1.9 ? 1 : Math.max(0.18, (cd - 0.35) / 1.55);
      this.heroSprite.material.opacity = op;
      // Very close: hide the hero entirely so the room stays readable.
      if (cd < 1.15) this.heroSprite.visible = false;
    }
    this._finishCameraCutaway();
    this._selectHeroView();
  }

  _drawMinimap() {
    if (!this.minimapCanvas || !this.level) return;
    if (this.interior) {
      this.drawInteriorMinimap();
      return;
    }
    if (this.openWorld) {
      this._drawOpenMinimap();
      return;
    }
    const ctx = this.minimapCanvas.getContext("2d");
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    const size = this.level.size || GRID_SIZE;
    const cell = w / size;
    ctx.clearRect(0, 0, w, h);

    for (let z = 0; z < size; z++) {
      for (let x = 0; x < size; x++) {
        const wall = this.level.walls[z]?.[x];
        const g = this.level.ground[z]?.[x] || "grass";
        const def = BLOCK_MAP[wall || g] || BLOCK_MAP.grass;
        ctx.fillStyle = wall ? "#5c4230" : def.color;
        ctx.fillRect(x * cell, z * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }
    // NPC dots (gold)
    ctx.fillStyle = "#ffe066";
    for (const n of this.npcs) {
      ctx.fillRect(n.x * cell - 2, n.z * cell - 2, 4, 4);
    }
    // Foe dots (crimson)
    ctx.fillStyle = "#ff4d4d";
    for (const f of this.foes) {
      if (!f.alive) continue;
      ctx.fillRect(f.x * cell - 2, f.z * cell - 2, 4, 4);
    }
    // Player arrow (bright white)
    const px = this.player.x * cell;
    const pz = this.player.z * cell;
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-this.player.yaw);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(4, 4);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawOpenMinimap() {
    const ctx = this.minimapCanvas.getContext("2d");
    const w = this.minimapCanvas.width, h = this.minimapCanvas.height;
    const tiles = 48, cell = w / tiles;
    const left = this.player.x - tiles / 2, top = this.player.z - tiles / 2;
    ctx.clearRect(0, 0, w, h);
    for (let z = Math.floor(top); z <= Math.floor(top + tiles); z++) {
      for (let x = Math.floor(left); x <= Math.floor(left + tiles); x++) {
        const t = this.openWorld.tile(x, z);
        const def = BLOCK_MAP[t.wall || t.ground] || BLOCK_MAP.grass;
        ctx.fillStyle = t.wall ? (t.wall === "timber" ? "#795638" : "#6d5140") : def.color;
        ctx.fillRect((x-left)*cell, (z-top)*cell, cell+0.4, cell+0.4);
      }
    }
    const dot = (x,z,color,r=2) => {
      const px=(x-left)*cell, pz=(z-top)*cell;
      if(px<0 || pz<0 || px>w || pz>h)return;
      ctx.fillStyle=color;
      ctx.fillRect(px-r,pz-r,r*2,r*2);
    };
    for(const c of this.openWorld.chunks.values()) {
      for(const l of c.data.landmarks) dot(l.x,l.z,l.type==="shrine"?"#ffffff":"#c58cff",2.5);
    }
    for(const n of this.npcs)dot(n.x,n.z,"#ffe066");
    for(const b of this.allBuildings?.() || []) dot(b.door.x+0.5,b.door.z+0.5,"#ffb347",1.6);
    for(const m of this.contractMarkers?.() || []) {
      const px=(m.x-left)*cell, pz=(m.z-top)*cell;
      const qx=Math.max(4,Math.min(w-4,px)), qz=Math.max(4,Math.min(h-4,pz));
      ctx.fillStyle=m.ready?"#7dff7d":"#ff9d2e";
      ctx.beginPath();ctx.moveTo(qx,qz-5);ctx.lineTo(qx+5,qz);ctx.lineTo(qx,qz+5);ctx.lineTo(qx-5,qz);ctx.closePath();ctx.fill();
      ctx.strokeStyle="#181410";ctx.lineWidth=1;ctx.stroke();
    }
    for(const f of this.foes)if(f.alive)dot(f.x,f.z,"#ff4d4d");
    for(const al of (this.allies || (this.ally?[this.ally]:[]))) dot(al.x,al.z,"#70e0ff");
    ctx.save();
    ctx.translate(w/2,h/2);
    ctx.rotate(-this.player.yaw);
    ctx.fillStyle="#ffffff";
    ctx.strokeStyle="#181410";
    ctx.lineWidth=1.5;
    ctx.beginPath();
    ctx.moveTo(0,-5);ctx.lineTo(4,4);ctx.lineTo(-4,4);ctx.closePath();
    ctx.fill();ctx.stroke();
    ctx.restore();
    this.minimapCenter={x:this.player.x,z:this.player.z};
  }

  getHudState() {
    const pState = peekPlayerState(this.isKitPlay);
    return {
      hp: safeInt(this.player.hp),
      maxHp: this.player.maxHp,
      mp: safeInt(this.player.mp),
      maxMp: this.player.maxMp,
      stamina: safeInt(this.player.stamina),
      maxStamina: this.player.maxStamina,
      stance: this.player.stance,
      cameraMode: "third",
      coins: pState.coins,
      xp: pState.xp,
      level: pState.level,
      spellswordUnlocked: true,
      loadout: { ...this.loadout },
      hudSlots: [...(this.hudSlots || defaultHudSlots())],
      activeHudSlot: this.activeHudSlot || 0,
      weaponColors: this.weaponColors || {},
      shieldTime: this.player.shieldTime || 0,
      sneaking: Boolean(this.player.sneaking),
    };
  }
}

Object.assign(CasaEngine.prototype, aimMethods, combatMethods, adventureMethods, formationMethods, collisionMethods, ronanMethods, realmEngineMethods);

Object.assign(CasaEngine.prototype, cameraCollisionMethods);
