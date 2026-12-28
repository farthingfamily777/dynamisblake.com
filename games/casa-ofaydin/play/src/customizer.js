// Casa O'Faydin — Hero Customizer
import { audio } from "./audio.js";
import {
  HAIR_STYLES, HAIRS, SKINS, TUNICS,
  getHero, saveHero, randomHero, renderCharacter,
} from "./hero.js";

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
    this._palette("tunic", "Tunic Color", TUNICS);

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
    canvas.width = square ? 52 : 64;
    canvas.height = square ? 52 : 96;
    canvas.setAttribute("aria-label", label + " preview");
    box.append(canvas, el("div", "hero-preview-label", label));
    parent.appendChild(box);
    return canvas;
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
    this.draft.hairStyle = (this.draft.hairStyle + delta + HAIR_STYLES.length) % HAIR_STYLES.length;
    this.render();
  }

  open() {
    if (this.isOpen) return;
    this.returnFocus = document.activeElement;
    this.draft = getHero();
    this.isOpen = true;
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
    f.imageSmoothingEnabled = false;
    f.clearRect(0, 0, 52, 52);
    f.drawImage(front, 6, 0, 52, 52, 0, 0, 52, 52);
    for (const key of ["eyes", "mouth", "nose"]) {
      this.counters[key].textContent = (this.draft[key] + 1) + " / 100";
    }
    this.hairName.textContent = HAIR_STYLES[this.draft.hairStyle];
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
