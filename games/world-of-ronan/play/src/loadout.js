// A World of Ronan — unlocked 4-slot HUD loadout and weapon color customizer.
// Any of the four circular HUD buttons can hold any single ability from the whole pool.

export const ABILITY_GROUPS = [
  { id: "melee", name: "Melee", items: [
    { id: "sword", name: "Sword", desc: "Fast, balanced slash" },
    { id: "axe", name: "Axe", desc: "Heavy cleave" },
    { id: "mace", name: "Mace", desc: "Stuns and knocks foes back" },
    { id: "halberd", name: "Halberd", desc: "Long sweeping reach" },
    { id: "dagger", name: "Dagger", desc: "Quick close stab" },
    { id: "spellsword", name: "Spellsword", desc: "Sword slash plus your magic" },
  ] },
  { id: "ranged", name: "Ranged & Throwing", items: [
    { id: "bow", name: "Bow & Arrow", desc: "Classic arrow shot" },
    { id: "crossbow", name: "Crossbow", desc: "Very fast bolt" },
    { id: "knives", name: "Throwing Knives", desc: "Fast, light throw" },
    { id: "throwaxe", name: "Throwing Axes", desc: "Heavy spinning axe" },
  ] },
  { id: "magic", name: "Elemental Magic", items: [
    { id: "fire", name: "Fireball", desc: "Fireball and fiery explosion" },
    { id: "lightning", name: "Lightning", desc: "Crackling lightning from your hands" },
    { id: "ice", name: "Frost", desc: "Frost shard that slows foes" },
    { id: "poison", name: "Poison", desc: "Poison cloud over time" },
  ] },
  { id: "summon", name: "Necromancer Summons", items: [
    { id: "summon", name: "Summon Skeleton", desc: "Bone warrior fights beside you" },
    { id: "bonearcher", name: "Summon Bone Archer", desc: "Skeleton archer shoots nearby foes" },
    { id: "wraith", name: "Summon Wraith", desc: "Ghost that chills and drains foes" },
    { id: "boneknight", name: "Summon Bone Knight", desc: "Armored skeleton with heavy blows" },
  ] },
  { id: "bard", name: "Bard Songs", items: [
    { id: "hymn", name: "Battle Hymn", desc: "Boosts your attack damage" },
    { id: "charm", name: "Charm Ballad", desc: "Warms neighbors and calms nearby foes" },
    { id: "ward", name: "Ward Chant", desc: "Musical barrier that shields you" },
    { id: "dirge", name: "Dirge of Ruin", desc: "Dark chord that hurts nearby foes" },
  ] },
  { id: "support", name: "Support Spells", items: [
    { id: "heal", name: "Healing Spell", desc: "Restore 35 health" },
    { id: "shield", name: "Shield Spell", desc: "Protect yourself for 15 seconds" },
    { id: "tornado", name: "Tornado Circle", desc: "Damage and push back nearby foes" },
  ] },
];

export const ABILITIES = {};
for (const g of ABILITY_GROUPS) for (const it of g.items) ABILITIES[it.id] = { ...it, group: g.id };

export const HUD_BUTTON_IDS = ["btn-weapon-sword", "btn-weapon-magic", "btn-weapon-spellsword", "btn-weapon-support"];
export function defaultHudSlots() { return ["sword", "bow", "lightning", "heal"]; }
export function cleanHudSlots(raw) {
  const out = defaultHudSlots();
  if (Array.isArray(raw)) {
    for (let i = 0; i < 4; i++) if (typeof raw[i] === "string" && ABILITIES[raw[i]]) out[i] = raw[i];
  }
  return out;
}

export function abilityStance(id) {
  const g = ABILITIES[id]?.group;
  if (id === "spellsword") return "spellsword";
  if (g === "melee") return "sword";
  if (g === "ranged") return "ranged";
  if (g === "magic") return "magic";
  return "support";
}

// ---------------------------------------------------------------- weapon colors
export const COLOR_WEAPONS = [
  { id: "sword", name: "Sword" }, { id: "axe", name: "Axe" }, { id: "mace", name: "Mace" },
  { id: "halberd", name: "Halberd" }, { id: "dagger", name: "Dagger" }, { id: "bow", name: "Bow" },
  { id: "crossbow", name: "Crossbow" }, { id: "knives", name: "Throwing Knives" },
  { id: "throwaxe", name: "Throwing Axes" }, { id: "staff", name: "Staff" },
];

export const COLOR_PRESETS = [
  { id: "gilded", name: "Gold & Black Gilded", primary: "#d4a93a", trim: "#1b1714" },
  { id: "cherry", name: "Cherry Red Wood", primary: "#a3232c", trim: "#5a321c" },
  { id: "brass", name: "Royal Brass", primary: "#b08d3e", trim: "#6e3f24" },
  { id: "shadow", name: "Shadow Steel", primary: "#3b4048", trim: "#1e2126" },
  { id: "frost", name: "Frost Silver", primary: "#d3dce3", trim: "#7fa9c2" },
  { id: "emerald", name: "Emerald Runed", primary: "#1f6b45", trim: "#d4af37" },
];

const HEX = /^#[0-9a-fA-F]{6}$/;
export function cleanWeaponColors(raw) {
  const out = {};
  if (raw && typeof raw === "object") {
    for (const w of COLOR_WEAPONS) {
      const c = raw[w.id];
      if (c && typeof c === "object" && HEX.test(c.primary || "") && HEX.test(c.trim || "")) {
        out[w.id] = { primary: c.primary.toLowerCase(), trim: c.trim.toLowerCase() };
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- icons
const INK = "#16110d";
function bladeShape(c, len, w) {
  c.beginPath(); c.moveTo(-w, 4); c.lineTo(w, 4); c.lineTo(w * 0.8, -len + 6); c.lineTo(0, -len); c.lineTo(-w * 0.8, -len + 6); c.closePath();
}
function fill(c, col) { c.fillStyle = col; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.4; c.lineJoin = "round"; c.stroke(); }

// Draws a crisp matte icon for an ability into a 64x64 canvas context.
export function drawAbilityIcon(c, id, colors = null) {
  c.clearRect(0, 0, 64, 64);
  c.save();
  c.translate(32, 34);
  c.lineCap = "round";
  const wc = colors && colors[id];
  const prim = wc ? wc.primary : null, trim = wc ? wc.trim : null;
  const a = ABILITIES[id];
  const g = a ? a.group : "melee";
  if (id === "sword" || id === "spellsword" || id === "dagger") {
    c.rotate(id === "dagger" ? 0.5 : 0.6);
    const len = id === "dagger" ? 26 : 44;
    bladeShape(c, len, id === "dagger" ? 5 : 6); fill(c, prim || "#d5dbe0");
    c.beginPath(); c.rect(-15, 3, 30, 5); fill(c, trim || "#c9a24a");
    c.beginPath(); c.rect(-3, 8, 6, 14); fill(c, trim || "#5e3c22");
    if (id === "spellsword") {
      c.rotate(-0.6);
      c.strokeStyle = INK; c.lineWidth = 6;
      c.beginPath(); c.moveTo(-22, 14); c.lineTo(-8, -2); c.lineTo(-16, -6); c.lineTo(2, -24); c.stroke();
      c.strokeStyle = "#f2d23a"; c.lineWidth = 3;
      c.beginPath(); c.moveTo(-22, 14); c.lineTo(-8, -2); c.lineTo(-16, -6); c.lineTo(2, -24); c.stroke();
    }
  } else if (id === "axe" || id === "throwaxe" || id === "halberd") {
    c.rotate(0.55);
    c.beginPath(); c.rect(-3, -28, 6, 56); fill(c, prim || "#7a5230");
    if (id === "halberd") {
      c.beginPath(); c.moveTo(0, -40); c.lineTo(5, -27); c.lineTo(-5, -27); c.closePath(); fill(c, trim || "#d5dbe0");
      c.beginPath(); c.moveTo(3, -26); c.quadraticCurveTo(24, -22, 18, -6); c.lineTo(3, -12); c.closePath(); fill(c, trim || "#c5ccd2");
    } else {
      const s = id === "throwaxe" ? 0.8 : 1;
      c.beginPath(); c.moveTo(2, -27 * s - 2); c.quadraticCurveTo(24 * s, -32 * s, 26 * s, -14 * s); c.quadraticCurveTo(18 * s, -2 * s, 2, -6 * s); c.closePath();
      fill(c, trim || "#c5ccd2");
    }
  } else if (id === "mace") {
    c.rotate(0.5);
    c.beginPath(); c.rect(-3, -14, 6, 42); fill(c, prim || "#6b4526");
    c.beginPath(); c.arc(0, -20, 11, 0, Math.PI * 2); fill(c, trim || "#aab2b8");
    c.fillStyle = trim || "#c5ccd2";
    for (let i = 0; i < 6; i++) { const an = i / 6 * Math.PI * 2; c.fillRect(Math.cos(an) * 12 - 2, -20 + Math.sin(an) * 12 - 2, 4, 4); }
  } else if (id === "bow") {
    c.strokeStyle = INK; c.lineWidth = 8; c.beginPath(); c.arc(-6, 0, 26, -1.2, 1.2); c.stroke();
    c.strokeStyle = prim || "#8a5a30"; c.lineWidth = 4.5; c.beginPath(); c.arc(-6, 0, 26, -1.2, 1.2); c.stroke();
    const tx = -6 + Math.cos(1.2) * 26;
    c.strokeStyle = trim || "#efe6d2"; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(tx, -Math.sin(1.2) * 26); c.lineTo(tx, Math.sin(1.2) * 26); c.stroke();
    c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(-24, 0); c.lineTo(22, 0); c.stroke();
  } else if (id === "crossbow") {
    c.rotate(-0.3);
    c.beginPath(); c.rect(-4, -14, 8, 42); fill(c, prim || "#7a5230");
    c.strokeStyle = INK; c.lineWidth = 8; c.beginPath(); c.moveTo(-26, -12); c.quadraticCurveTo(0, -26, 26, -12); c.stroke();
    c.strokeStyle = trim || "#6b4526"; c.lineWidth = 4.5; c.beginPath(); c.moveTo(-26, -12); c.quadraticCurveTo(0, -26, 26, -12); c.stroke();
    c.strokeStyle = "#efe6d2"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-25, -12); c.lineTo(0, -4); c.lineTo(25, -12); c.stroke();
  } else if (id === "knives") {
    for (const [dx, rot] of [[-9, -0.3], [8, 0.3]]) {
      c.save(); c.translate(dx, 0); c.rotate(rot);
      bladeShape(c, 30, 4); fill(c, prim || "#d5dbe0");
      c.beginPath(); c.rect(-3, 4, 6, 12); fill(c, trim || "#6b4526");
      c.restore();
    }
  } else if (id === "fire") {
    c.beginPath(); c.moveTo(-15, 6); c.quadraticCurveTo(-20, -12, -5, -16); c.quadraticCurveTo(-2, -30, 4, -34);
    c.quadraticCurveTo(8, -18, 16, -10); c.quadraticCurveTo(20, 8, 0, 18); c.quadraticCurveTo(-12, 16, -15, 6); fill(c, "#e0642a");
    c.beginPath(); c.moveTo(-6, 8); c.quadraticCurveTo(-4, -4, 2, -12); c.quadraticCurveTo(8, 0, 5, 10); c.closePath(); c.fillStyle = "#f0b43a"; c.fill();
  } else if (id === "lightning") {
    c.beginPath(); c.moveTo(4, -30); c.lineTo(-14, 2); c.lineTo(-2, 2); c.lineTo(-8, 28); c.lineTo(16, -8); c.lineTo(3, -8); c.closePath(); fill(c, "#f2d23a");
  } else if (id === "ice") {
    for (let i = 0; i < 3; i++) {
      c.save(); c.rotate((i - 1) * 0.5); c.translate((i - 1) * 12, 0);
      c.beginPath(); c.moveTo(0, -26); c.lineTo(7, -4); c.lineTo(0, 22); c.lineTo(-7, -4); c.closePath(); fill(c, "#bfe6f4");
      c.restore();
    }
  } else if (id === "poison") {
    for (const [x, y, r] of [[-9, 2, 11], [9, 0, 12], [0, -10, 10]]) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); fill(c, "#6fae3c"); }
    c.fillStyle = "#3e6e24"; c.beginPath(); c.arc(6, -2, 4, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(0, 12); c.quadraticCurveTo(7, 22, 0, 27); c.quadraticCurveTo(-7, 22, 0, 12); fill(c, "#8ccf4a");
  } else if (g === "summon") {
    if (id === "wraith") {
      c.beginPath(); c.moveTo(-16, 24); c.lineTo(-14, -8); c.quadraticCurveTo(0, -34, 14, -8); c.lineTo(16, 24);
      c.lineTo(8, 16); c.lineTo(0, 24); c.lineTo(-8, 16); c.closePath(); fill(c, "#6d7f8c");
      c.fillStyle = "#bfe6f4"; c.fillRect(-8, -10, 5, 5); c.fillRect(3, -10, 5, 5);
    } else {
      const bone = "#e6e0cc";
      c.beginPath(); c.arc(0, -12, 13, 0, Math.PI * 2); fill(c, bone);
      c.fillStyle = INK; c.fillRect(-8, -15, 5, 6); c.fillRect(3, -15, 5, 6);
      c.beginPath(); c.rect(-7, 1, 14, 6); fill(c, bone);
      if (id === "boneknight") {
        c.beginPath(); c.moveTo(-20, 8); c.lineTo(20, 8); c.lineTo(16, 26); c.lineTo(-16, 26); c.closePath(); fill(c, "#8d959c");
        c.beginPath(); c.moveTo(-15, -20); c.lineTo(0, -32); c.lineTo(15, -20); c.closePath(); fill(c, "#aab2b8");
      } else {
        c.strokeStyle = bone; c.lineWidth = 4;
        for (const y of [10, 17, 24]) { c.beginPath(); c.moveTo(-12, y); c.lineTo(12, y); c.stroke(); }
        c.beginPath(); c.moveTo(0, 6); c.lineTo(0, 27); c.stroke();
      }
      if (id === "bonearcher") {
        c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.arc(14, 6, 18, -1.3, 1.3); c.stroke();
        c.strokeStyle = "#8a5a30"; c.lineWidth = 2.5; c.beginPath(); c.arc(14, 6, 18, -1.3, 1.3); c.stroke();
      }
    }
  } else if (g === "bard") {
    const col = { hymn: "#d8b04a", charm: "#c2557a", ward: "#4a78b8", dirge: "#5b4a78" }[id];
    c.beginPath(); c.arc(0, 0, 27, 0, Math.PI * 2); fill(c, col);
    // musical note
    c.fillStyle = "#f6ecd2"; c.strokeStyle = INK; c.lineWidth = 2;
    c.beginPath(); c.ellipse(-5, 12, 7, 5, -0.3, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillRect(-1, -16, 4, 28);
    c.beginPath(); c.moveTo(3, -16); c.quadraticCurveTo(16, -12, 12, 0); c.quadraticCurveTo(12, -8, 3, -8); c.closePath(); c.fill(); c.stroke();
    if (id === "ward") { c.strokeStyle = "#dcecff"; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 22, 0, Math.PI * 2); c.stroke(); }
    if (id === "dirge") { c.strokeStyle = "#1b1714"; c.lineWidth = 3; c.beginPath(); c.moveTo(-20, 18); c.lineTo(20, -20); c.stroke(); }
  } else if (id === "heal") {
    c.beginPath(); c.arc(0, 0, 26, 0, Math.PI * 2); fill(c, "#efe2b8");
    c.fillStyle = "#c9a24a"; c.fillRect(-5, -18, 10, 36); c.fillRect(-18, -5, 36, 10);
    c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(-5, -18, 10, 36); c.strokeRect(-18, -5, 36, 10);
  } else if (id === "shield") {
    c.beginPath(); c.moveTo(-20, -20); c.lineTo(20, -20); c.lineTo(17, 6); c.quadraticCurveTo(0, 28, -17, 6); c.closePath(); fill(c, "#4a78b8");
    c.fillStyle = "#dcecff"; c.fillRect(-3, -14, 6, 26); c.fillRect(-12, -6, 24, 6);
  } else if (id === "tornado") {
    c.strokeStyle = INK; c.lineWidth = 7;
    for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(0, -20 + i * 12, 24 - i * 5, 5, 0, 0, Math.PI * 2); c.stroke(); }
    c.strokeStyle = "#cfe3e0"; c.lineWidth = 3.5;
    for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(0, -20 + i * 12, 24 - i * 5, 5, 0, 0, Math.PI * 2); c.stroke(); }
  }
  c.restore();
}

export function abilityIconUrl(id, colors = null) {
  const cv = document.createElement("canvas");
  cv.width = 64; cv.height = 64;
  drawAbilityIcon(cv.getContext("2d"), id, colors);
  return cv.toDataURL("image/png");
}
