// A World of Ronan — first-person hand-painted 90s cel hands and weapons.
// Bold ink outlines, flat two-tone shading, animated for every weapon and spell.

const INK = "#16110d";

function inkFill(ctx, fill, lw = 4) {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();
}

function shadeRight(ctx, pathFn, color) {
  ctx.save();
  ctx.beginPath();
  pathFn(ctx);
  ctx.clip();
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 512, 512);
  ctx.restore();
}

function forearm(ctx, x, y, ang, skin, sleeve) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  // sleeve
  ctx.beginPath();
  ctx.moveTo(-46, 40);
  ctx.lineTo(46, 40);
  ctx.lineTo(38, 150);
  ctx.lineTo(-40, 150);
  ctx.closePath();
  inkFill(ctx, sleeve, 5);
  ctx.fillStyle = "#00000022";
  ctx.fillRect(12, 46, 26, 100);
  // cuff
  ctx.beginPath();
  ctx.rect(-50, 28, 100, 22);
  inkFill(ctx, "#6b4526", 4);
  // hand
  ctx.beginPath();
  ctx.moveTo(-34, 30);
  ctx.quadraticCurveTo(-42, -10, -28, -36);
  ctx.quadraticCurveTo(-8, -58, 18, -48);
  ctx.quadraticCurveTo(42, -36, 38, -4);
  ctx.quadraticCurveTo(36, 26, 22, 34);
  ctx.closePath();
  inkFill(ctx, skin, 5);
  // fingers
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  for (const fx of [-16, -2, 12]) {
    ctx.beginPath();
    ctx.moveTo(fx, -40);
    ctx.quadraticCurveTo(fx + 2, -18, fx, -2);
    ctx.stroke();
  }
  // thumb
  ctx.beginPath();
  ctx.moveTo(-30, -8);
  ctx.quadraticCurveTo(-52, -16, -46, -34);
  ctx.quadraticCurveTo(-36, -42, -24, -28);
  ctx.closePath();
  inkFill(ctx, skin, 4);
  // cel shadow on hand
  ctx.fillStyle = "rgba(40, 24, 16, 0.22)";
  ctx.beginPath();
  ctx.moveTo(16, -40);
  ctx.quadraticCurveTo(36, -20, 28, 16);
  ctx.lineTo(14, 20);
  ctx.quadraticCurveTo(22, -10, 16, -40);
  ctx.fill();
  ctx.restore();
}

let WC = null;
function blade(ctx, id) {
  const cc = WC && WC[id];
  const P1 = (d) => (cc && cc.primary) || d;
  const T1 = (d) => (cc && cc.trim) || d;
  ctx.lineJoin = "round";
  if (id === "axe") {
    ctx.beginPath(); ctx.rect(-9, -250, 18, 300); inkFill(ctx, P1("#7a5230"), 5);
    ctx.beginPath();
    ctx.moveTo(6, -250);
    ctx.quadraticCurveTo(78, -268, 92, -210);
    ctx.quadraticCurveTo(70, -168, 8, -176);
    ctx.closePath();
    inkFill(ctx, T1("#c5ccd2"), 5);
    ctx.fillStyle = "#8e979e";
    ctx.beginPath(); ctx.moveTo(40, -236); ctx.quadraticCurveTo(70, -220, 62, -190); ctx.lineTo(46, -196); ctx.closePath(); ctx.fill();
  } else if (id === "mace") {
    ctx.beginPath(); ctx.rect(-9, -210, 18, 270); inkFill(ctx, P1("#6b4526"), 5);
    ctx.beginPath(); ctx.arc(0, -236, 42, 0, Math.PI * 2); inkFill(ctx, T1("#aab2b8"), 5);
    ctx.fillStyle = "#7d868e";
    ctx.beginPath(); ctx.arc(14, -226, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#d5dbe0";
    for (const a of [-0.8, 0, 0.8, 2.2, 3.6]) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 36, -236 + Math.sin(a) * 36);
      ctx.lineTo(Math.cos(a) * 56, -236 + Math.sin(a) * 56);
      ctx.lineTo(Math.cos(a + 0.25) * 36, -236 + Math.sin(a + 0.25) * 36);
      ctx.closePath(); inkFill(ctx, "#c5ccd2", 3);
    }
  } else if (id === "halberd") {
    ctx.beginPath(); ctx.rect(-8, -330, 16, 400); inkFill(ctx, P1("#7a5230"), 5);
    ctx.beginPath();
    ctx.moveTo(0, -400); ctx.lineTo(16, -330); ctx.lineTo(-16, -330); ctx.closePath();
    inkFill(ctx, T1("#d5dbe0"), 5);
    ctx.beginPath();
    ctx.moveTo(8, -326);
    ctx.quadraticCurveTo(86, -310, 70, -250);
    ctx.quadraticCurveTo(36, -262, 8, -250);
    ctx.closePath();
    inkFill(ctx, T1("#c5ccd2"), 5);
    ctx.beginPath();
    ctx.moveTo(-8, -318); ctx.lineTo(-48, -300); ctx.lineTo(-8, -276); ctx.closePath();
    inkFill(ctx, T1("#b7c0c6"), 4);
  } else if (id === "knives") {
    ctx.beginPath();
    ctx.moveTo(-10, 10); ctx.lineTo(10, 10); ctx.lineTo(7, -120); ctx.lineTo(0, -156); ctx.lineTo(-7, -120);
    ctx.closePath(); inkFill(ctx, P1("#d5dbe0"), 5);
    ctx.beginPath(); ctx.rect(-12, 8, 24, 46); inkFill(ctx, T1("#6b4526"), 4);
  } else if (id === "throwaxe") {
    ctx.beginPath(); ctx.rect(-8, -150, 16, 190); inkFill(ctx, P1("#7a5230"), 5);
    ctx.beginPath();
    ctx.moveTo(6, -150); ctx.quadraticCurveTo(64, -164, 72, -116); ctx.quadraticCurveTo(48, -86, 6, -96);
    ctx.closePath(); inkFill(ctx, T1("#c5ccd2"), 5);
  } else if (id === "dagger") {
    ctx.beginPath();
    ctx.moveTo(-13, -16); ctx.lineTo(13, -16); ctx.lineTo(9, -150); ctx.lineTo(0, -196); ctx.lineTo(-9, -150);
    ctx.closePath(); inkFill(ctx, P1("#d5dbe0"), 5);
    ctx.beginPath(); ctx.rect(-40, -20, 80, 14); inkFill(ctx, T1("#c9a24a"), 4);
    ctx.beginPath(); ctx.rect(-11, -6, 22, 58); inkFill(ctx, T1("#5e3c22"), 4);
    ctx.beginPath(); ctx.arc(0, 58, 12, 0, Math.PI * 2); inkFill(ctx, T1("#c9a24a"), 4);
  } else if (id === "staff") {
    ctx.beginPath(); ctx.rect(-10, -330, 20, 400); inkFill(ctx, P1("#7a5230"), 5);
    ctx.beginPath(); ctx.rect(-14, -250, 28, 16); inkFill(ctx, T1("#c9a24a"), 4);
    ctx.beginPath(); ctx.arc(0, -346, 26, 0, Math.PI * 2); inkFill(ctx, T1("#c9a24a"), 5);
  } else {
    // sword
    ctx.beginPath();
    ctx.moveTo(-16, -20); ctx.lineTo(16, -20); ctx.lineTo(12, -250); ctx.lineTo(0, -292); ctx.lineTo(-12, -250);
    ctx.closePath(); inkFill(ctx, P1("#d5dbe0"), 5);
    ctx.fillStyle = "#9aa3aa";
    ctx.beginPath(); ctx.moveTo(2, -28); ctx.lineTo(8, -240); ctx.lineTo(2, -250); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.rect(-52, -24, 104, 16); inkFill(ctx, T1("#c9a24a"), 4);
    ctx.beginPath(); ctx.rect(-12, -8, 24, 62); inkFill(ctx, T1("#5e3c22"), 4);
    ctx.beginPath(); ctx.arc(0, 62, 14, 0, Math.PI * 2); inkFill(ctx, T1("#c9a24a"), 4);
  }
}

function bow(ctx, pull) {
  const cc = WC && WC.bow;
  const P1 = (d) => (cc && cc.primary) || d;
  const T1 = (d) => (cc && cc.trim) || d;
  ctx.strokeStyle = INK; ctx.lineWidth = 16; ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(-10, 0, 150, -1.15, 1.15); ctx.stroke();
  ctx.strokeStyle = P1("#8a5a30"); ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(-10, 0, 150, -1.15, 1.15); ctx.stroke();
  if (cc) {
    ctx.strokeStyle = T1("#5e3c22"); ctx.lineWidth = 12;
    ctx.beginPath(); ctx.arc(-10, 0, 150, -0.2, 0.2); ctx.stroke();
    for (const an of [-1.0, 1.0]) { ctx.beginPath(); ctx.arc(-10, 0, 150, an - 0.06, an + 0.06); ctx.stroke(); }
  }
  const tipX = -10 + Math.cos(1.15) * 150;
  const topY = -Math.sin(1.15) * 150;
  ctx.strokeStyle = "#efe6d2"; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(tipX, topY);
  ctx.lineTo(tipX - pull, 0);
  ctx.lineTo(tipX, -topY);
  ctx.stroke();
  if (pull > 8) {
    ctx.strokeStyle = INK; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(tipX - pull, 0); ctx.lineTo(tipX + 70, 0); ctx.stroke();
    ctx.strokeStyle = "#b08a50"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(tipX - pull, 0); ctx.lineTo(tipX + 70, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tipX + 70, 0); ctx.lineTo(tipX + 54, -8); ctx.lineTo(tipX + 54, 8); ctx.closePath();
    inkFill(ctx, "#c5ccd2", 3);
  }
}

function crossbow(ctx, recoil) {
  const cc = WC && WC.crossbow;
  const P1 = (d) => (cc && cc.primary) || d;
  const T1 = (d) => (cc && cc.trim) || d;
  ctx.save();
  ctx.translate(0, recoil);
  ctx.beginPath(); ctx.rect(-16, -30, 32, 190); inkFill(ctx, P1("#7a5230"), 5);
  // gilded bands on the stock
  if (cc) { ctx.fillStyle = T1("#5e3c22"); ctx.fillRect(-16, 20, 32, 10); ctx.fillRect(-16, 70, 32, 10); }
  ctx.beginPath(); ctx.rect(-22, 120, 44, 70); inkFill(ctx, cc ? T1("#5e3c22") : "#5e3c22", 5);
  ctx.strokeStyle = INK; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(-120, -30); ctx.quadraticCurveTo(0, -78, 120, -30); ctx.stroke();
  ctx.strokeStyle = T1("#6b4526"); ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(-120, -30); ctx.quadraticCurveTo(0, -78, 120, -30); ctx.stroke();
  ctx.strokeStyle = "#efe6d2"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-116, -30); ctx.lineTo(0, -8); ctx.lineTo(116, -30); ctx.stroke();
  ctx.beginPath(); ctx.rect(-4, -70, 8, 70); inkFill(ctx, "#c5ccd2", 3);
  ctx.restore();
}

function sigil(ctx, x, y, r, color, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t * 1.4);
  ctx.strokeStyle = INK; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = Math.cos(a) * r * 0.7, py = Math.sin(a) * r * 0.7;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath(); ctx.stroke();
  ctx.restore();
}

function boltLine(ctx, pts, color, lw) {
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.strokeStyle = INK; ctx.lineWidth = lw + 5;
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = lw;
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
}

function magicFx(ctx, element, stage, t, cx, cy) {
  if (element === "lightning") {
    const wob = Math.sin(t * 30) * 8;
    boltLine(ctx, [[cx - 70, cy + 20], [cx - 40, cy - 10 + wob], [cx - 58, cy - 28], [cx - 20, cy - 60]], "#f2d23a", 6);
    boltLine(ctx, [[cx + 70, cy + 16], [cx + 42, cy - 8 - wob], [cx + 60, cy - 30], [cx + 24, cy - 64]], "#f2d23a", 6);
    if (stage === 0) sigil(ctx, cx, cy - 10, 46, "#f2d23a", t);
    if (stage >= 1) {
      boltLine(ctx, [[cx, cy], [cx + 18, cy - 70], [cx - 10, cy - 100], [cx + 16, cy - 180], [cx - 6, cy - 230]], "#f6dc55", 8);
      boltLine(ctx, [[cx - 30, cy - 20], [cx - 70, cy - 90], [cx - 40, cy - 120], [cx - 90, cy - 190]], "#f6dc55", 6);
      boltLine(ctx, [[cx + 30, cy - 20], [cx + 74, cy - 86], [cx + 46, cy - 118], [cx + 96, cy - 186]], "#f6dc55", 6);
    }
    return;
  }
  if (element === "fire") {
    const r = stage === 0 ? 28 : stage === 1 ? 52 : 34;
    const fy = stage === 2 ? cy - 120 : cy - 20;
    ctx.beginPath();
    ctx.moveTo(cx - r, fy + r * 0.3);
    ctx.quadraticCurveTo(cx - r * 1.2, fy - r * 0.7, cx - r * 0.3, fy - r);
    ctx.quadraticCurveTo(cx - r * 0.1, fy - r * 2.1, cx + r * 0.2, fy - r * 2.3);
    ctx.quadraticCurveTo(cx + r * 0.6, fy - r * 1.1, cx + r, fy - r * 0.6);
    ctx.quadraticCurveTo(cx + r * 1.2, fy + r * 0.4, cx, fy + r);
    ctx.closePath();
    inkFill(ctx, "#e0642a", 5);
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.35, fy + r * 0.2);
    ctx.quadraticCurveTo(cx, fy - r, cx + r * 0.15, fy - r * 1.2);
    ctx.quadraticCurveTo(cx + r * 0.5, fy - r * 0.1, cx + r * 0.2, fy + r * 0.4);
    ctx.closePath();
    ctx.fillStyle = "#f0b43a"; ctx.fill();
    if (stage === 0) sigil(ctx, cx, cy + 30, 54, "#e0642a", t);
    if (stage === 2) {
      boltLine(ctx, [[cx - 16, fy + 50], [cx - 28, fy + 110]], "#e0642a", 6);
      boltLine(ctx, [[cx + 18, fy + 46], [cx + 30, fy + 116]], "#f0b43a", 6);
    }
    return;
  }
  if (element === "ice") {
    if (stage === 0) sigil(ctx, cx, cy, 50, "#8fd0ea", t);
    const n = stage === 0 ? 4 : 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + t;
      const rad = stage === 2 ? 78 : 56;
      const x = cx + Math.cos(a) * rad;
      const y = cy - (stage === 2 ? 70 : 8) + Math.sin(a) * rad * 0.65;
      ctx.beginPath();
      ctx.moveTo(x, y - 22); ctx.lineTo(x + 10, y); ctx.lineTo(x, y + 12); ctx.lineTo(x - 10, y);
      ctx.closePath(); inkFill(ctx, "#c5ebf6", 4);
    }
    ctx.strokeStyle = "#e7f6fb"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(cx - 40, cy + 24, 22, 0.2, 3.6); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 46, cy + 16, 18, 3.2, 6.2); ctx.stroke();
    return;
  }
  if (element === "poison") {
    if (stage === 0) sigil(ctx, cx, cy, 50, "#6fae3c", t);
    const cy2 = stage === 2 ? cy - 90 : cy - 10;
    for (const [dx, dy, r] of [[-28, 8, 26], [24, 0, 32], [0, -26, 24], [8, 22, 20]]) {
      ctx.beginPath(); ctx.arc(cx + dx, cy2 + dy, r, 0, Math.PI * 2); inkFill(ctx, "#6fae3c", 5);
    }
    ctx.fillStyle = "#3e6e24";
    ctx.beginPath(); ctx.arc(cx + 16, cy2 - 4, 10, 0, Math.PI * 2); ctx.fill();
    for (const [dx, dy] of [[-52, 36], [58, 30], [-16, 58], [34, 62]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx, cy2 + dy - 14);
      ctx.quadraticCurveTo(cx + dx + 10, cy2 + dy + 4, cx + dx, cy2 + dy + 12);
      ctx.quadraticCurveTo(cx + dx - 10, cy2 + dy + 4, cx + dx, cy2 + dy - 14);
      inkFill(ctx, "#8ccf4a", 3);
    }
    return;
  }
  const col = { heal: "#d8b04a", shield: "#4a78b8", summon: "#8a8a7a", tornado: "#9ab8b0" }[element] || "#d8b04a";
  sigil(ctx, cx, cy - (stage === 2 ? 40 : 0), stage === 0 ? 40 : 62, col, t);
  if (element === "heal") {
    ctx.fillStyle = "#f3e2a0";
    ctx.fillRect(cx - 8, cy - 36, 16, 64);
    ctx.fillRect(cx - 32, cy - 10, 64, 16);
    ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.strokeRect(cx - 8, cy - 36, 16, 64);
    ctx.strokeRect(cx - 32, cy - 10, 64, 16);
  } else if (element === "shield") {
    ctx.beginPath();
    ctx.moveTo(cx - 30, cy - 28); ctx.lineTo(cx + 30, cy - 28); ctx.lineTo(cx + 24, cy + 10);
    ctx.quadraticCurveTo(cx, cy + 46, cx - 24, cy + 10); ctx.closePath();
    inkFill(ctx, "#6f98cc", 4);
  } else if (element === "summon") {
    ctx.beginPath(); ctx.arc(cx, cy - 8, 26, Math.PI, 0); inkFill(ctx, "#e6e0cc", 4);
    ctx.fillStyle = INK;
    ctx.fillRect(cx - 14, cy - 14, 9, 9);
    ctx.fillRect(cx + 6, cy - 14, 9, 9);
    ctx.fillRect(cx - 16, cy + 12, 32, 12);
  } else {
    ctx.strokeStyle = INK; ctx.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(cx, cy - 30 + i * 18, 48 - i * 9, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

/**
 * Draw the first-person foreground.
 * opts: { stance, id, t, attack (0..1 or null), walking, skin, sleeve }
 */
export function drawFirstPerson(ctx, opts) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.clearRect(0, 0, W, H);
  const t = opts.t || 0;
  WC = opts.colors || null;
  const stance = opts.stance || "sword";
  const id = opts.id || "sword";
  const skin = opts.skin || "#e6b087";
  const sleeve = opts.sleeve || "#3e6b45";
  const attack = opts.attack;
  const stage = attack == null ? -1 : attack < 0.34 ? 0 : attack < 0.68 ? 1 : 2;
  const sway = Math.sin(t * 1.7) * 6;
  const bob = opts.walking ? Math.sin(t * 9) * 10 : Math.sin(t * 2.1) * 3;

  ctx.save();
  ctx.translate(sway, bob);

  if (stance === "magic" || stance === "support" || stance === "spellsword" && false) {
    const lift = stage === 1 ? -36 : stage === 2 ? -58 : stage === 0 ? -10 : 0;
    forearm(ctx, 150, 390 + lift, -0.35, skin, sleeve);
    forearm(ctx, 370, 390 + lift, 0.35, skin, sleeve);
    if (stage >= 0) magicFx(ctx, id, stage, t, 260, 250 + lift);
    else {
      // idle: faint ready sigil
      ctx.globalAlpha = 0.0;
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    return;
  }

  if (stance === "ranged" && id === "bow") {
    const pull = stage === 0 ? 46 : stage === 1 ? 8 : 0;
    ctx.save();
    ctx.translate(280, 250);
    bow(ctx, pull);
    ctx.restore();
    forearm(ctx, 230, 340, -0.15, skin, sleeve);
    forearm(ctx, 340 - pull * 0.4, 330, 0.4, skin, sleeve);
    ctx.restore();
    return;
  }
  if (stance === "ranged" && id === "crossbow") {
    const recoil = stage === 1 ? 18 : 0;
    ctx.save();
    ctx.translate(270, 230 + recoil);
    crossbow(ctx, 0);
    ctx.restore();
    forearm(ctx, 210, 430, -0.3, skin, sleeve);
    forearm(ctx, 340, 440, 0.25, skin, sleeve);
    ctx.restore();
    return;
  }
  if (stance === "ranged") {
    const cock = stage === 0 ? -0.7 : stage >= 1 ? 0.8 : -0.15;
    const fly = stage === 2 ? -80 : 0;
    ctx.save();
    ctx.translate(340, 390 + fly);
    ctx.rotate(cock);
    blade(ctx, id === "throwaxe" ? "throwaxe" : "knives");
    ctx.restore();
    forearm(ctx, 340, 420 - (stage === 0 ? 20 : 0), 0.15 + cock * 0.2, skin, sleeve);
    ctx.restore();
    return;
  }

  // melee
  let ang = -0.55;
  let ox = 340, oy = 300;
  if (stage === 0) { ang = -1.15; ox = 390; oy = 280; }
  if (stage === 1) { ang = 0.85; ox = 250; oy = 250; }
  if (stage === 2) { ang = 1.35; ox = 190; oy = 310; }
  if (id === "halberd" && stage === 1) ang = 0.15; // thrust
  ctx.save();
  ctx.translate(ox, oy + 118);
  ctx.rotate(ang);
  blade(ctx, id);
  ctx.restore();
  forearm(ctx, ox + 10, oy + 120, ang * 0.25 + 0.15, skin, sleeve);
  if (stage === 1) {
    ctx.strokeStyle = "#f4ecd8"; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(250, 230, 150, -2.2, -0.4); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(250, 230, 160, -2.1, -0.5); ctx.stroke();
  }
  ctx.restore();
}
