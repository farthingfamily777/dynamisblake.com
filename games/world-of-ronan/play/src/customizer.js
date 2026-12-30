// A World of Ronan — Hero Customizer (race, style, body build, height scale, face, colors)
import { audio } from "./audio.js";
import {
  HAIR_STYLES, HAIR_STYLE_IDS, HAIRS, SKINS, TUNICS, CHAR_W, CHAR_H, headCrop, ARMORS,
  getHero, saveHero, randomHero, renderCharacter, BEARDS, HEADWEAR, BLAKE_PRESET,
} from "./hero.js";
import { RACES, STYLES, BUILDS, RACE_SKINS, heightLabel } from "./looks.js";
import { COLOR_WEAPONS, COLOR_PRESETS, cleanWeaponColors } from "./loadout.js";
import { drawFirstPerson } from "./fpaint.js";

function el(tag, cls = "", text = "") {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}
function button(text, cls, id, onClick) {
  const b = el("button", cls, text);
  b.type = "button";
  if (id) b.id = id;
  b.addEventListener("click", () => {
    audio.playSfx("ui_click", 0.6);
    onClick();
  });
  return b;
}

export class HeroCustomizer {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.isOpen = false;
    this.draft = getHero();

    this.overlay = el("div", "modal-overlay hidden");
    this.overlay.id = "customizer-overlay";
    this.overlay.setAttribute("role", "dialog");
    this.overlay.setAttribute("aria-modal", "true");
    this.overlay.setAttribute("aria-label", "Customize Hero");

    const panel = el("div", "customizer-panel boxed-panel");
    const title = el("div", "modal-title-box");
    title.appendChild(el("h2", "", "Customize Hero"));
    panel.appendChild(title);

    const previews = el("div", "hero-previews");
    this.front = this._preview(previews, "Front", "hero-preview-front");
    this.face = this._preview(previews, "Face", "hero-preview-face", true);
    this.back = this._preview(previews, "Back", "hero-preview-back");
    panel.appendChild(previews);

    this.options = el("div", "hero-options");
    panel.appendChild(this.options);

    this.choices = [];
    // One-tap look presets
    const presetSection = el("div", "hero-choice");
    presetSection.id = "hero-preset-section";
    const pHead = el("div", "hero-palette-head");
    pHead.appendChild(el("div", "hero-label", "Look Preset"));
    this.presetCurrent = el("div", "hero-current");
    this.presetCurrent.id = "hero-preset-current";
    pHead.appendChild(this.presetCurrent);
    presetSection.appendChild(pHead);
    const pGrid = el("div", "hero-choice-grid hero-choice-preset");
    this.presetBtn = button("Blake", "hero-choice-btn", "hero-preset-blake", () => {
      Object.assign(this.draft, BLAKE_PRESET);
      this.render();
    });
    this.presetBtn.setAttribute("aria-label", "Look Preset: Blake");
    pGrid.appendChild(this.presetBtn);
    presetSection.appendChild(pGrid);
    this.options.appendChild(presetSection);

    this._choice("race", "Race", RACES, (id) => {
      this.draft.race = id;
      // Switching race picks a natural skin tone for that race.
      const skins = RACE_SKINS[id];
      if (skins && !skins.includes(this.draft.skin)) this.draft.skin = skins[Math.floor(skins.length / 2)];
    });
    this._choice("style", "Style", STYLES, (id) => {
      this.draft.style = id;
      if (id === "feminine" && this.draft.hairStyle === 0) this.draft.hairStyle = 9;
    });
    this._choice("build", "Body Build", BUILDS, (id) => { this.draft.build = id; });
    this._choice("armor", "Armor", ARMORS, (id) => { this.draft.armor = id; });
    this._choice("beard", "Facial Hair", BEARDS, (id) => { this.draft.beard = id; });
    this._choice("headwear", "Headwear", HEADWEAR, (id) => { this.draft.headwear = id; });

    const heightRow = el("div", "hero-height-row");
    heightRow.appendChild(el("div", "hero-label", "Height Scale"));
    const hctl = el("div", "hero-height-controls");
    const hDown = button("-", "hero-step", "hero-height-down", () => this.stepHeight(-1));
    hDown.setAttribute("aria-label", "Shorter");
    this.heightInput = el("input", "hero-height-slider");
    this.heightInput.type = "range";
    this.heightInput.min = "1";
    this.heightInput.max = "5";
    this.heightInput.step = "1";
    this.heightInput.id = "hero-height";
    this.heightInput.setAttribute("aria-label", "Height Scale 1 to 5");
    this.heightInput.addEventListener("input", () => {
      this.draft.heightScale = Math.max(1, Math.min(5, Number(this.heightInput.value) || 3));
      this.render();
    });
    const hUp = button("+", "hero-step", "hero-height-up", () => this.stepHeight(1));
    hUp.setAttribute("aria-label", "Taller");
    hctl.append(hDown, this.heightInput, hUp);
    this.heightLabel = el("div", "hero-count hero-height-label");
    this.heightLabel.id = "hero-height-label";
    heightRow.append(hctl, this.heightLabel);
    this.options.appendChild(heightRow);

    const features = el("div", "hero-features");
    this.counters = {};
    for (const [key, label] of [["eyes", "Eyes"], ["mouth", "Mouth"], ["nose", "Nose"]]) {
      const row = el("div", "hero-feature-row");
      row.appendChild(el("div", "hero-label", label));
      const prev = button("Prev", "hero-step", "hero-" + key + "-prev", () => this.step(key, -1));
      prev.setAttribute("aria-label", "Previous " + label.toLowerCase());
      const count = el("div", "hero-count");
      count.id = "hero-" + key + "-count";
      const next = button("Next", "hero-step", "hero-" + key + "-next", () => this.step(key, 1));
      next.setAttribute("aria-label", "Next " + label.toLowerCase());
      row.append(prev, count, next);
      this.counters[key] = count;
      features.appendChild(row);
    }
    this.options.appendChild(features);

    const hairRow = el("div", "hero-feature-row hero-hair-row");
    hairRow.appendChild(el("div", "hero-label", "Hair Style"));
    const hp = button("Prev", "hero-step", "hero-hair-prev", () => this.stepHair(-1));
    hp.setAttribute("aria-label", "Previous hair style");
    this.hairName = el("div", "hero-count");
    this.hairName.id = "hero-hair-name";
    const hn = button("Next", "hero-step", "hero-hair-next", () => this.stepHair(1));
    hn.setAttribute("aria-label", "Next hair style");
    hairRow.append(hp, this.hairName, hn);
    this.options.appendChild(hairRow);

    this.swatches = [];
    this._palette("skin", "Skin Tone", SKINS);
    this._palette("hairColor", "Hair Color", HAIRS);
    this._palette("tunic", "Tunic / Jacket Color", TUNICS);

    // ---- Weapon Colors tab (primary + trim per weapon), applied live.
    this.wcWeapon = "crossbow";
    const tabs = el("div", "customizer-tabs");
    tabs.id = "customizer-tabs";
    this.tabHero = button("Hero", "customizer-tab selected", "tab-hero", () => this.showTab("hero"));
    this.tabColors = button("Weapon Colors", "customizer-tab", "tab-weapon-colors", () => this.showTab("colors"));
    tabs.append(this.tabHero, this.tabColors);
    title.after(tabs);

    this.wcPanel = el("div", "weapon-colors hidden");
    this.wcPanel.id = "weapon-colors";
    const prevWrap = el("div", "wc-preview-wrap");
    this.wcPreview = el("canvas", "wc-preview");
    this.wcPreview.id = "wc-preview";
    this.wcPreview.width = 512;
    this.wcPreview.height = 512;
    this.wcPreview.setAttribute("aria-label", "Weapon color preview");
    this.wcName = el("div", "wc-name", "Crossbow");
    this.wcName.id = "wc-name";
    prevWrap.append(this.wcPreview, this.wcName);
    this.wcPanel.appendChild(prevWrap);

    const wgrid = el("div", "wc-weapons");
    wgrid.id = "wc-weapons";
    this.wcWeaponBtns = [];
    for (const w of COLOR_WEAPONS) {
      const b = button(w.name, "hero-choice-btn wc-weapon", "wc-weapon-" + w.id, () => {
        this.wcWeapon = w.id;
        this.renderWeaponColors();
      });
      wgrid.appendChild(b);
      this.wcWeaponBtns.push({ b, id: w.id });
    }
    this.wcPanel.appendChild(wgrid);

    this.wcPanel.appendChild(el("div", "hero-label", "Preset Finishes"));
    const pgrid = el("div", "wc-presets");
    this.wcPresetBtns = [];
    for (const p of COLOR_PRESETS) {
      const b = button("", "wc-preset", "wc-preset-" + p.id, () => {
        this.setWeaponColor(this.wcWeapon, { primary: p.primary, trim: p.trim });
      });
      const sw = el("span", "wc-preset-swatches");
      const s1 = el("span", "wc-dot"); s1.style.background = p.primary;
      const s2 = el("span", "wc-dot"); s2.style.background = p.trim;
      sw.append(s1, s2);
      b.append(sw, el("span", "wc-preset-name", p.name));
      b.setAttribute("aria-label", "Preset: " + p.name);
      pgrid.appendChild(b);
      this.wcPresetBtns.push({ b, p });
    }
    this.wcPanel.appendChild(pgrid);

    const pickers = el("div", "wc-pickers");
    const mk = (label, key, id) => {
      const lab = el("label", "wc-picker");
      lab.appendChild(el("span", "", label));
      const inp = el("input", "wc-color-input");
      inp.type = "color";
      inp.id = id;
      inp.addEventListener("input", () => {
        const cur = this.currentWeaponColor(this.wcWeapon);
        this.setWeaponColor(this.wcWeapon, { ...cur, [key]: inp.value });
      });
      lab.appendChild(inp);
      pickers.appendChild(lab);
      return inp;
    };
    this.wcPrimary = mk("Primary (body / wood / blade)", "primary", "wc-primary");
    this.wcTrim = mk("Trim (gilding / hilt / fittings)", "trim", "wc-trim");
    this.wcPanel.appendChild(pickers);
    const wcFoot = el("div", "wc-foot");
    wcFoot.append(
      button("Reset This Weapon", "btn-stone", "wc-reset", () => this.setWeaponColor(this.wcWeapon, null)),
      button("Remap HUD", "btn-wood", "wc-open-remap", () => { this.close(); this.cb.onRemap?.(); }),
    );
    this.wcPanel.appendChild(wcFoot);
    this.options.after(this.wcPanel);
    this.wcColors = {};

    this.error = el("div", "hero-error hidden");
    panel.appendChild(this.error);

    const footer = el("div", "hero-footer");
    footer.append(
      button("Randomize", "btn-stone", "hero-randomize", () => {
        this.draft = randomHero();
        this.render();
      }),
      button("Cancel", "btn-wood", "hero-cancel", () => this.close()),
      button("Save & Close", "btn-gold", "hero-save", () => this.save()),
    );
    panel.appendChild(footer);
    this.overlay.appendChild(panel);
    document.body.appendChild(this.overlay);

    window.addEventListener("keydown", (e) => {
      if (this.isOpen && e.code === "Escape") {
        e.preventDefault();
        this.close();
      }
    });
  }

  _preview(parent, label, id, square = false) {
    const box = el("div", "hero-preview-box");
    const canvas = el("canvas", square ? "hero-face-canvas" : "hero-body-canvas");
    canvas.id = id;
    canvas.width = square ? 52 : CHAR_W;
    canvas.height = square ? 52 : CHAR_H;
    canvas.setAttribute("aria-label", label + " preview");
    box.append(canvas, el("div", "hero-preview-label", label));
    parent.appendChild(box);
    return canvas;
  }

  _choice(key, label, items, onPick) {
    const section = el("div", "hero-choice");
    section.id = "hero-" + key + "-section";
    const head = el("div", "hero-palette-head");
    head.appendChild(el("div", "hero-label", label));
    const current = el("div", "hero-current");
    current.id = "hero-" + key + "-current";
    head.appendChild(current);
    section.appendChild(head);
    const grid = el("div", "hero-choice-grid hero-choice-" + key);
    const buttons = [];
    for (const item of items) {
      const b = button(item.name, "hero-choice-btn", "hero-" + key + "-" + item.id, () => {
        onPick(item.id);
        this.render();
      });
      b.dataset.value = item.id;
      if (item.lore) b.title = item.lore;
      grid.appendChild(b);
      buttons.push({ b, id: item.id, name: item.name });
    }
    section.appendChild(grid);
    this.options.appendChild(section);
    this.choices.push({ key, current, buttons });
  }

  _palette(key, label, colors) {
    const section = el("div", "hero-palette");
    const head = el("div", "hero-palette-head");
    head.appendChild(el("div", "hero-label", label));
    const current = el("div", "hero-current");
    head.appendChild(current);
    section.appendChild(head);
    const grid = el("div", "hero-swatches");
    const items = [];
    colors.forEach(([name, color], i) => {
      const b = button("", "hero-swatch", "hero-" + key + "-" + i, () => {
        this.draft[key] = color;
        this.render();
      });
      b.style.background = color;
      b.title = name;
      b.setAttribute("aria-label", label + ": " + name);
      b.dataset.color = color;
      grid.appendChild(b);
      items.push({ b, name, color });
    });
    section.appendChild(grid);
    this.options.appendChild(section);
    this.swatches.push({ key, current, items });
  }

  step(key, delta) {
    this.draft[key] = (this.draft[key] + delta + 100) % 100;
    this.render();
  }

  stepHair(delta) {
    const ids = HAIR_STYLE_IDS;
    let i = ids.indexOf(this.draft.hairStyle);
    if (i < 0) i = 0;
    this.draft.hairStyle = ids[(i + delta + ids.length) % ids.length];
    this.render();
  }

  stepHeight(delta) {
    this.draft.heightScale = Math.max(1, Math.min(5, (this.draft.heightScale || 3) + delta));
    this.render();
  }

  showTab(which) {
    this.tab = which === "colors" ? "colors" : "hero";
    const colors = this.tab === "colors";
    this.options.classList.toggle("hidden", colors);
    this.wcPanel.classList.toggle("hidden", !colors);
    this.overlay.querySelector(".hero-previews")?.classList.toggle("wc-compact", colors);
    this.tabHero.classList.toggle("selected", !colors);
    this.tabColors.classList.toggle("selected", colors);
    if (colors) {
      this.wcColors = cleanWeaponColors(this.cb.getWeaponColors?.() || {});
      this.renderWeaponColors();
    }
  }

  currentWeaponColor(id) {
    const c = this.wcColors[id];
    if (c) return { ...c };
    const defaults = {
      sword: ["#d5dbe0", "#c9a24a"], dagger: ["#d5dbe0", "#c9a24a"], knives: ["#d5dbe0", "#6b4526"],
      axe: ["#7a5230", "#c5ccd2"], throwaxe: ["#7a5230", "#c5ccd2"], halberd: ["#7a5230", "#c5ccd2"],
      mace: ["#6b4526", "#aab2b8"], bow: ["#8a5a30", "#5e3c22"], crossbow: ["#7a5230", "#6b4526"], staff: ["#7a5230", "#c9a24a"],
    }[id] || ["#7a5230", "#c9a24a"];
    return { primary: defaults[0], trim: defaults[1] };
  }

  setWeaponColor(id, color) {
    if (color) this.wcColors[id] = { primary: color.primary.toLowerCase(), trim: color.trim.toLowerCase() };
    else delete this.wcColors[id];
    this.wcColors = cleanWeaponColors(this.wcColors);
    this.cb.setWeaponColors?.(cleanWeaponColors(this.wcColors));
    this.renderWeaponColors();
  }

  renderWeaponColors() {
    const id = this.wcWeapon;
    const cur = this.currentWeaponColor(id);
    this.wcName.textContent = (COLOR_WEAPONS.find((w) => w.id === id) || {}).name || id;
    for (const it of this.wcWeaponBtns) {
      it.b.classList.toggle("selected", it.id === id);
      it.b.classList.toggle("customized", Boolean(this.wcColors[it.id]));
    }
    for (const it of this.wcPresetBtns) {
      const c = this.wcColors[id];
      it.b.classList.toggle("selected", Boolean(c && c.primary === it.p.primary && c.trim === it.p.trim));
    }
    if (this.wcPrimary.value !== cur.primary) this.wcPrimary.value = cur.primary;
    if (this.wcTrim.value !== cur.trim) this.wcTrim.value = cur.trim;
    const stance = ["bow", "crossbow", "knives", "throwaxe"].includes(id) ? "ranged" : id === "staff" ? "magic" : "sword";
    const ctx = this.wcPreview.getContext("2d");
    if (id === "staff") {
      ctx.clearRect(0, 0, 512, 512);
      ctx.save();
      ctx.translate(250, 420);
      ctx.rotate(-0.25);
      // simple staff preview using the first-person painter palette
      ctx.restore();
    }
    drawFirstPerson(ctx, {
      stance: id === "staff" ? "sword" : stance, id: id === "staff" ? "staff" : id,
      t: 0.4, attack: null, walking: false,
      skin: this.draft.skin, sleeve: this.draft.tunic, colors: this.wcColors,
    });
  }

  open() {
    if (this.isOpen) return;
    this.returnFocus = document.activeElement;
    this.draft = getHero();
    this.isOpen = true;
    this.showTab(this.pendingTab || "hero");
    this.pendingTab = null;
    this.error.classList.add("hidden");
    this.overlay.classList.remove("hidden");
    this.options.scrollTop = 0;
    this.render();
    this.overlay.querySelector("#hero-save").focus({ preventScroll: true });
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.overlay.classList.add("hidden");
    this.cb.onClose?.();
    if (this.returnFocus && this.returnFocus.focus) this.returnFocus.focus({ preventScroll: true });
  }

  save() {
    if (!saveHero(this.draft)) {
      this.error.textContent = "Could not save your hero in this browser. Please try again.";
      this.error.classList.remove("hidden");
      return;
    }
    this.cb.onSave?.(getHero());
    this.close();
  }

  render() {
    const front = renderCharacter(this.draft, { view: "front", canvas: this.front });
    renderCharacter(this.draft, { view: "back", canvas: this.back });
    const f = this.face.getContext("2d");
    const draft = this.draft;
    const refined = draft.hairStyle === 15 || (draft.beard && draft.beard !== "none") || draft.headwear === "bandana";
    const faceSize = refined ? 312 : 52;
    if (this.face.width !== faceSize) { this.face.width = faceSize; this.face.height = faceSize; }
    this.face.style.imageRendering = refined ? "auto" : "";
    f.imageSmoothingEnabled = !!refined;
    f.imageSmoothingQuality = "high";
    f.clearRect(0, 0, faceSize, faceSize);
    const crop = headCrop(this.draft);
    const D = refined ? 4 : 1;
    const portrait = refined ? renderCharacter(this.draft, { view: "front", detail: D }) : front;
    f.drawImage(portrait, crop.x * D, crop.y * D, crop.size * D, crop.size * D, 0, 0, faceSize, faceSize);
    for (const key of ["eyes", "mouth", "nose"]) {
      this.counters[key].textContent = (this.draft[key] + 1) + " / 100";
    }
    const hi = HAIR_STYLE_IDS.indexOf(this.draft.hairStyle);
    this.hairName.textContent = hi >= 0 ? HAIR_STYLES[hi] : this.draft.hairStyle === 8 ? "Pilgrim Cap" : HAIR_STYLES[0];
    for (const ch of this.choices) {
      let name = "";
      for (const item of ch.buttons) {
        const selected = item.id === this.draft[ch.key];
        item.b.classList.toggle("selected", selected);
        item.b.setAttribute("aria-pressed", selected ? "true" : "false");
        if (selected) name = item.name;
      }
      ch.current.textContent = name;
    }
    const isBlake = Object.keys(BLAKE_PRESET).every((k) => this.draft[k] === BLAKE_PRESET[k]);
    this.presetBtn.classList.toggle("selected", isBlake);
    this.presetBtn.setAttribute("aria-pressed", isBlake ? "true" : "false");
    this.presetCurrent.textContent = isBlake ? "Blake" : "Custom";
    this.heightInput.value = String(this.draft.heightScale);
    this.heightLabel.textContent = heightLabel(this.draft.race, this.draft.heightScale);
    for (const pal of this.swatches) {
      let selectedName = "";
      for (const item of pal.items) {
        const selected = item.color === this.draft[pal.key];
        item.b.classList.toggle("selected", selected);
        item.b.setAttribute("aria-pressed", selected ? "true" : "false");
        if (selected) selectedName = item.name;
      }
      pal.current.textContent = selectedName;
    }
  }
}
