// A World of Ronan — Infinite Replayability RPG engine methods
// Biome tinting, caves, 5 tracked quests, reputation, court audiences, level scaling,
// difficulty, and Hardcore Survival hunger & thirst.
import * as THREE from "../vendor/three.module.min.js";
import { audio } from "./audio.js";
import { getPlayerState, peekPlayerState, savePlayerState } from "./backstories.js";
import { safeInt, clamp, mulberry32 } from "./utils.js";
import {
  BIOMES, BIOME_BY_ID, biomeAt, caveForChunk, carveCave, difficultyInfo, levelOf,
  foeHpScale, foeDmgScale, xpScale, scaledReward, QUEST_BY_ID, QUEST_TEMPLATES, QUEST_TIERS,
  QUEST_COLORS, CAVE_ITEMS, MAX_ACTIVE_QUESTS, KING_AUDIENCE_REP, HOUSE_NAME_TO_ID,
} from "./realm.js";

const FOODS = {
  "Honey Bread": { hunger: 35 },
  "Trail Rations": { hunger: 55 },
  "Healing Tonic": { thirst: 25 },
  "Fresh Water": { thirst: 50 },
  "Spring Water Flask": { thirst: 45 },
};
export { FOODS };

function itemCanvas(kind) {
  const c = document.createElement("canvas");
  c.width = 32; c.height = 32;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.lineWidth = 2; g.strokeStyle = "#1a120b";
  if (kind === "key") {
    g.fillStyle = "#d9a12b";
    g.beginPath(); g.arc(10, 16, 6, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = "#1a120b"; g.beginPath(); g.arc(10, 16, 2, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#d9a12b"; g.fillRect(15, 14, 14, 4); g.fillRect(24, 18, 3, 5); g.fillRect(19, 18, 3, 4);
    g.strokeRect(15, 14, 14, 4);
  } else if (kind === "necklace") {
    g.strokeStyle = "#e8ecf0"; g.lineWidth = 3;
    g.beginPath(); g.arc(16, 12, 9, 0.2, Math.PI - 0.2); g.stroke();
    g.fillStyle = "#4fd2ff"; g.beginPath(); g.moveTo(16, 19); g.lineTo(21, 25); g.lineTo(16, 30); g.lineTo(11, 25); g.closePath(); g.fill();
    g.strokeStyle = "#1a120b"; g.lineWidth = 1.5; g.stroke();
  } else if (kind === "sword") {
    g.strokeStyle = "#e8ecf0"; g.lineWidth = 4;
    g.beginPath(); g.moveTo(7, 26); g.lineTo(25, 6); g.stroke();
    g.strokeStyle = "#d9a12b"; g.lineWidth = 3;
    g.beginPath(); g.moveTo(6, 19); g.lineTo(13, 26); g.stroke();
    g.strokeStyle = "#6e4526"; g.lineWidth = 3;
    g.beginPath(); g.moveTo(8, 25); g.lineTo(4, 29); g.stroke();
  } else if (kind === "scepter") {
    g.strokeStyle = "#d9a12b"; g.lineWidth = 4;
    g.beginPath(); g.moveTo(8, 28); g.lineTo(22, 10); g.stroke();
    g.fillStyle = "#b07aff"; g.beginPath(); g.arc(23, 8, 5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#1a120b"; g.lineWidth = 1.5; g.stroke();
  } else if (kind === "crystal") {
    g.fillStyle = "#b07aff"; g.beginPath(); g.moveTo(16, 3); g.lineTo(25, 14); g.lineTo(16, 29); g.lineTo(7, 14); g.closePath(); g.fill(); g.stroke();
  } else {
    g.fillStyle = "#c8a24a"; g.fillRect(8, 8, 16, 16); g.strokeRect(8, 8, 16, 16);
    g.fillStyle = "#6e4526"; g.fillRect(12, 12, 8, 8);
  }
  return c;
}

export const realmEngineMethods = {
  // ------------------------------------------------------------ setup
  initRealm() {
    this.realmItems = [];
    this.realmItemGroup = null;
    this.realmCaveChunks = new Set();
    if (!this.openWorld || this.isKitPlay) return;
    this.openWorld.realm = this;
    this.realmItemGroup = new THREE.Group();
    this.worldGroup.add(this.realmItemGroup);
    this.realmTextures = {};
    // Tint already-loaded chunks and rescale already-spawned foes.
    for (const c of this.openWorld.chunks.values()) this.tintChunk(c);
    this.rescaleFoes();
    this.syncQuestItems();
  },

  realmState() {
    const st = getPlayerState(this.isKitPlay);
    return this._realmOf(st), st;
  },

  _realmOf(st) {
    if (!st.realm || typeof st.realm !== "object") st.realm = {};
    const r = st.realm;
    if (!Number.isFinite(Number(r.reputation))) r.reputation = 0;
    r.reputation = clamp(safeInt(r.reputation), -100, 100);
    r.difficulty = clamp(safeInt(r.difficulty) || 3, 1, 5);
    if (!Array.isArray(r.quests)) r.quests = [];
    if (!Array.isArray(r.done)) r.done = [];
    r.quests = r.quests.filter((q) => q && QUEST_BY_ID[q.id]).slice(0, MAX_ACTIVE_QUESTS);
    if (!Number.isFinite(Number(r.hunger))) r.hunger = 100;
    if (!Number.isFinite(Number(r.thirst))) r.thirst = 100;
    r.hunger = clamp(Number(r.hunger), 0, 100);
    r.thirst = clamp(Number(r.thirst), 0, 100);
    if (!Array.isArray(r.biomesSeen)) r.biomesSeen = [];
    return r;
  },

  realm() {
    return this._realmOf(peekPlayerState(this.isKitPlay));
  },

  difficulty() {
    return difficultyInfo(this.realm().difficulty);
  },

  setDifficulty(id) {
    const st = this.realmState();
    st.realm.difficulty = clamp(safeInt(id) || 3, 1, 5);
    savePlayerState(st, this.isKitPlay);
    this.rescaleFoes(true);
    this.cb.onProgress?.("difficulty");
    return difficultyInfo(st.realm.difficulty);
  },

  reputation() {
    return this.realm().reputation;
  },

  addReputation(delta, why = "") {
    if (!this.openWorld || this.isKitPlay) return this.reputation();
    const st = this.realmState();
    const before = st.realm.reputation;
    st.realm.reputation = clamp(safeInt(before + delta), -100, 100);
    savePlayerState(st, this.isKitPlay);
    if (before < KING_AUDIENCE_REP && st.realm.reputation >= KING_AUDIENCE_REP) {
      this.cb.onToast?.("Reputation " + st.realm.reputation + "! The Kings of Ronan will now grant you an audience.");
    } else if (delta && why) {
      this.cb.onToast?.("Reputation " + (delta > 0 ? "+" : "") + delta + " (" + why + "): " + st.realm.reputation);
    }
    return st.realm.reputation;
  },

  currentBiome() {
    if (!this.openWorld) return BIOMES[0];
    const p = this.interior && this.exteriorReturn ? this.exteriorReturn : this.player;
    return biomeAt(this.openWorld.seed, p.x, p.z);
  },

  // ------------------------------------------------------------ caves
  caveFor(cx, cz) {
    if (!this.openWorld) return null;
    if (cx === 0 && cz === 0) return null;
    return this.openWorld.data(cx, cz).cave || null;
  },

  findCave(id) {
    const m = /^cave_(-?\d+)_(-?\d+)$/.exec(id || "");
    if (!m) return null;
    return this.caveFor(Number(m[1]), Number(m[2]));
  },

  nearestCave(filter = null) {
    if (!this.openWorld) return null;
    const p = this.player;
    const pcx = Math.floor(p.x / 32), pcz = Math.floor(p.z / 32);
    let best = null, bd = Infinity;
    for (let r = 0; r <= 9; r++) {
      for (let cz = pcz - r; cz <= pcz + r; cz++) for (let cx = pcx - r; cx <= pcx + r; cx++) {
        if (Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz)) !== r) continue;
        const cave = this.caveFor(cx, cz);
        if (!cave || (filter && !filter(cave))) continue;
        const d = Math.hypot(cave.x - p.x, cave.z - p.z);
        if (d < bd) { bd = d; best = cave; }
      }
      if (best && r >= 2) break;
    }
    return best;
  },

  sharedCave() {
    // The guaranteed cave just outside the starting town.
    return this.caveFor(1, -1) || this.nearestCave();
  },

  nearestLandmark(type) {
    if (!this.openWorld) return null;
    const p = this.player;
    const pcx = Math.floor(p.x / 32), pcz = Math.floor(p.z / 32);
    let best = null, bd = Infinity;
    for (let r = 1; r <= 8; r++) {
      for (let cz = pcz - r; cz <= pcz + r; cz++) for (let cx = pcx - r; cx <= pcx + r; cx++) {
        if (Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz)) !== r) continue;
        if (cx === 0 && cz === 0) continue;
        const d = this.openWorld.data(cx, cz);
        for (const l of d.landmarks || []) {
          const isTown = l.type === "town" || l.type === "hamlet" || l.type === "camp";
          if (type === "town" ? !isTown : l.type !== type) continue;
          const dist = Math.hypot(l.x - p.x, l.z - p.z);
          if (dist < bd) { bd = dist; best = { ...l, cx, cz }; }
        }
      }
      if (best && r >= 2) break;
    }
    return best;
  },

  // ------------------------------------------------------------ quests
  activeQuests() {
    return this.realm().quests;
  },

  questMarkers() {
    if (!this.openWorld || this.isKitPlay) return [];
    return this.realm().quests.map((q, i) => ({
      n: i + 1, id: q.id, title: q.title, tier: q.tier, x: q.x, z: q.z, ready: q.progress === "ready",
      color: QUEST_COLORS[i % QUEST_COLORS.length], place: q.place,
    }));
  },

  acceptQuest(id) {
    const t = QUEST_BY_ID[id];
    if (!t) return { ok: false, message: "Unknown quest." };
    const st = this.realmState();
    const r = st.realm;
    if (r.quests.some((q) => q.id === id)) return { ok: false, message: "That quest is already active." };
    if (r.quests.length >= MAX_ACTIVE_QUESTS) return { ok: false, message: "You already track 5 quests. Turn one in or drop one first." };
    if (t.tier === "royal" && r.reputation < KING_AUDIENCE_REP) return { ok: false, message: "Royal Quests need +" + KING_AUDIENCE_REP + " Reputation." };
    let target, place;
    if (t.shared) {
      target = this.sharedCave();
      place = target?.name || "the cave outside town";
    } else if (t.place === "cave" || t.kind === "fetch") {
      // Prefer a cave other than the shared one when possible, but any cave works.
      target = this.nearestCave((c) => !c.guaranteed) || this.nearestCave();
      place = target?.name || "a cave";
    } else {
      target = this.nearestLandmark(t.place);
      place = target?.name || "a landmark";
    }
    if (!target) return { ok: false, message: "No place could be found for that quest." };
    const level = levelOf(st);
    const tier = QUEST_TIERS[t.tier];
    const q = {
      id: t.id, tier: t.tier, title: t.title, giver: t.giver, kind: t.kind,
      item: t.item || null, caveId: target.id && String(target.id).startsWith("cave_") ? target.id : null,
      x: target.x, z: target.z, place,
      progress: "active", kills: 0, need: t.count || 0,
      gold: scaledReward(tier.gold, level), xp: scaledReward(tier.xp, level), rep: tier.rep,
    };
    if (q.kind === "fetch" && !q.caveId) q.caveId = target.id;
    r.quests.push(q);
    savePlayerState(st, this.isKitPlay);
    this.syncQuestItems();
    audio.playSfx("ui_click", 0.7);
    this.cb.onProgress?.("quest");
    return { ok: true, message: "Quest accepted: " + t.title + ". Follow marker " + r.quests.length + " on your compass and map." };
  },

  dropQuest(id) {
    const st = this.realmState();
    const i = st.realm.quests.findIndex((q) => q.id === id);
    if (i < 0) return false;
    st.realm.quests.splice(i, 1);
    savePlayerState(st, this.isKitPlay);
    this.syncQuestItems();
    this.cb.onProgress?.("quest");
    return true;
  },

  turnInQuest(id) {
    const st = this.realmState();
    const i = st.realm.quests.findIndex((q) => q.id === id);
    if (i < 0) return { ok: false, message: "That quest is not active." };
    const q = st.realm.quests[i];
    if (q.progress !== "ready") return { ok: false, message: "Finish the objective first." };
    st.realm.quests.splice(i, 1);
    st.realm.done.push({ id: q.id, title: q.title, tier: q.tier });
    const level = levelOf(st);
    const gold = scaledReward(QUEST_TIERS[q.tier].gold, level);
    const xp = scaledReward(QUEST_TIERS[q.tier].xp, level);
    st.coins = safeInt(st.coins + gold);
    st.xp = safeInt(st.xp + xp);
    if (q.item && st.pack) st.pack = st.pack.filter((it) => it.questItem !== q.id);
    const before = st.realm.reputation;
    st.realm.reputation = clamp(safeInt(before + q.rep), -100, 100);
    savePlayerState(st, this.isKitPlay);
    this.syncQuestItems();
    audio.playSfx("level_up_fanfare", 0.8);
    let msg = "Quest complete: " + q.title + "! +" + gold + " gold, +" + xp + " XP, Reputation +" + q.rep + " (" + st.realm.reputation + ").";
    if (before < KING_AUDIENCE_REP && st.realm.reputation >= KING_AUDIENCE_REP) msg += " The Kings will now grant you an audience!";
    this.cb.onToast?.(msg);
    this.cb.onProgress?.("quest");
    return { ok: true, message: msg };
  },

  collectQuestItem(q) {
    const st = this.realmState();
    const cur = st.realm.quests.find((x) => x.id === q.id);
    if (!cur || cur.progress !== "active") return false;
    cur.progress = "ready";
    st.pack ||= [];
    const item = CAVE_ITEMS[cur.item] || { name: "Quest Item" };
    st.pack.push({ name: item.name, value: 1, questItem: cur.id });
    savePlayerState(st, this.isKitPlay);
    audio.playSfx("fairy_refill_chime", 0.7);
    this.cb.onToast?.("Found the " + item.name + "! Turn in \"" + cur.title + "\" from your Quest Journal.");
    this.syncQuestItems();
    this.cb.onProgress?.("quest");
    return true;
  },

  syncQuestItems() {
    if (!this.realmItemGroup || !this.openWorld) return;
    const quests = this.realm().quests.filter((q) => q.kind === "fetch" && q.progress === "active" && q.caveId);
    const want = new Set(quests.map((q) => q.id));
    for (const it of this.realmItems) {
      if (!want.has(it.questId)) {
        this.realmItemGroup.remove(it.sprite);
        it.sprite.material.dispose();
      }
    }
    this.realmItems = this.realmItems.filter((it) => want.has(it.questId));
    for (const q of quests) {
      if (this.realmItems.some((it) => it.questId === q.id)) continue;
      const cave = this.findCave(q.caveId);
      if (!cave) continue;
      const sameCave = quests.filter((o) => o.caveId === q.caveId);
      const slot = Math.max(0, sameCave.findIndex((o) => o.id === q.id));
      const spot = cave.itemSpots[slot % cave.itemSpots.length];
      const kind = q.item || "relic";
      if (!this.realmTextures[kind]) {
        const tex = new THREE.CanvasTexture(itemCanvas(kind));
        tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter;
        tex.colorSpace = THREE.SRGBColorSpace;
        this.realmTextures[kind] = tex;
      }
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.realmTextures[kind], transparent: true, alphaTest: 0.1 }));
      sprite.scale.set(0.7, 0.7, 1);
      sprite.position.set(spot.x, 0.45, spot.z);
      sprite.visible = !this.interior;
      this.realmItemGroup.add(sprite);
      this.realmItems.push({ questId: q.id, x: spot.x, z: spot.z, sprite, kind });
    }
  },

  updateQuests() {
    if (!this.openWorld || this.isKitPlay) return;
    const p = this.player;
    if (!this.interior) {
      for (const it of this.realmItems.slice()) {
        if (Math.hypot(it.x - p.x, it.z - p.z) < 1.5) {
          const q = this.realm().quests.find((x) => x.id === it.questId);
          if (q) this.collectQuestItem(q);
        }
      }
      const quests = this.realm().quests;
      let changed = false;
      let st = null;
      for (const q of quests) {
        if (q.progress !== "active" || q.kind !== "visit") continue;
        if (Math.hypot(q.x - p.x, q.z - p.z) < 4) {
          st ||= this.realmState();
          const cur = st.realm.quests.find((x) => x.id === q.id);
          if (cur) { cur.progress = "ready"; changed = true; this.cb.onToast?.("Objective reached: " + cur.title + "! Turn it in from your Quest Journal."); }
        }
      }
      if (changed) { savePlayerState(st, this.isKitPlay); this.cb.onProgress?.("quest"); }
    }
  },

  onFoeDefeatedForQuests() {
    if (!this.openWorld || this.isKitPlay) return;
    const quests = this.realm().quests.filter((q) => q.kind === "slay" && q.progress === "active");
    if (!quests.length) return;
    const st = this.realmState();
    let changed = false;
    for (const q of st.realm.quests) {
      if (q.kind !== "slay" || q.progress !== "active") continue;
      if (Math.hypot(q.x - this.player.x, q.z - this.player.z) > 40) continue;
      q.kills = (q.kills || 0) + 1;
      changed = true;
      if (q.kills >= q.need) { q.progress = "ready"; this.cb.onToast?.("Objective complete: " + q.title + "! Turn it in from your Quest Journal."); }
    }
    if (changed) savePlayerState(st, this.isKitPlay);
  },

  // ------------------------------------------------------------ court (kings & stewards)
  courtAudience(biomeId = null) {
    const b = biomeId ? BIOME_BY_ID[biomeId] || this.currentBiome() : this.currentBiome();
    const rep = this.reputation();
    const king = rep >= KING_AUDIENCE_REP;
    return {
      biome: b, reputation: rep, kingSpeaks: king,
      speaker: king ? b.king : b.steward,
      title: king ? "Royal Audience" : "Audience with the Steward",
    };
  },

  // ------------------------------------------------------------ scaling
  scaleFoe(foe, force = false) {
    if (!foe || !this.openWorld || this.isKitPlay) return;
    const st = peekPlayerState(false);
    const level = levelOf(st);
    const diff = this._realmOf(st).difficulty;
    const key = level + ":" + diff;
    if (!force && foe.scaleKey === key) return;
    const base = foe.contractTarget ? { hp: 45, dmg: 7, xp: 20, coins: 5 } : foe.def;
    if (foe.baseHp === undefined) {
      foe.baseHp = base.hp; foe.baseDmg = base.dmg;
    }
    const oldMax = foe.maxHp || foe.baseHp;
    const ratio = foe.hp / Math.max(1, oldMax);
    foe.maxHp = Math.max(1, Math.round(foe.baseHp * foeHpScale(level, diff)));
    foe.hp = Math.max(1, Math.round(foe.maxHp * ratio));
    foe.scaledDmg = Math.max(1, foe.baseDmg * foeDmgScale(level));
    foe.scaleKey = key;
  },

  rescaleFoes(force = false) {
    for (const f of this.foes) if (f.alive) this.scaleFoe(f, force);
  },

  incomingDamage(raw) {
    if (!this.openWorld || this.isKitPlay) return raw;
    const st = peekPlayerState(false);
    const level = levelOf(st);
    const diff = difficultyInfo(this._realmOf(st).difficulty);
    return Math.max(1, Math.round(raw * diff.incoming * foeDmgScale(level)));
  },

  scaledKillRewards(foe) {
    const st = peekPlayerState(false);
    const level = levelOf(st);
    return { xp: scaledReward(foe.def.xp, level) * 1 && Math.max(1, safeInt(Math.round(foe.def.xp * xpScale(level)))), coins: foe.def.coins };
  },

  // ------------------------------------------------------------ survival
  survivalActive() {
    return Boolean(this.openWorld && !this.isKitPlay && this.difficulty().survival);
  },

  tickSurvival(dt) {
    if (!this.openWorld || this.isKitPlay) return;
    const diff = this.difficulty();
    const p = this.player;
    // Difficulty regen: Story Mode heals generously, harder modes less.
    this.realmRegenTimer = (this.realmRegenTimer || 0) + dt;
    const r = this.realm();
    const starving = diff.survival && (r.hunger <= 0 || r.thirst <= 0);
    if (diff.regen > 1 && p.hp < p.maxHp && !starving) {
      p.hp = Math.min(p.maxHp, p.hp + (diff.regen - 1) * 2.2 * dt);
    }
    if (starving) {
      // Empty meters slow recovery: drain a little stamina back and stop health recovery.
      p.stamina = Math.max(0, p.stamina - 6 * dt);
    }
    if (!diff.survival) return;
    const moving = p.walking ? 1.35 : 1;
    const st = this.realmState();
    const before = { h: st.realm.hunger, t: st.realm.thirst };
    st.realm.hunger = clamp(st.realm.hunger - dt * 0.22 * moving, 0, 100);
    st.realm.thirst = clamp(st.realm.thirst - dt * 0.3 * moving, 0, 100);
    if (Math.abs(before.h - st.realm.hunger) > 0.5 || Math.abs(before.t - st.realm.thirst) > 0.5 || (before.h > 0) !== (st.realm.hunger > 0)) {
      savePlayerState(st, this.isKitPlay);
    } else {
      // keep cache in sync without frequent writes
      peekPlayerState(false).realm.hunger = st.realm.hunger;
      peekPlayerState(false).realm.thirst = st.realm.thirst;
    }
    this.survivalWarnTimer = (this.survivalWarnTimer || 0) - dt;
    if (this.survivalWarnTimer <= 0) {
      if (st.realm.hunger <= 0 || st.realm.thirst <= 0) {
        this.survivalWarnTimer = 25;
        this.cb.onToast?.(st.realm.hunger <= 0 ? "You are hungry! Eat Honey Bread or Rations to recover." : "You are thirsty! Drink from a well, shop, or tavern.");
      } else if (st.realm.hunger < 20 || st.realm.thirst < 20) {
        this.survivalWarnTimer = 40;
        this.cb.onToast?.(st.realm.hunger < 20 ? "Your hunger is getting low. A snack would help." : "Your thirst is getting low. Find a drink.");
      }
    }
  },

  eatFood(name) {
    const f = FOODS[name];
    if (!f) return { ok: false, message: name + " is not food or drink." };
    const st = this.realmState();
    const pack = st.pack || [];
    const i = pack.findIndex((it) => it.name === name);
    if (i < 0) return { ok: false, message: "You have no " + name + " in your pack." };
    pack.splice(i, 1);
    if (f.hunger) st.realm.hunger = clamp(st.realm.hunger + f.hunger, 0, 100);
    if (f.thirst) st.realm.thirst = clamp(st.realm.thirst + f.thirst, 0, 100);
    savePlayerState(st, this.isKitPlay);
    audio.playSfx("fairy_refill_chime", 0.5);
    this.cb.onProgress?.("survival");
    return { ok: true, message: "You enjoyed the " + name + "." + (f.hunger ? " Hunger restored." : "") + (f.thirst ? " Thirst restored." : "") };
  },

  buyAndEat(name, price, kind) {
    const st = this.realmState();
    if (st.coins < price) return { ok: false, message: "You need " + price + " coins for " + name + "." };
    st.coins = safeInt(st.coins - price);
    if (kind === "drink") st.realm.thirst = clamp(st.realm.thirst + 50, 0, 100);
    else st.realm.hunger = clamp(st.realm.hunger + 45, 0, 100);
    savePlayerState(st, this.isKitPlay);
    audio.playSfx("coin", 0.7);
    this.cb.onProgress?.("survival");
    return { ok: true, message: "You enjoyed " + name + ". " + (kind === "drink" ? "Thirst" : "Hunger") + " restored!" };
  },

  drinkFromWell() {
    const st = this.realmState();
    st.realm.thirst = clamp(st.realm.thirst + 60, 0, 100);
    savePlayerState(st, this.isKitPlay);
    audio.playSfx("fairy_refill_chime", 0.5);
    this.cb.onProgress?.("survival");
    return { ok: true, message: "You drink cool, fresh water from the well. Thirst restored!" };
  },

  nearWell() {
    if (this.interior) {
      return this.interior.type === "tavern" ? null : null;
    }
    const p = this.player;
    return this.props.find((pr) => pr.type === "well" && Math.hypot(pr.x - p.x, pr.z - p.z) < 2.8) || null;
  },

  restSurvival() {
    const st = this.realmState();
    st.realm.hunger = 100; st.realm.thirst = 100;
    savePlayerState(st, this.isKitPlay);
  },

  // ------------------------------------------------------------ visuals
  tintChunk(chunk) {
    if (!this.openWorld || !chunk || chunk.realmTinted) return;
    const seed = this.openWorld.seed;
    const b = biomeAt(seed, chunk.cx * 32 + 16, chunk.cz * 32 + 16);
    chunk.biome = b.id;
    chunk.realmTinted = true;
    if (b.id === "crown") return;
    this.biomeMaterials ||= {};
    for (const mesh of chunk.group.children) {
      if (!mesh.isMesh) continue;
      const type = Object.keys(this.openWorld.materials).find((k) => this.openWorld.materials[k] === mesh.material);
      if (!type || !["grass", "meadow", "dirt"].includes(type)) continue;
      const key = b.id + ":" + type;
      if (!this.biomeMaterials[key]) {
        const m = mesh.material.clone();
        m.color = new THREE.Color(b.ground);
        this.biomeMaterials[key] = m;
      }
      mesh.material = this.biomeMaterials[key];
    }
  },

  // ------------------------------------------------------------ per-frame
  updateRealm(dt) {
    if (!this.openWorld || this.isKitPlay) return;
    for (const c of this.openWorld.chunks.values()) if (!c.realmTinted) this.tintChunk(c);
    this._realmScaleTimer = (this._realmScaleTimer || 0) + dt;
    if (this._realmScaleTimer > 0.5) { this._realmScaleTimer = 0; this.rescaleFoes(); }
    this.updateQuests();
    this.tickSurvival(dt);
    if (this.realmItemGroup) this.realmItemGroup.visible = !this.interior;
    // Track visited biomes
    this._biomeTimer = (this._biomeTimer || 0) - dt;
    if (this._biomeTimer <= 0) {
      this._biomeTimer = 1;
      const b = this.currentBiome();
      const r = this.realm();
      if (!r.biomesSeen.includes(b.id)) {
        const st = this.realmState();
        st.realm.biomesSeen.push(b.id);
        savePlayerState(st, this.isKitPlay);
        if (b.id !== "crown" || r.biomesSeen.length > 1) this.cb.onToast?.("Entering " + b.biome + " · " + b.seat + " (" + b.realm + ")");
      }
    }
  },

  serializeRealm() {
    const r = this.realm();
    return { reputation: r.reputation, difficulty: r.difficulty };
  },
};
void mulberry32;
void caveForChunk;
void carveCave;
void HOUSE_NAME_TO_ID;
