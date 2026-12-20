// Casa Construction Kit — Morrowind Construction Set Style 32x32 Grid Editor
import { audio } from "./audio.js";
import {
  BLOCK_CATALOG,
  FOE_CATALOG,
  GRID_SIZE,
  PROP_CATALOG,
  buildLittlePlazaSample,
  createEmptyLevel,
} from "./worldData.js";
import { clamp, safeInt, safeText, storageGet, storageSet } from "./utils.js";

const KIT_STORAGE_KEY = "casa_remake_kit_levels_v1";
const BLOCK_MAP = Object.fromEntries(BLOCK_CATALOG.map((b) => [b.id, b]));

export class ConstructionKit {
  constructor(dom, callbacks = {}) {
    this.dom = dom;
    this.cb = callbacks;

    this.level = buildLittlePlazaSample();
    this.tool = "place"; // "place" | "move" | "rotate" | "delete" | "edit"
    this.category = "blocks"; // "blocks" | "props" | "npcs" | "foes" | "spawn"
    this.selectedItem = "cobble";
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.movingEntity = null;
    this.editingNpc = null;

    this._bindEvents();
    this._renderPalette();
    this._syncLevelName();
  }

  _bindEvents() {
    this.dom.levelNameInput.addEventListener("input", () => {
      this.level.name = safeText(this.dom.levelNameInput.value || "Untitled Level");
    });

    this.dom.btnPlayLevel.addEventListener("click", () => {
      audio.playSfx("ui_click");
      // Deep clone so playing never mutates editor state
      const snapshot = JSON.parse(JSON.stringify(this.level));
      this.cb.onPlayLevel?.(snapshot);
    });

    this.dom.btnCloseKit.addEventListener("click", () => {
      audio.playSfx("ui_click");
      this.cb.onClose?.();
    });

    this.dom.btnSave.addEventListener("click", () => this.saveToStorage());
    this.dom.btnLoad.addEventListener("click", () => this.loadFromStorage());
    this.dom.btnNew.addEventListener("click", () => {
      audio.playSfx("ui_click");
      this.level = createEmptyLevel("My New Village");
      this._syncLevelName();
      this.render();
      this._setStatus("Created a blank 32x32 level.");
    });
    this.dom.btnSample.addEventListener("click", () => {
      audio.playSfx("ui_click");
      this.level = buildLittlePlazaSample();
      this._syncLevelName();
      this.render();
      this._setStatus("Loaded Little Plaza sample level.");
    });

    this.dom.btnExport.addEventListener("click", () => this.exportJson());
    this.dom.btnImport.addEventListener("click", () => this.dom.importInput.click());
    this.dom.importInput.addEventListener("change", (e) => this.importJson(e));

    // Tool buttons
    for (const [toolId, btn] of Object.entries(this.dom.toolButtons)) {
      btn.addEventListener("click", () => {
        audio.playSfx("ui_click");
        this.tool = toolId;
        this.movingEntity = null;
        this._syncToolButtons();
        this._setStatus(`Tool: ${toolId.toUpperCase()}`);
      });
    }

    // Category tabs
    for (const [catId, btn] of Object.entries(this.dom.catButtons)) {
      btn.addEventListener("click", () => {
        audio.playSfx("ui_click");
        this.category = catId;
        this._syncCatButtons();
        this._renderPalette();
      });
    }

    // Canvas click / drag paint
    const canvas = this.dom.canvas;
    let painting = false;
    const handlePointer = (e, isFirst) => {
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width) * canvas.width;
      const py = ((e.clientY - rect.top) / rect.height) * canvas.height;
      const cell = canvas.width / GRID_SIZE;
      const gx = clamp(Math.floor(px / cell), 0, GRID_SIZE - 1);
      const gz = clamp(Math.floor(py / cell), 0, GRID_SIZE - 1);
      this._applyAt(gx, gz, isFirst);
    };

    canvas.addEventListener("pointerdown", (e) => {
      painting = true;
      handlePointer(e, true);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (painting && this.tool === "place" && this.category === "blocks") {
        handlePointer(e, false);
      }
    });
    window.addEventListener("pointerup", () => {
      painting = false;
    });

    // NPC Editor modal save/cancel
    this.dom.npcModalSave.addEventListener("click", () => this._saveNpcModal());
    this.dom.npcModalCancel.addEventListener("click", () => {
      this.dom.npcModal.classList.add("hidden");
      this.editingNpc = null;
    });
  }

  open() {
    this.dom.overlay.classList.remove("hidden");
    this._syncToolButtons();
    this._syncCatButtons();
    this._syncLevelName();
    this.render();
  }

  hide() {
    this.dom.overlay.classList.add("hidden");
  }

  _syncLevelName() {
    this.dom.levelNameInput.value = safeText(this.level.name || "Little Plaza");
  }

  _syncToolButtons() {
    for (const [id, btn] of Object.entries(this.dom.toolButtons)) {
      btn.classList.toggle("active", id === this.tool);
    }
  }

  _syncCatButtons() {
    for (const [id, btn] of Object.entries(this.dom.catButtons)) {
      btn.classList.toggle("active", id === this.category);
    }
  }

  _setStatus(msg) {
    this.dom.statusBox.textContent = safeText(msg);
  }

  _renderPalette() {
    const box = this.dom.paletteBox;
    box.innerHTML = "";
    let items = [];
    if (this.category === "blocks") {
      items = BLOCK_CATALOG.map((b) => ({ id: b.id, label: b.label, swatch: b.color }));
    } else if (this.category === "props") {
      items = PROP_CATALOG.map((p) => ({ id: p.id, label: p.label, swatch: "#6d9c54" }));
    } else if (this.category === "npcs") {
      items = [{ id: "citizen", label: "Citizen NPC", swatch: "#ffe066" }];
    } else if (this.category === "foes") {
      items = FOE_CATALOG.map((f) => ({ id: f.id, label: f.label, swatch: "#d94e4e" }));
    } else if (this.category === "spawn") {
      items = [{ id: "spawn", label: "Player Spawn", swatch: "#ffffff" }];
    }

    if (!items.some((i) => i.id === this.selectedItem) && items.length > 0) {
      this.selectedItem = items[0].id;
    }

    for (const it of items) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "kit-pal-btn" + (it.id === this.selectedItem ? " active" : "");
      const dot = document.createElement("span");
      dot.className = "kit-swatch";
      dot.style.background = it.swatch;
      btn.appendChild(dot);
      btn.appendChild(document.createTextNode(it.label));
      btn.addEventListener("click", () => {
        audio.playSfx("ui_click");
        this.selectedItem = it.id;
        this.tool = "place";
        this._syncToolButtons();
        this._renderPalette();
      });
      box.appendChild(btn);
    }
  }

  _findEntityAt(gx, gz) {
    const cx = gx + 0.5;
    const cz = gz + 0.5;
    const npc = this.level.npcs.find((n) => Math.hypot(n.x - cx, n.z - cz) < 0.85);
    if (npc) return { kind: "npc", entity: npc };
    const foe = this.level.foes.find((f) => Math.hypot(f.x - cx, f.z - cz) < 0.85);
    if (foe) return { kind: "foe", entity: foe };
    const prop = this.level.props.find((p) => Math.hypot(p.x - cx, p.z - cz) < 0.85);
    if (prop) return { kind: "prop", entity: prop };
    return null;
  }

  _applyAt(gx, gz, isFirst) {
    if (this.tool === "delete") {
      const hit = this._findEntityAt(gx, gz);
      if (hit) {
        if (hit.kind === "npc") this.level.npcs = this.level.npcs.filter((n) => n !== hit.entity);
        if (hit.kind === "foe") this.level.foes = this.level.foes.filter((f) => f !== hit.entity);
        if (hit.kind === "prop") this.level.props = this.level.props.filter((p) => p !== hit.entity);
        this._setStatus(`Removed ${hit.kind} at (${gx}, ${gz}).`);
      } else if (this.level.walls[gz][gx]) {
        this.level.walls[gz][gx] = null;
        this._setStatus(`Cleared wall at (${gx}, ${gz}).`);
      } else {
        this.level.ground[gz][gx] = "grass";
      }
      this.render();
      return;
    }

    if (this.tool === "rotate") {
      if (!isFirst) return;
      this.level.spawn.yaw = ((this.level.spawn.yaw || 0) + Math.PI / 2) % (Math.PI * 2);
      this._setStatus(`Rotated spawn facing.`);
      this.render();
      return;
    }

    if (this.tool === "move") {
      if (!isFirst) return;
      if (!this.movingEntity) {
        const hit = this._findEntityAt(gx, gz);
        if (hit) {
          this.movingEntity = hit;
          this._setStatus(`Picked up ${hit.kind}. Tap another square to move it.`);
        } else {
          this._setStatus("Tap an NPC, foe, or prop first to pick it up.");
        }
      } else {
        this.movingEntity.entity.x = gx + 0.5;
        this.movingEntity.entity.z = gz + 0.5;
        this._setStatus(`Moved ${this.movingEntity.kind} to (${gx}, ${gz}).`);
        this.movingEntity = null;
        this.render();
      }
      return;
    }

    if (this.tool === "edit") {
      if (!isFirst) return;
      const hit = this._findEntityAt(gx, gz);
      if (hit && hit.kind === "npc") {
        this._openNpcModal(hit.entity);
      } else {
        this._setStatus("Tap an NPC (yellow dot) with Edit to change their name, seed, and topics.");
      }
      return;
    }

    // Place tool
    if (this.category === "blocks") {
      const def = BLOCK_MAP[this.selectedItem];
      if (!def) return;
      if (def.height > 0) {
        this.level.walls[gz][gx] = def.id;
      } else {
        this.level.ground[gz][gx] = def.id;
        this.level.walls[gz][gx] = null;
      }
      this._setStatus(`Placed ${def.label} at (${gx}, ${gz}).`);
    } else if (this.category === "props" && isFirst) {
      this.level.props.push({
        id: `prop_${safeInt(Date.now() % 100000)}`,
        type: this.selectedItem,
        x: gx + 0.5,
        z: gz + 0.5,
      });
      this._setStatus(`Placed prop ${this.selectedItem} at (${gx}, ${gz}).`);
    } else if (this.category === "npcs" && isFirst) {
      const seed = safeInt(1000 + Math.floor(Math.random() * 8000));
      const npc = {
        id: `kit_npc_${seed}`,
        name: `Traveler ${seed % 97}`,
        seed,
        x: gx + 0.5,
        z: gz + 0.5,
        customTopics: [{ title: "this level", text: "I love walking around this custom level!" }],
      };
      this.level.npcs.push(npc);
      this._setStatus(`Placed NPC ${npc.name}. Use Edit tool to customize topics.`);
    } else if (this.category === "foes" && isFirst) {
      this.level.foes.push({
        id: `kit_foe_${safeInt(Date.now() % 100000)}`,
        type: this.selectedItem,
        x: gx + 0.5,
        z: gz + 0.5,
      });
      this._setStatus(`Placed foe ${this.selectedItem} at (${gx}, ${gz}).`);
    } else if (this.category === "spawn" && isFirst) {
      this.level.spawn = { x: gx + 0.5, z: gz + 0.5, yaw: this.level.spawn.yaw || 0 };
      this._setStatus(`Set player spawn to (${gx}, ${gz}).`);
    }
    this.render();
  }

  _openNpcModal(npc) {
    this.editingNpc = npc;
    this.dom.npcNameInput.value = safeText(npc.name || "");
    this.dom.npcSeedInput.value = safeInt(npc.seed || 1024);
    const firstTopic = (npc.customTopics && npc.customTopics[0]) || { title: "", text: "" };
    this.dom.npcTopicTitleInput.value = safeText(firstTopic.title || "");
    this.dom.npcTopicTextInput.value = safeText(firstTopic.text || "");
    this.dom.npcModal.classList.remove("hidden");
  }

  _saveNpcModal() {
    if (!this.editingNpc) return;
    this.editingNpc.name = safeText(this.dom.npcNameInput.value.trim() || "Pilgrim");
    this.editingNpc.seed = safeInt(parseInt(this.dom.npcSeedInput.value, 10) || 1024);
    const title = safeText(this.dom.npcTopicTitleInput.value.trim());
    const text = safeText(this.dom.npcTopicTextInput.value.trim());
    this.editingNpc.customTopics = title && text ? [{ title, text }] : [];
    this.dom.npcModal.classList.add("hidden");
    this.editingNpc = null;
    this._setStatus("Saved NPC details & custom topic.");
    this.render();
  }

  saveToStorage() {
    audio.playSfx("ui_click");
    const saved = storageGet(KIT_STORAGE_KEY, {});
    const key = safeText(this.level.name || "Untitled Level");
    saved[key] = this.level;
    storageSet(KIT_STORAGE_KEY, saved);
    this._setStatus(`Saved "${key}" to browser storage.`);
  }

  loadFromStorage() {
    audio.playSfx("ui_click");
    const saved = storageGet(KIT_STORAGE_KEY, {});
    const keys = Object.keys(saved);
    if (keys.length === 0) {
      this._setStatus("No saved levels yet. Tap Save first!");
      return;
    }
    const latest = keys[keys.length - 1];
    this.level = saved[latest];
    this._syncLevelName();
    this.render();
    this._setStatus(`Loaded "${latest}".`);
  }

  exportJson() {
    audio.playSfx("ui_click");
    const clean = safeText(JSON.stringify(this.level, null, 2));
    const blob = new Blob([clean], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const slug = safeText((this.level.name || "level").toLowerCase().replace(/[^a-z0-9]+/g, "-"));
    a.download = `${slug}.casa.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    this._setStatus(`Exported ${slug}.casa.json`);
  }

  importJson(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        if (!Array.isArray(parsed.ground) || !Array.isArray(parsed.walls)) {
          throw new Error("Invalid level format");
        }
        // Sanitize imported level
        this.level = {
          version: 1,
          name: safeText(parsed.name || "Imported Level"),
          size: GRID_SIZE,
          spawn: {
            x: clamp(Number(parsed.spawn?.x) || 15.5, 1, GRID_SIZE - 1),
            z: clamp(Number(parsed.spawn?.z) || 18.5, 1, GRID_SIZE - 1),
            yaw: Number(parsed.spawn?.yaw) || 0,
          },
          ground: parsed.ground.slice(0, GRID_SIZE).map((r) => r.slice(0, GRID_SIZE)),
          walls: parsed.walls.slice(0, GRID_SIZE).map((r) => r.slice(0, GRID_SIZE)),
          props: Array.isArray(parsed.props) ? parsed.props.slice(0, 120) : [],
          npcs: Array.isArray(parsed.npcs) ? parsed.npcs.slice(0, 32) : [],
          foes: Array.isArray(parsed.foes) ? parsed.foes.slice(0, 32) : [],
        };
        this._syncLevelName();
        this.render();
        this._setStatus(`Imported "${this.level.name}"!`);
      } catch {
        this._setStatus("Could not import that file—needs a valid .casa.json level.");
      }
      e.target.value = "";
    };
    reader.readAsText(file);
  }

  render() {
    const canvas = this.dom.canvas;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    const cell = w / GRID_SIZE;

    ctx.clearRect(0, 0, w, h);

    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const g = this.level.ground[z]?.[x] || "grass";
        const wall = this.level.walls[z]?.[x];
        const gDef = BLOCK_MAP[g] || BLOCK_MAP.grass;
        ctx.fillStyle = gDef.color;
        ctx.fillRect(x * cell, z * cell, cell, cell);

        if (wall) {
          const wDef = BLOCK_MAP[wall] || BLOCK_MAP.stone;
          ctx.fillStyle = wDef.color;
          ctx.fillRect(x * cell + 1, z * cell + 1, cell - 2, cell - 2);
          ctx.strokeStyle = "#221810";
          ctx.lineWidth = 1;
          ctx.strokeRect(x * cell + 1.5, z * cell + 1.5, cell - 3, cell - 3);
        }
      }
    }

    // Subtle grid lines
    ctx.strokeStyle = "rgba(0,0,0,0.18)";
    ctx.lineWidth = 1;
    for (let i = 0; i <= GRID_SIZE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cell, 0);
      ctx.lineTo(i * cell, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * cell);
      ctx.lineTo(w, i * cell);
      ctx.stroke();
    }

    // Props (green squares)
    for (const p of this.level.props) {
      ctx.fillStyle = p.type === "lamp" ? "#ffd24d" : "#2d6b2d";
      ctx.fillRect(p.x * cell - 4, p.z * cell - 4, 8, 8);
      ctx.strokeStyle = "#181410";
      ctx.strokeRect(p.x * cell - 4, p.z * cell - 4, 8, 8);
    }

    // NPCs (gold circles)
    for (const n of this.level.npcs) {
      ctx.fillStyle = "#ffe066";
      ctx.beginPath();
      ctx.arc(n.x * cell, n.z * cell, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#1c1510";
      ctx.stroke();
    }

    // Foes (crimson diamonds)
    for (const f of this.level.foes) {
      const fx = f.x * cell;
      const fz = f.z * cell;
      ctx.fillStyle = "#e04848";
      ctx.beginPath();
      ctx.moveTo(fx, fz - 6);
      ctx.lineTo(fx + 6, fz);
      ctx.lineTo(fx, fz + 6);
      ctx.lineTo(fx - 6, fz);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#1c1510";
      ctx.stroke();
    }

    // Spawn point (bright white star/circle)
    const sx = (this.level.spawn?.x || 15.5) * cell;
    const sz = (this.level.spawn?.z || 18.5) * cell;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(sx, sz, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#1c1510";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}
