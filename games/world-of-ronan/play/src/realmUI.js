// A World of Ronan — Infinite Replayability RPG interface
// Top compass, full world map, quest journal, royal court, difficulty, survival meters, character slots.
import { audio } from "./audio.js";
import { getPlayerState, savePlayerState, getAllMoods, replaceMainState, freshPlayerState } from "./backstories.js";
import { getHero, saveHero, sanitizeHero } from "./hero.js";
import { storageGet, safeInt, safeText, clamp } from "./utils.js";
import { cleanSeed, DEFAULT_SEED } from "./openworld.js";
import { SAVE_KEY } from "./adventureUI.js";
import {
  BIOMES, biomeAt, drawSymbol, drawQuestMarker, DIFFICULTIES, difficultyInfo, QUEST_TEMPLATES, QUEST_TIERS,
  QUEST_COLORS, CAVE_ITEMS, MAX_ACTIVE_QUESTS, KING_AUDIENCE_REP, FACTIONS, levelOf,
} from "./realm.js";
import { FOODS } from "./realmEngine.js";

export const SLOTS_KEY = "casa_remake_slots_v1";
export const ACTIVE_SLOT_KEY = "casa_remake_active_slot_v1";
export const SLOT_COUNT = 5;

const $ = (id) => document.getElementById(id);
function el(tag, cls = "", text = "", id = "") {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== "") e.textContent = safeText(text);
  if (id) e.id = id;
  return e;
}
function button(text, cls, fn, id = "") {
  const b = el("button", cls, text, id);
  b.type = "button";
  b.addEventListener("click", () => { audio.playSfx("ui_click", 0.5); fn(); });
  return b;
}

const DIRS = [["N", 0], ["NE", 45], ["E", 90], ["SE", 135], ["S", 180], ["SW", 225], ["W", 270], ["NW", 315]];

function bearingTo(px, pz, x, z) {
  // degrees clockwise from north
  return (Math.atan2(x - px, -(z - pz)) * 180 / Math.PI + 360) % 360;
}
function headingOf(yaw) {
  return ((-yaw * 180 / Math.PI) % 360 + 360) % 360;
}
function angleDiff(a, b) {
  return ((a - b + 540) % 360) - 180;
}

export const realmUIMethods = {
  buildRealmUI() {
    const e = this.e;
    const hud = $("hud-layer");

    // Compass bar
    this.compass = el("div", "hidden", "", "realm-compass");
    this.compassCanvas = el("canvas", "", "", "realm-compass-canvas");
    this.compassCanvas.width = 600; this.compassCanvas.height = 64;
    this.compass.appendChild(this.compassCanvas);
    this.compass.setAttribute("aria-label", "Compass");
    hud.appendChild(this.compass);

    // Map button under the minimap; tapping the minimap also opens the map.
    this.mapBtn = button("Map", "hud-btn", () => this.openWorldMap(), "btn-map");
    $("hud-left-extra").appendChild(this.mapBtn);
    const mm = $("minimap-canvas");
    mm.style.cursor = "pointer";
    mm.title = "Open World Map (M)";
    mm.parentElement.addEventListener("click", () => { if (e.openWorld && !e.isKitPlay && this.activeMain && !this.kind) this.openWorldMap(); });
    const north = el("div", "minimap-north", "N", "minimap-north");
    mm.parentElement.appendChild(north);
    this.northTag = north;

    // Left extra buttons
    const left = $("hud-left-extra");
    this.questBtn = button("Quests", "hud-btn", () => this.openJournal(), "btn-quests");
    this.courtBtn = button("Court", "hud-btn", () => this.openCourt(), "btn-court");
    left.append(this.questBtn, this.courtBtn);
    this.repBadge = el("div", "rep-badge", "Rep 0", "hud-reputation");
    left.appendChild(this.repBadge);

    // Survival meters
    this.survival = el("div", "hidden", "", "survival-meters");
    const mk = (label, id, cls) => {
      const row = el("div", "surv-row");
      row.appendChild(el("span", "surv-lbl", label));
      const track = el("div", "surv-track");
      const fill = el("div", "surv-fill " + cls, "", id);
      track.appendChild(fill);
      row.appendChild(track);
      this.survival.appendChild(row);
      return fill;
    };
    this.hungerFill = mk("Food", "bar-hunger", "hunger");
    this.thirstFill = mk("Drink", "bar-thirst", "thirst");
    hud.appendChild(this.survival);

    // Well prompt
    this.wellBtn = button("Drink from Well", "talk-prompt well-prompt hidden", () => {
      const r = e.drinkFromWell();
      this.ctx.toast(r.message);
      this.refreshHud();
    }, "btn-drink-well");
    $("interaction-prompts").appendChild(this.wellBtn);

    // Menu buttons
    const menuBtns = document.querySelector("#menu-overlay .menu-buttons");
    const q = button("Quest Journal", "btn-gold", () => this.openJournal(), "btn-menu-quests");
    const m = button("World Map", "btn-wood", () => this.openWorldMap(), "btn-menu-map");
    const c = button("Royal Court", "btn-wood", () => this.openCourt(), "btn-menu-court");
    const d = button("Difficulty", "btn-stone", () => this.openDifficulty(false), "btn-menu-difficulty");
    const s = button("Character Slots", "btn-stone", () => this.openSlots(true), "btn-menu-slots");
    menuBtns.prepend(q, m, c, d, s);
    this.menuRealm = el("div", "skill-box", "", "menu-realm");
    this.menuRep = el("div", "", "Reputation: 0", "menu-reputation");
    this.menuDiff = el("div", "", "Difficulty: 3 · Heroic", "menu-difficulty");
    this.menuBiome = el("div", "", "", "menu-biome");
    this.menuRealm.append(this.menuRep, this.menuDiff, this.menuBiome);
    document.querySelector("#menu-overlay .stats-grid").after(this.menuRealm);

    this.buildSlotsTitle();
    this.selectedSlot = this.activeSlot();
    this.refreshTitleSlots();

    window.addEventListener("keydown", (ev) => {
      if (ev.code !== "KeyM" || ev.repeat) return;
      if (ev.target && (ev.target.tagName === "INPUT" || ev.target.tagName === "TEXTAREA")) return;
      if (!e.openWorld || e.isKitPlay) return;
      if (this.kind === "map") { ev.preventDefault(); this.close(); return; }
      if (this.kind || this.ctx.dialogue.mode !== "closed" || !document.getElementById("customizer-overlay")?.classList.contains("hidden")) return;
      if (!$("menu-overlay").classList.contains("hidden")) return;
      if (!e.running) return;
      ev.preventDefault();
      this.openWorldMap();
    });

    // Keep slots in sync when the page is hidden.
    window.addEventListener("pagehide", () => this.syncActiveSlot());
  },

  // ------------------------------------------------------------ slots storage
  readSlots() {
    const raw = storageGet(SLOTS_KEY, null);
    const slots = Array.isArray(raw) ? raw.slice(0, SLOT_COUNT) : [];
    while (slots.length < SLOT_COUNT) slots.push(null);
    const legacy = storageGet(SAVE_KEY, null);
    if (legacy && legacy.player && !slots.some((s) => s && s.player)) {
      const active = this.activeSlot();
      slots[active] = legacy;
    }
    return slots;
  },

  writeSlots(slots) {
    try { localStorage.setItem(SLOTS_KEY, JSON.stringify(slots)); } catch { /* storage full */ }
  },

  activeSlot() {
    return clamp(safeInt(storageGet(ACTIVE_SLOT_KEY, 0)), 0, SLOT_COUNT - 1);
  },

  setActiveSlot(i) {
    try { localStorage.setItem(ACTIVE_SLOT_KEY, JSON.stringify(clamp(safeInt(i), 0, SLOT_COUNT - 1))); } catch { /* ignore */ }
  },

  syncActiveSlot() {
    if (!this.activeMain) return;
    const s = storageGet(SAVE_KEY, null);
    if (!s || !s.player) return;
    const slots = this.readSlots();
    slots[this.activeSlot()] = s;
    this.writeSlots(slots);
  },

  slotSummary(s) {
    if (!s || !s.player) return null;
    const st = s.state || {};
    const hero = s.hero || {};
    const r = st.realm || {};
    return {
      name: s.slotName || hero.name || "Hero",
      race: hero.race || "human", build: hero.build || "athletic",
      level: Math.max(1, safeInt(st.level || 1)),
      seed: cleanSeed(s.seed),
      reputation: safeInt(r.reputation || 0),
      difficulty: difficultyInfo(r.difficulty || 3),
      quests: Array.isArray(r.quests) ? r.quests.length : 0,
    };
  },

  buildSlotsTitle() {
    const actions = document.querySelector(".title-actions");
    const box = el("div", "slots-box", "", "title-slots");
    box.appendChild(el("div", "section-label slots-title", "Character Slots"));
    this.slotList = el("div", "slot-list", "", "slot-list");
    box.appendChild(this.slotList);
    const diffBox = el("div", "diff-box", "", "title-difficulty");
    diffBox.appendChild(el("div", "section-label", "Difficulty for New Characters"));
    this.titleDiffList = el("div", "diff-list");
    this.newDifficulty = 3;
    DIFFICULTIES.forEach((d) => {
      const b = button(d.id + ". " + d.name, "diff-btn", () => {
        this.newDifficulty = d.id;
        this.refreshTitleSlots();
      }, "title-diff-" + d.id);
      b.title = d.about;
      this.titleDiffList.appendChild(b);
    });
    diffBox.appendChild(this.titleDiffList);
    this.titleDiffAbout = el("div", "diff-about", "", "title-diff-about");
    diffBox.appendChild(this.titleDiffAbout);
    box.appendChild(diffBox);
    const play = $("btn-play-main");
    play.before(box);
    this.selectedSlot = this.activeSlot();
  },

  refreshTitleSlots() {
    if (!this.slotList) return;
    const slots = this.readSlots();
    this.slotList.replaceChildren();
    slots.forEach((s, i) => {
      const sum = this.slotSummary(s);
      const b = button("", "slot-btn" + (i === this.selectedSlot ? " selected" : ""), () => {
        this.selectedSlot = i;
        this.setActiveSlot(i);
        if (s && s.player) {
          try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* ignore */ }
          if (s.hero) saveHero(sanitizeHero(s.hero));
        } else {
          try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
        }
        this.refreshTitle();
      }, "slot-" + (i + 1));
      if (sum) {
        b.textContent = safeText("Slot " + (i + 1) + " · Level " + sum.level + " · " + sum.race + " · " + sum.build + " · Rep " + sum.reputation + " · " + sum.difficulty.name);
      } else {
        b.textContent = "Slot " + (i + 1) + " · Empty";
      }
      this.slotList.appendChild(b);
    });
    [...this.titleDiffList.children].forEach((b, i) => b.classList.toggle("selected", DIFFICULTIES[i].id === this.newDifficulty));
    const d = difficultyInfo(this.newDifficulty);
    this.titleDiffAbout.textContent = d.id + ". " + d.name + ": " + d.about;
    const sel = slots[this.selectedSlot];
    $("btn-play-main").textContent = sel && sel.player ? "New World" : "New Character";
  },

  // Called by save() after writing the legacy save.
  afterSave() {
    this.syncActiveSlot();
  },

  applyNewGameDifficulty() {
    const st = getPlayerState(false);
    st.realm = { ...(st.realm || {}), reputation: 0, difficulty: this.newDifficulty || 3, quests: [], done: [], hunger: 100, thirst: 100, biomesSeen: [] };
    savePlayerState(st, false);
  },

  // ------------------------------------------------------------ HUD refresh
  refreshRealmHud() {
    const e = this.e;
    if (!this.compass) return;
    const show = Boolean(e.openWorld && !e.isKitPlay && e.running && this.activeMain);
    this.compass.classList.toggle("hidden", !show);
    this.mapBtn.classList.toggle("hidden", !show);
    this.questBtn.classList.toggle("hidden", !show);
    this.courtBtn.classList.toggle("hidden", !show);
    this.repBadge.classList.toggle("hidden", !show);
    this.northTag.classList.toggle("hidden", !show);
    document.body.classList.toggle("realm-hud", show);
    if (!show) { this.survival.classList.add("hidden"); this.wellBtn.classList.add("hidden"); return; }
    const r = e.realm();
    const rep = "Rep " + r.reputation;
    if (this.repBadge.textContent !== rep) this.repBadge.textContent = rep;
    const surv = Boolean(difficultyInfo(r.difficulty).survival);
    this.survival.classList.toggle("hidden", !surv);
    if (surv) {
      this.hungerFill.style.width = r.hunger + "%";
      this.thirstFill.style.width = r.thirst + "%";
      this.survival.classList.toggle("low", r.hunger < 20 || r.thirst < 20);
    }
    const well = !e.interior && e.nearWell();
    this.wellBtn.classList.toggle("hidden", !well);
    this.drawCompass();
  },

  compassPips() {
    const e = this.e;
    const pips = [];
    for (const m of e.questMarkers()) pips.push({ x: m.x, z: m.z, kind: "quest", n: m.n, color: m.color, ready: m.ready });
    if (e.interior) return pips;
    const p = e.player;
    const pcx = Math.floor(p.x / 32), pcz = Math.floor(p.z / 32);
    for (let cz = pcz - 2; cz <= pcz + 2; cz++) for (let cx = pcx - 2; cx <= pcx + 2; cx++) {
      if (cx === 0 && cz === 0) {
        for (const b of e.buildings || []) {
          if (["rcc", "university", "shadow", "barracks", "temple"].includes(b.type)) {
            pips.push({ x: b.door.x + 0.5, z: b.door.z + 0.5, kind: "guild", symbol: { rcc: "ship", university: "book", shadow: "shadow", barracks: "legion", temple: "temple" }[b.type] });
          }
        }
        pips.push({ x: 16, z: 16, kind: "town" });
        continue;
      }
      const d = e.openWorld.data(cx, cz);
      if (d.cave) pips.push({ x: d.cave.x, z: d.cave.z, kind: "cave" });
      if (d.settlement) {
        pips.push({ x: cx * 32 + 15.5, z: cz * 32 + 15.5, kind: "town" });
        for (const b of d.buildings || []) {
          if (["rcc", "university", "shadow", "barracks", "temple"].includes(b.type)) {
            pips.push({ x: b.door.x + 0.5, z: b.door.z + 0.5, kind: "guild", symbol: { rcc: "ship", university: "book", shadow: "shadow", barracks: "legion", temple: "temple" }[b.type] });
          }
        }
      }
    }
    return pips;
  },

  drawCompass() {
    const e = this.e;
    const c = this.compassCanvas;
    const ctx = c.getContext("2d");
    const W = c.width, H = c.height;
    ctx.clearRect(0, 0, W, H);
    const heading = headingOf(e.player.yaw);
    this.compassHeading = heading;
    const fov = 180; // degrees visible across the bar
    const pxPerDeg = W / fov;
    ctx.fillStyle = "rgba(28, 21, 14, 0.86)";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#d9a12b"; ctx.lineWidth = 4; ctx.strokeRect(2, 2, W - 4, H - 4);
    // ticks
    ctx.fillStyle = "#f4e6c0";
    for (let a = 0; a < 360; a += 15) {
      const dx = angleDiff(a, heading);
      if (Math.abs(dx) > fov / 2) continue;
      const x = W / 2 + dx * pxPerDeg;
      ctx.fillRect(x - 1, H - 12, 2, 6);
    }
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const [label, a] of DIRS) {
      const dx = angleDiff(a, heading);
      if (Math.abs(dx) > fov / 2 + 5) continue;
      const x = W / 2 + dx * pxPerDeg;
      const major = label.length === 1;
      ctx.font = (major ? "400 30px" : "400 21px") + " 'Ronan Comic', Bangers, 'Arial Narrow', sans-serif";
      ctx.fillStyle = label === "N" ? "#ffd86b" : "#fff6de";
      ctx.fillText(label, x, 20);
    }
    // pips along the bottom
    const pips = this.compassPips();
    const drawn = [];
    for (const pip of pips) {
      const b = bearingTo(e.player.x, e.player.z, pip.x, pip.z);
      let dx = angleDiff(b, heading);
      const edge = Math.abs(dx) > fov / 2 - 4;
      dx = clamp(dx, -fov / 2 + 4, fov / 2 - 4);
      const x = W / 2 + dx * pxPerDeg;
      if (pip.kind === "quest") {
        drawQuestMarker(ctx, x, H - 22, pip.n, pip.ready ? "#7dff7d" : pip.color, 11);
        drawn.push({ n: pip.n, x, edge });
      } else if (!edge) {
        if (pip.kind === "guild") drawSymbol(ctx, pip.symbol, x, H - 20, 11);
        else if (pip.kind === "cave") drawSymbol(ctx, "cave", x, H - 20, 11);
        else {
          ctx.fillStyle = "#ffe9a8"; ctx.strokeStyle = "#1a120b"; ctx.lineWidth = 2;
          ctx.fillRect(x - 6, H - 26, 12, 12); ctx.strokeRect(x - 6, H - 26, 12, 12);
        }
      }
    }
    this.compassQuestPips = drawn;
    // center caret
    ctx.fillStyle = "#ffd86b";
    ctx.beginPath(); ctx.moveTo(W / 2 - 9, H - 3); ctx.lineTo(W / 2 + 9, H - 3); ctx.lineTo(W / 2, H - 13); ctx.closePath(); ctx.fill();
  },

  // ------------------------------------------------------------ world map
  openWorldMap() {
    const e = this.e;
    if (!e.openWorld || e.isKitPlay) return;
    this.show("map", "World Map");
    const wrap = el("div", "world-map-wrap", "", "world-map-wrap");
    const canvas = el("canvas", "world-map-canvas", "", "world-map");
    canvas.width = 720; canvas.height = 720;
    wrap.appendChild(canvas);
    this.panel.appendChild(wrap);
    this.mapCanvas = canvas;
    const info = el("div", "info-box", "", "world-map-info");
    const b = e.currentBiome();
    const p = e.interior && e.exteriorReturn ? e.exteriorReturn : e.player;
    info.textContent = "You are in " + b.biome + " · " + b.seat + ". Reputation " + e.reputation() + ".";
    this.panel.appendChild(info);
    const quests = e.questMarkers();
    if (quests.length) {
      const list = el("div", "map-quest-list", "", "map-quest-list");
      quests.forEach((m) => {
        const row = el("div", "map-quest-row");
        const dot = el("span", "quest-num", String(m.n));
        dot.style.background = m.color;
        row.append(dot, el("span", "", m.title + " · " + m.place + (m.ready ? " · Ready to turn in" : "")));
        list.appendChild(row);
      });
      this.panel.appendChild(list);
    } else {
      this.box("No active quests. Open Quests to accept up to 5.", "info-box", "map-no-quests");
    }
    this.panel.appendChild(this.buildLegend());
    this.panel.appendChild(button("Close Map", "btn-wood", () => this.close(), "extra-close"));
    this.drawWorldMap();
    void p;
  },

  buildLegend() {
    const legend = el("div", "map-legend", "", "map-legend");
    legend.appendChild(el("div", "section-label", "Map Legend"));
    const grid = el("div", "legend-grid");
    const add = (draw, label) => {
      const item = el("div", "legend-item");
      const cv = el("canvas", "legend-icon");
      cv.width = 40; cv.height = 40;
      draw(cv.getContext("2d"));
      item.append(cv, el("span", "", label));
      grid.appendChild(item);
    };
    for (const b of BIOMES) add((g) => drawSymbol(g, b.symbol, 20, 20, 17), b.short + " · " + b.biome);
    for (const f of FACTIONS) add((g) => drawSymbol(g, f.symbol, 20, 20, 17), f.name);
    add((g) => drawSymbol(g, "cave", 20, 20, 17), "Cave");
    add((g) => drawSymbol(g, "town", 20, 20, 17), "Town");
    for (let i = 0; i < MAX_ACTIVE_QUESTS; i++) add((g) => drawQuestMarker(g, 20, 20, i + 1, QUEST_COLORS[i], 10), "Quest " + (i + 1));
    legend.appendChild(grid);
    return legend;
  },

  drawWorldMap() {
    const e = this.e;
    const c = this.mapCanvas;
    if (!c) return;
    const ctx = c.getContext("2d");
    const W = c.width;
    const seed = e.openWorld.seed;
    const p = e.interior && e.exteriorReturn ? e.exteriorReturn : e.player;
    // Window centered on the heartland, wide enough to include the player and all ten realms.
    const cxw = 16, czw = 16;
    const pd = Math.hypot(p.x - cxw, p.z - czw);
    const half = Math.max(330, pd + 60);
    const scale = W / (half * 2);
    const toX = (x) => (x - cxw + half) * scale;
    const toZ = (z) => (z - czw + half) * scale;
    ctx.fillStyle = "#1c2818";
    ctx.fillRect(0, 0, W, W);
    // Biome shading by chunk
    const step = 8; // world units per sample
    const c0x = Math.floor((cxw - half) / step), c1x = Math.ceil((cxw + half) / step);
    const c0z = Math.floor((czw - half) / step), c1z = Math.ceil((czw + half) / step);
    for (let z = c0z; z <= c1z; z++) for (let x = c0x; x <= c1x; x++) {
      const wx = x * step, wz = z * step;
      const b = biomeAt(seed, wx + step / 2, wz + step / 2);
      ctx.fillStyle = b.color;
      ctx.fillRect(toX(wx), toZ(wz), step * scale + 0.6, step * scale + 0.6);
    }
    // Water hints: rivers are not needed; draw discovered roads subtly skipped.
    ctx.lineWidth = 2;

    // Seat banners for each biome
    const seats = [];
    for (let i = 0; i < BIOMES.length; i++) {
      const b = BIOMES[i];
      let pt;
      if (i === 0) pt = { x: 16, z: 16 };
      else {
        // search outward along sector middle for a point inside the biome
        const { biomeSeatPoint } = this._seatHelper || {};
        pt = null;
      }
      seats.push({ b, i });
    }
    void seats;

    // Discovered landmarks, towns, caves
    const st = getPlayerState(false);
    const discovered = new Set(st.discovered || []);
    const seen = new Set((e.realm().biomesSeen) || []);
    const pcx = Math.floor(p.x / 32), pcz = Math.floor(p.z / 32);
    const range = Math.ceil(half / 32) + 1;
    const labels = [];
    for (let cz = -range; cz <= range; cz++) for (let cx = -range; cx <= range; cx++) {
      const gx = pcx + cx, gz = pcz + cz;
      // also scan around origin so heartland seats show
      void gx; void gz;
    }
    const chunkMinX = Math.floor((cxw - half) / 32), chunkMaxX = Math.floor((cxw + half) / 32);
    const chunkMinZ = Math.floor((czw - half) / 32), chunkMaxZ = Math.floor((czw + half) / 32);
    for (let cz = chunkMinZ; cz <= chunkMaxZ; cz++) for (let cx = chunkMinX; cx <= chunkMaxX; cx++) {
      if (cx === 0 && cz === 0) {
        drawSymbol(ctx, "town", toX(16), toZ(16), 15);
        labels.push({ x: toX(16), z: toZ(16) + 24, text: "Ronan Crossing" });
        for (const b of e.buildings || []) {
          const sym = { rcc: "ship", university: "book", shadow: "shadow", barracks: "legion", temple: "temple" }[b.type];
          if (!sym) continue;
          const bx = (b.x0 + b.w / 2), bz = (b.z0 + b.h / 2);
          drawSymbol(ctx, sym, toX(bx), toZ(bz), 11);
        }
        continue;
      }
      const d = e.openWorld.data(cx, cz);
      for (const l of d.landmarks || []) {
        if (!discovered.has(l.id)) continue;
        if (l.type === "cave") drawSymbol(ctx, "cave", toX(l.x), toZ(l.z), 12);
        else if (l.type === "town" || l.type === "hamlet" || l.type === "camp") {
          drawSymbol(ctx, "town", toX(l.x), toZ(l.z), 12);
          const align = d.settlement?.alignment;
          if (align?.house && HOUSE_SYMBOL[align.house]) drawSymbol(ctx, HOUSE_SYMBOL[align.house], toX(l.x) + 14, toZ(l.z) - 12, 9);
          labels.push({ x: toX(l.x), z: toZ(l.z) + 20, text: d.settlement?.name || l.name });
        } else {
          ctx.fillStyle = l.type === "shrine" ? "#ffffff" : "#e0c0ff";
          ctx.strokeStyle = "#1a120b"; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(toX(l.x), toZ(l.z), 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
      }
      // caves that hold active quests are always shown
      if (d.cave && !discovered.has("land_" + d.cave.id)) {
        const active = e.realm().quests.some((q) => q.caveId === d.cave.id);
        if (active) drawSymbol(ctx, "cave", toX(d.cave.x), toZ(d.cave.z), 12);
      }
    }

    // Seat symbols placed in each biome
    const seatPts = this.seatPoints(seed);
    seatPts.forEach((pt, i) => {
      const b = BIOMES[i];
      drawSymbol(ctx, b.symbol, toX(pt.x), toZ(pt.z), 18);
      labels.push({ x: toX(pt.x), z: toZ(pt.z) + 28, text: b.short, seat: true });
    });

    // Labels
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const l of labels) {
      ctx.font = (l.seat ? "700 19px" : "700 15px") + " 'Ronan Serif', Cinzel, Georgia, serif";
      const text = safeText(l.text);
      const w = ctx.measureText(text).width + 10;
      ctx.fillStyle = "rgba(24, 18, 12, 0.78)";
      ctx.fillRect(l.x - w / 2, l.z - 12, w, 24);
      ctx.fillStyle = l.seat ? "#ffe08a" : "#fff6de";
      ctx.fillText(text, l.x, l.z);
    }

    // Quest markers
    // Quests that share a spot (e.g. three items in one cave) fan out so every marker stays readable.
    const groups = new Map();
    for (const m of e.questMarkers()) {
      const k = Math.round(m.x) + "," + Math.round(m.z);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(m);
    }
    for (const list of groups.values()) {
      list.forEach((m, i) => {
        const off = list.length > 1 ? (i - (list.length - 1) / 2) * 24 : 0;
        drawQuestMarker(ctx, toX(m.x) + off, toZ(m.z) - 2 - (list.length > 1 ? 16 : 0), m.n, m.ready ? "#7dff7d" : m.color, 12);
      });
    }

    // Player arrow
    ctx.save();
    ctx.translate(toX(p.x), toZ(p.z));
    ctx.rotate(-e.player.yaw);
    ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#140e08"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(10, 11); ctx.lineTo(0, 6); ctx.lineTo(-10, 11); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();

    // Compass rose
    const rx = W - 58, ry = 58;
    ctx.fillStyle = "rgba(244, 234, 210, 0.92)";
    ctx.strokeStyle = "#5a3e24"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(rx, ry, 44, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#b03a2e";
    ctx.beginPath(); ctx.moveTo(rx, ry - 36); ctx.lineTo(rx + 8, ry); ctx.lineTo(rx - 8, ry); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#3a3a3a";
    ctx.beginPath(); ctx.moveTo(rx, ry + 36); ctx.lineTo(rx + 8, ry); ctx.lineTo(rx - 8, ry); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#241911"; ctx.font = "700 18px 'Ronan Serif', Cinzel, Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("N", rx, ry - 30);
    ctx.fillText("S", rx, ry + 30);
    ctx.fillText("E", rx + 30, ry);
    ctx.fillText("W", rx - 30, ry);
    this.mapInfo = { half, scale, seen: [...seen] };
  },

  seatPoints(seed) {
    const pts = [];
    for (let i = 0; i < BIOMES.length; i++) {
      if (i === 0) { pts.push({ x: 16, z: 30 }); continue; }
      // Walk outward from the heart until inside biome i, then a bit further.
      let found = null;
      for (let a = 0; a < 360; a += 3) {
        const rad = a * Math.PI / 180;
        for (let r = 150; r <= 260; r += 10) {
          const x = 16 + Math.sin(rad) * r, z = 16 - Math.cos(rad) * r;
          if (biomeAt(seed, x, z).id === BIOMES[i].id) {
            // ensure neighbors also same biome so the symbol sits inside
            const ok = [[20, 0], [-20, 0], [0, 20], [0, -20]].every(([dx, dz]) => biomeAt(seed, x + dx, z + dz).id === BIOMES[i].id);
            if (ok) { found = { x, z, a }; break; }
          }
        }
        if (found) break;
      }
      pts.push(found || { x: 16, z: 16 });
    }
    return pts;
  },

  // ------------------------------------------------------------ journal
  openJournal(tab = this.journalTab || "active") {
    const e = this.e;
    if (!e.openWorld || e.isKitPlay) { this.ctx.toast("Quests are available in the open world."); return; }
    this.journalTab = tab;
    this.show("journal", "Quest Journal");
    const r = e.realm();
    this.box("Reputation: " + r.reputation + (r.reputation >= KING_AUDIENCE_REP ? " · Kings grant you audience" : " · +" + KING_AUDIENCE_REP + " Reputation unlocks the Kings"), "info-box", "journal-reputation");
    this.box("Active quests: " + r.quests.length + " / " + MAX_ACTIVE_QUESTS, "info-box", "journal-count");
    if (this.journalMessage) this.box(this.journalMessage, "info-box", "journal-message");
    const tabs = el("div", "four-cols journal-tabs");
    const tabBtn = (id, label) => button(label, tab === id ? "btn-gold" : "btn-stone", () => { this.journalMessage = ""; this.openJournal(id); }, "journal-tab-" + id);
    tabs.append(tabBtn("active", "Active"), tabBtn("common", "Commoner"), tabBtn("council", "Council"), tabBtn("royal", "Royal"));
    this.panel.appendChild(tabs);

    if (tab === "active") {
      if (!r.quests.length) this.box("No active quests yet. Choose Commoner, Council, or Royal to accept quests.", "info-box");
      r.quests.forEach((q, i) => {
        const card = el("div", "guild-card quest-card", "", "active-quest-" + (i + 1));
        const head = el("div", "quest-head");
        const num = el("span", "quest-num", String(i + 1));
        num.style.background = QUEST_COLORS[i % QUEST_COLORS.length];
        head.append(num, el("strong", "", q.title));
        card.appendChild(head);
        card.appendChild(el("div", "", QUEST_TIERS[q.tier].name + " · From " + q.giver));
        let obj;
        if (q.kind === "fetch") obj = (q.progress === "ready" ? "Found: " : "Find: ") + (CAVE_ITEMS[q.item]?.name || "item") + " in " + q.place;
        else if (q.kind === "slay") obj = "Defeat foes near " + q.place + " (" + (q.kills || 0) + "/" + q.need + ")";
        else obj = (q.progress === "ready" ? "Visited: " : "Visit: ") + q.place;
        card.appendChild(el("div", "", obj));
        card.appendChild(el("div", "", "Reward: " + q.gold + " gold · " + q.xp + " XP · Reputation +" + q.rep));
        const row = el("div", "two-cols");
        if (q.progress === "ready") {
          row.appendChild(button("Turn In", "btn-gold", () => {
            const res = e.turnInQuest(q.id);
            this.journalMessage = res.message;
            this.save();
            this.openJournal("active");
          }, "quest-turnin-" + (i + 1)));
        }
        row.appendChild(button("Drop Quest", "btn-stone", () => {
          e.dropQuest(q.id);
          this.journalMessage = "Quest dropped: " + q.title + ".";
          this.save();
          this.openJournal("active");
        }, "quest-drop-" + (i + 1)));
        card.appendChild(row);
        this.panel.appendChild(card);
      });
      if (r.done.length) this.box("Quests completed: " + r.done.length, "info-box", "journal-done");
    } else {
      this.renderQuestOffers(tab);
    }
    this.panel.appendChild(button("Close", "btn-wood", () => { this.journalMessage = ""; this.close(); }, "extra-close"));
  },

  renderQuestOffers(tier, opts = {}) {
    const e = this.e;
    const r = e.realm();
    const level = levelOf(getPlayerState(false));
    if (tier === "royal" && r.reputation < KING_AUDIENCE_REP && !opts.fromKing) {
      this.box("Royal Quests come from the King. Reach +" + KING_AUDIENCE_REP + " Reputation to speak with a King directly.", "info-box", "royal-locked");
    }
    const list = QUEST_TEMPLATES.filter((t) => t.tier === tier);
    for (const t of list) {
      const active = r.quests.some((q) => q.id === t.id);
      const card = el("div", "guild-card quest-card", "", "offer-" + t.id);
      card.appendChild(el("strong", "", t.title));
      card.appendChild(el("div", "", QUEST_TIERS[t.tier].name + " · From " + t.giver));
      card.appendChild(el("div", "", t.text));
      const gold = Math.max(1, safeInt(Math.round(QUEST_TIERS[t.tier].gold * (1 + 0.12 * (level - 1)))));
      card.appendChild(el("div", "", "Reward: " + gold + " gold · Reputation +" + QUEST_TIERS[t.tier].rep));
      const locked = tier === "royal" && r.reputation < KING_AUDIENCE_REP;
      if (active) card.appendChild(el("div", "guild-rank", "Active now"));
      else {
        const b = button(locked ? "Needs +" + KING_AUDIENCE_REP + " Reputation" : "Accept Quest", locked ? "btn-stone" : "btn-gold", () => {
          const res = e.acceptQuest(t.id);
          this.journalMessage = res.message;
          this.save();
          if (opts.back === "court") this.openCourt();
          else this.openJournal(tier);
        }, "quest-accept-" + t.id);
        b.disabled = locked;
        card.appendChild(b);
      }
      this.panel.appendChild(card);
    }
  },

  // ------------------------------------------------------------ royal court
  openCourt(biomeId = this.courtBiome || null) {
    const e = this.e;
    if (!e.openWorld || e.isKitPlay) { this.ctx.toast("The Royal Court is available in the open world."); return; }
    this.courtBiome = biomeId;
    const a = e.courtAudience(biomeId);
    const b = a.biome;
    this.show("court", b.biome + " Court");
    const head = el("div", "court-head", "", "court-head");
    const cv = el("canvas", "court-symbol");
    cv.width = 56; cv.height = 56;
    drawSymbol(cv.getContext("2d"), b.symbol, 28, 28, 24);
    const txt = el("div", "court-id");
    txt.append(el("strong", "", b.seat), el("span", "", b.realm + " · " + b.biome));
    head.append(cv, txt);
    this.panel.appendChild(head);
    this.box("Reputation: " + a.reputation, "info-box", "court-reputation");
    if (this.courtMessage) this.box(this.courtMessage, "info-box", "court-message");

    const speaker = el("div", "guild-card", "", "court-speaker");
    speaker.dataset.speaker = a.kingSpeaks ? "king" : "steward";
    if (a.kingSpeaks) {
      speaker.appendChild(el("strong", "guild-name", a.speaker));
      if (b.queen) speaker.appendChild(el("div", "", b.queen + " of House Aureon reigns beside the High King."));
      speaker.appendChild(el("div", "", "\"Welcome, friend of the realm. Your good name has reached the throne. Choose a Royal Quest.\"".replace(/\\"/g, '"')));
    } else {
      speaker.appendChild(el("strong", "guild-name", a.speaker));
      speaker.appendChild(el("div", "", b.king + " receives visitors with +" + KING_AUDIENCE_REP + " Reputation or more. Your Reputation is " + a.reputation + ", so I, " + a.speaker + ", will help you."));
      speaker.appendChild(el("div", "", "Build your name by helping villagers and finishing Commoner and Council quests."));
    }
    const houseLore = {
      bloodborne: "House of the Bloodborne is the quasi-vampire banking house: pale lords, mountain vaults, and debts that are always collected.",
      bloodmoon: "House of the Bloodmoon is the werewolf house of the twilight forest, ruled by hunters and pack-lords.",
      crown: "The Crown of Ronan remembers King Ronan, the original legendary Viking-pirate god-king from long ago.",
      rcc: "The Ronan Colonial Company flies the charter of King Ronan, the legendary Viking-pirate god-king of old, and mints his profile on its trade coins.",
    }[b.id];
    if (houseLore) speaker.appendChild(el("div", "court-lore", houseLore));
    this.panel.appendChild(speaker);

    if (a.kingSpeaks) {
      this.box("Royal Quests", "section-label");
      this.renderQuestOffers("royal", { fromKing: true, back: "court" });
    } else {
      this.box("Steward Tasks · Council Quests", "section-label");
      this.renderQuestOffers("council", { back: "court" });
      this.panel.appendChild(button("Commoner Quests", "btn-wood", () => { this.courtMessage = ""; this.journalTab = "common"; this.openJournal("common"); }, "court-common"));
    }

    // Court of another realm
    const sel = el("div", "court-realms", "", "court-realms");
    sel.appendChild(el("div", "section-label", "Visit another realm's court"));
    const grid = el("div", "legend-grid");
    BIOMES.forEach((bb) => {
      const btn = button(bb.short, bb.id === b.id ? "btn-gold" : "btn-stone", () => { this.courtMessage = ""; this.openCourt(bb.id); }, "court-realm-" + bb.id);
      grid.appendChild(btn);
    });
    sel.appendChild(grid);
    this.panel.appendChild(sel);
    this.panel.appendChild(button("Close", "btn-wood", () => { this.courtMessage = ""; this.courtBiome = null; this.close(); }, "extra-close"));
  },

  // ------------------------------------------------------------ difficulty
  openDifficulty(fromTitle = false) {
    this.show("difficulty", "Difficulty");
    const cur = fromTitle ? (this.newDifficulty || 3) : this.e.realm().difficulty;
    this.box("Choose how challenging your adventure feels. You can change this anytime.", "info-box");
    DIFFICULTIES.forEach((d) => {
      const card = el("div", "guild-card diff-card" + (d.id === cur ? " selected" : ""), "", "diff-card-" + d.id);
      card.appendChild(el("strong", "", d.id + ". " + d.name));
      card.appendChild(el("div", "", d.about));
      card.appendChild(button(d.id === cur ? "Selected" : "Choose " + d.name, d.id === cur ? "btn-gold" : "btn-wood", () => {
        if (fromTitle) this.newDifficulty = d.id;
        else { this.e.setDifficulty(d.id); this.save(); }
        this.openDifficulty(fromTitle);
      }, "diff-choose-" + d.id));
      this.panel.appendChild(card);
    });
    this.panel.appendChild(button("Close", "btn-wood", () => this.close(), "extra-close"));
  },

  refreshRealmMenu() {
    if (!this.menuRep) return;
    const e = this.e;
    const show = Boolean(e.openWorld && !e.isKitPlay);
    this.menuRealm.classList.toggle("hidden", !show);
    for (const id of ["btn-menu-quests", "btn-menu-map", "btn-menu-court", "btn-menu-difficulty"]) $(id)?.classList.toggle("hidden", !show);
    if (!show) return;
    const r = e.realm();
    const d = difficultyInfo(r.difficulty);
    this.menuRep.textContent = "Reputation: " + r.reputation;
    this.menuDiff.textContent = "Difficulty: " + d.id + " · " + d.name;
    const b = e.currentBiome();
    this.menuBiome.textContent = b.biome + " · " + b.seat;
  },

  // ------------------------------------------------------------ slots panel
  openSlots(inGame = false) {
    if (inGame) this.save();
    this.show("slots", "Character Slots");
    const slots = this.readSlots();
    const active = this.activeSlot();
    slots.forEach((s, i) => {
      const sum = this.slotSummary(s);
      const card = el("div", "guild-card slot-card" + (i === active ? " selected" : ""), "", "slot-card-" + (i + 1));
      card.appendChild(el("strong", "", "Slot " + (i + 1) + (i === active ? " · Current" : "")));
      if (sum) {
        card.appendChild(el("div", "", "Level " + sum.level + " · " + sum.race + " · " + sum.build));
        card.appendChild(el("div", "", "World Seed " + sum.seed + " · Reputation " + sum.reputation));
        card.appendChild(el("div", "", "Difficulty: " + sum.difficulty.name + " · Active quests: " + sum.quests));
        if (!(inGame && i === active)) {
          card.appendChild(button("Play Slot " + (i + 1), "btn-gold", () => this.loadSlot(i), "slot-play-" + (i + 1)));
        }
      } else {
        card.appendChild(el("div", "", "Empty slot"));
        card.appendChild(button("Start New Character", "btn-gold", () => {
          this.syncActiveSlot();
          this.setActiveSlot(i);
          this.selectedSlot = i;
          try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
          this.leaveToTitle();
        }, "slot-new-" + (i + 1)));
      }
      this.panel.appendChild(card);
    });
    this.panel.appendChild(button("Close", "btn-wood", () => this.close(), "extra-close"));
  },

  leaveToTitle() {
    this.save();
    this.activeMain = false;
    this.reset();
    this.e.stop();
    $("hud-layer").classList.add("hidden");
    $("menu-overlay").classList.add("hidden");
    $("title-screen").classList.remove("hidden");
    this.refreshTitle();
    audio.playMusic("main_theme");
  },

  loadSlot(i) {
    this.save();
    this.syncActiveSlot();
    const slots = this.readSlots();
    const s = slots[i];
    if (!s || !s.player) return;
    this.setActiveSlot(i);
    this.selectedSlot = i;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* ignore */ }
    this.continueGame();
  },

  // ------------------------------------------------------------ food & drink in services
  addSurvivalServices(svc) {
    const e = this.e;
    if (!e.openWorld || e.isKitPlay) return;
    const st = getPlayerState(false);
    if (svc === "trade") {
      this.box("Food & Drink", "section-label");
      const row = el("div", "stack", "", "shop-survival");
      row.appendChild(button("Buy Trail Rations · 5 coins", "btn-gold", () => {
        const cur = getPlayerState(false);
        if (cur.coins < 5) { this.serviceMessage = "You need 5 coins for Trail Rations."; this.renderService(svc); return; }
        cur.coins = safeInt(cur.coins - 5);
        cur.pack ||= [];
        cur.pack.push({ name: "Trail Rations", value: 2 });
        savePlayerState(cur, false);
        this.serviceMessage = "You bought Trail Rations. Enjoy them!";
        this.save(); this.renderService(svc);
      }, "shop-buy-rations"));
      row.appendChild(button("Buy Fresh Water · 3 coins", "btn-gold", () => {
        const cur = getPlayerState(false);
        if (cur.coins < 3) { this.serviceMessage = "You need 3 coins for Fresh Water."; this.renderService(svc); return; }
        cur.coins = safeInt(cur.coins - 3);
        cur.pack ||= [];
        cur.pack.push({ name: "Fresh Water", value: 1 });
        savePlayerState(cur, false);
        this.serviceMessage = "You bought Fresh Water. Enjoy it!";
        this.save(); this.renderService(svc);
      }, "shop-buy-water"));
      this.panel.appendChild(row);
    }
    if (svc === "rest") {
      this.panel.appendChild(button("Enjoy a Meal & Drink", "btn-gold", () => {
        e.restSurvival();
        this.serviceMessage = "A hot meal and cool drink! Hunger and Thirst are full.";
        this.save(); this.renderService(svc);
      }, "btn-tavern-meal"));
    }
    const pack = st.pack || [];
    const edible = pack.map((it, i) => ({ it, i })).filter(({ it }) => FOODS[it.name]);
    if (edible.length && (svc === "trade" || svc === "rest")) {
      this.box("Eat or drink from your pack", "section-label");
      const list = el("div", "stack", "", "pack-edibles");
      for (const { it } of edible) {
        const verb = FOODS[it.name].thirst && !FOODS[it.name].hunger ? "Drink" : "Eat";
        list.appendChild(button(verb + " " + it.name, "btn-wood", () => {
          const r = e.eatFood(it.name);
          this.serviceMessage = r.message;
          this.save(); this.renderService(svc);
        }));
      }
      this.panel.appendChild(list);
    }
  },
};

const HOUSE_SYMBOL = {
  "House of the Bloodborne": "chalice",
  "House of the Skar": "anvil",
  "House of the Bloodmoon": "tower",
  "House SableWind": "feather",
  "House Gratia": "scales",
  "The Sixth House": "bell",
};
void getAllMoods; void replaceMainState; void freshPlayerState; void DEFAULT_SEED;
