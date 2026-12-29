// A World of Ronan — first-person weapon hands seen from behind (dorsal view),
// matching the two-handed spell hands: knuckles, fingernails, and gauntlet cuff face the camera.

const INK = "#16110d";

function tone(hex, amt) {
  let h = (typeof hex === "string" && /^#[0-9a-f]{3,8}$/i.test(hex)) ? hex.slice(1) : "e6b087";
  if (h.length === 3) h = h.split("").map(c => c + c).join("");
  const n = parseInt(h.slice(0, 6), 16);
  const out = [16, 8, 0].map(s => {
    const v = (n >> s) & 255;
    const c = amt < 0 ? v * (1 + amt) : v + (255 - v) * amt;
    return Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, "0");
  }).join("");
  return "#" + out.replace(/6{3}/g, "656");
}

function P(d) { return new Path2D(d); }

function shape(ctx, d, fill, shadow = null, shadowPath = null, lw = 4.5) {
  const p = typeof d === "string" ? P(d) : d;
  ctx.fillStyle = fill;
  ctx.fill(p);
  if (shadow && shadowPath) {
    ctx.save();
    ctx.clip(p);
    ctx.fillStyle = shadow;
    ctx.fill(typeof shadowPath === "string" ? P(shadowPath) : shadowPath);
    ctx.restore();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke(p);
}

function line(ctx, d, color = INK, lw = 2.6) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = "round";
  ctx.stroke(typeof d === "string" ? P(d) : d);
}

// Armor looks for sleeves and gauntlets.
export const FP_ARMOR = {
  leather: { sleeve: null, bracer: "#6b4529", bracerD: "#432a19", cuff: "#5c3921", strap: "#805536", metal: "#b89548", kind: "leather" },
  chain:   { sleeve: "#7d848c", bracer: "#8d949c", bracerD: "#5d646c", cuff: "#6c747c", strap: "#9aa1a8", metal: "#c9ced3", kind: "chain" },
  plate:   { sleeve: "#8f979f", bracer: "#a3abb3", bracerD: "#6c747c", cuff: "#7c848c", strap: "#b9c0c6", metal: "#d3d9dd", kind: "plate" },
  robes:   { sleeve: null, bracer: null, bracerD: null, cuff: null, strap: null, metal: null, kind: "robes" },
  rogue:   { sleeve: null, bracer: "#3e2c22", bracerD: "#261a13", cuff: "#33241b", strap: "#54392a", metal: "#9a8a62", kind: "leather" },
};

export function armorLook(armor, tunic) {
  const a = FP_ARMOR[armor] || FP_ARMOR.leather;
  return { ...a, sleeve: a.sleeve || tunic || "#3e6b45", tunic: tunic || "#3e6b45" };
}

// Forearm from the wrist (0,0) down toward +y, exiting the bottom of the screen.
// Armor changes the sleeve and the bracer.
export function drawFpForearm(ctx, skin, tunic, armor = "leather", length = 420) {
  const A = armorLook(armor, tunic);
  const L = Math.max(300, length);
  const sleeve = A.sleeve;
  const sd = tone(sleeve, -0.25);
  shape(ctx, "M -52 112 L 52 112 L 104 " + L + " L -104 " + L + " Z", sleeve, sd,
    "M 16 112 L 120 112 L 120 " + L + " L 32 " + L + " Z", 5);
  if (A.kind === "robes") {
    // Wide mage sleeve with a gold hem band.
    line(ctx, "M -30 140 Q -40 200 -52 " + Math.min(L, 330) + " M 18 142 Q 30 210 40 " + Math.min(L, 340), INK, 3);
  } else {
    line(ctx, "M -22 142 Q -30 190 -40 " + Math.min(L, 310) + " M 20 145 Q 30 200 36 " + Math.min(L, 330), INK, 3);
  }
  if (A.kind === "robes") {
    // Robes: cloth wrist, no leather bracer; a gold-trimmed cuff.
    shape(ctx, "M -40 -4 L 40 -4 L 60 118 Q 0 132 -60 118 Z", sleeve, sd, "M 14 -4 L 70 -4 L 70 140 L 22 140 Z", 5);
    shape(ctx, "M -58 98 Q 0 110 58 98 L 64 122 Q 0 136 -64 122 Z", "#c9a043", "#8f7024", "M 18 98 L 70 98 L 70 140 L 24 140 Z", 4);
    return;
  }
  shape(ctx, "M -35 4 L 35 4 L 57 120 Q 0 134 -57 120 Z", A.bracer, A.bracerD, "M 13 4 L 70 4 L 70 140 L 23 140 Z", 5);
  if (A.kind === "chain") {
    ctx.save();
    ctx.clip(P("M -35 4 L 35 4 L 57 120 Q 0 134 -57 120 Z"));
    ctx.strokeStyle = "#3e444b"; ctx.lineWidth = 1.6;
    let row = 0;
    for (let y = 10; y < 124; y += 8) {
      const off = (row++ % 2) * 4.5;
      for (let x = -56 + off; x < 58; x += 9) { ctx.beginPath(); ctx.arc(x, y, 3.4, 0.3, Math.PI * 1.3); ctx.stroke(); }
    }
    ctx.restore();
    shape(ctx, "M -35 4 L 35 4 L 57 120 Q 0 134 -57 120 Z", "rgba(0,0,0,0)", null, null, 5);
  } else if (A.kind === "plate") {
    line(ctx, "M 0 8 L 0 124", tone(A.bracer, 0.3), 3);
    for (const [x, y] of [[-24, 20], [24, 20], [-28, 104], [28, 104]]) {
      ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fillStyle = "#3e444b"; ctx.fill();
    }
  } else {
    line(ctx, "M -27 18 L -43 112", tone(A.bracer, 0.25), 3);
  }
  shape(ctx, "M -55 99 Q 0 111 55 99 L 64 126 Q 0 141 -64 126 Z", A.bracerD, tone(A.bracerD, -0.2),
    "M 18 100 L 70 100 L 70 145 L 24 145 Z", 4.5);
  if (A.kind !== "plate") {
    for (const [y, w] of [[57, 47], [84, 52]]) {
      shape(ctx, "M " + (-w) + " " + y + " Q 0 " + (y + 7) + " " + w + " " + y + " L " + (w + 2) + " " + (y + 13) +
        " Q 0 " + (y + 20) + " " + (-w - 2) + " " + (y + 13) + " Z", A.strap, null, null, 3.5);
      shape(ctx, "M 17 " + (y - 1) + " L 36 " + (y - 2) + " L 37 " + (y + 17) + " L 17 " + (y + 18) + " Z", A.metal, null, null, 3);
      line(ctx, "M 22 " + (y + 4) + " L 31 " + (y + 4) + " L 31 " + (y + 12) + " L 22 " + (y + 12) + " Z", INK, 2);
    }
  }
}

export function drawFpWristCuff(ctx, armor, tunic) {
  const A = armorLook(armor, tunic);
  if (A.kind === "robes") {
    shape(ctx, "M -40 -6 Q -18 0 0 -8 Q 18 0 40 -6 L 44 24 Q 0 36 -44 24 Z", A.sleeve, tone(A.sleeve, -0.25), "M 14 -8 L 46 -8 L 46 38 L 17 38 Z", 4.5);
    line(ctx, "M -36 14 Q 0 26 36 14", "#c9a043", 4);
    return;
  }
  shape(ctx, "M -39 -5 Q -18 1 0 -7 Q 18 1 39 -5 L 42 25 Q 0 36 -42 25 Z", A.cuff, tone(A.cuff, -0.25),
    "M 14 -8 L 45 -8 L 45 38 L 17 38 Z", 4.5);
  line(ctx, "M -34 2 Q -17 8 0 0 Q 17 8 34 2", tone(A.cuff, 0.3), 2.5);
  for (const x of [-25, 25]) {
    ctx.beginPath(); ctx.arc(x, 15, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = A.metal; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
  }
}

// Right hand gripping a vertical handle at x = 0, seen from the back.
// The wrist meets the cuff at (0,0); four fingers wrap across the handle.
export function drawDorsalGrip(ctx, skin, armor = "leather", tunic = null, opts = {}) {
  const dk = tone(skin, -0.22);
  ctx.save();
  ctx.scale(opts.mirror ? -1 : 1, 1);
  const A = armorLook(armor, tunic);
  const metal = A.kind === "plate";
  const fingerCol = metal ? "#a3abb3" : dkSkin(skin, armor);
  const fingerDk = metal ? "#6c747c" : tone(fingerCol, -0.23);

  const rows = [
    { y: -70, w: 22, tip: 35 },
    { y: -48, w: 23, tip: 39 },
    { y: -26, w: 22, tip: 36 },
    { y: -6,  w: 19, tip: 29 },
  ];
  for (let i = rows.length - 1; i >= 0; i--) {
    const { y, w, tip } = rows[i];
    const p = new Path2D();
    p.moveTo(-22, y - w / 2);
    p.bezierCurveTo(0, y - w / 2 - 3, tip - 14, y - w / 2 - 2, tip - 5, y - w / 2 + 2);
    p.bezierCurveTo(tip + 5, y - w / 2 + 5, tip + 5, y + w / 2 - 3, tip - 5, y + w / 2 + 1);
    p.bezierCurveTo(tip - 20, y + w / 2 + 3, -4, y + w / 2 + 2, -22, y + w / 2);
    p.closePath();
    shape(ctx, p, fingerCol, fingerDk,
      "M " + (tip - 10) + " " + (y - w) + " L " + (tip + 10) + " " + (y - w) +
      " L " + (tip + 10) + " " + (y + w) + " L " + (tip - 14) + " " + (y + w) + " Z", 3.8);
    line(ctx, "M " + (tip - 17) + " " + (y - 5) + " Q " + (tip - 13) + " " + y + " " + (tip - 17) + " " + (y + 5), fingerDk, 2.3);
    if (armor === "rogue") {
      ctx.save();
      ctx.clip(p);
      ctx.fillStyle = skin;
      ctx.fillRect(tip - 12, y - w, 24, w * 2);
      ctx.restore();
    }
  }

  // Broad back of the hand, tapering into the wrist and centered on the cuff.
  const back = "M -30 10 C -34 -8 -44 -25 -44 -46 C -45 -66 -42 -79 -32 -83 " +
    "Q -22 -88 -13 -82 Q -3 -78 -4 -67 L -1 -49 Q 3 -42 -2 -34 L 1 -18 " +
    "Q 5 -9 12 -4 L 30 10 Z";
  const dorsal = "M -30 10 C -35 -10 -45 -28 -44 -49 C -44 -70 -40 -81 -29 -84 " +
    "C -17 -88 -7 -82 -5 -72 C -2 -62 -3 -53 -5 -47 C -1 -39 -2 -31 -5 -25 " +
    "C 0 -17 3 -10 12 -5 C 20 -1 28 2 30 10 Z";
  const backCol = metal ? "#a3abb3" : armor === "chain" ? "#8d949c" : armor === "rogue" ? "#3e2c22" : skin;
  shape(ctx, dorsal, backCol, tone(backCol, -0.23),
    "M -52 -95 L -31 -95 C -34 -55 -27 -20 -14 15 L -52 15 Z", 4.4);

  for (const [x, y] of [[-13, -71], [-11, -49], [-11, -27], [-6, -10]]) {
    line(ctx, "M " + (x - 5) + " " + (y - 5) + " Q " + (x + 1) + " " + y + " " + (x - 5) + " " + (y + 5), INK, 2.3);
    line(ctx, "M -18 0 Q " + (x - 8) + " " + (y * 0.45) + " " + (x - 9) + " " + y, tone(backCol, -0.25), 2.1);
  }
  armorHandBack(ctx, armor, new Path2D(dorsal), -46, -88, 34, 12);

  // Thumb closes over the index finger, just below the weapon guard.
  const thumbCol = metal ? "#b0b8bf" : armor === "rogue" ? "#4a3427" : tone(skin, 0.04);
  const thumb = "M -39 -53 C -43 -72 -34 -87 -20 -90 C -5 -94 10 -91 20 -85 " +
    "C 29 -80 26 -68 16 -67 C 5 -67 -3 -70 -10 -68 C -18 -65 -21 -55 -25 -45 " +
    "C -30 -39 -37 -43 -39 -53 Z";
  shape(ctx, thumb, thumbCol, tone(thumbCol, -0.22),
    "M -48 -55 L 30 -70 L 30 -35 L -48 -35 Z", 3.8);
  if (!metal && armor !== "rogue") {
    shape(ctx, "M 10 -86 Q 20 -87 22 -80 Q 21 -74 12 -74 Q 8 -79 10 -86 Z", tone(skin, 0.28), null, null, 1.8);
  }
  drawFpWristCuff(ctx, armor, tunic);
  ctx.restore();
}

function dkSkin(skin, armor) {
  return armor === "rogue" ? "#3e2c22" : armor === "chain" ? "#8d949c" : skin;
}

function armorHandBack(ctx, armor, clip, x0, y0, x1, y1) {
  ctx.save();
  ctx.clip(clip);
  if (armor === "chain") {
    ctx.strokeStyle = "#454b52"; ctx.lineWidth = 1.7;
    let row = 0;
    for (let y = y0 + 4; y < y1; y += 8) {
      for (let x = x0 + (row % 2) * 4.5; x < x1; x += 9) {
        ctx.beginPath(); ctx.arc(x, y, 3.3, 0.2, Math.PI * 1.25); ctx.stroke();
      }
      row++;
    }
  } else if (armor === "plate") {
    line(ctx, "M -42 -39 Q -20 -44 8 -38 M -39 -18 Q -16 -23 15 -16", INK, 2.5);
    line(ctx, "M -24 -75 L -19 -8", "#c5ccd1", 2.5);
  } else if (armor === "leather") {
    ctx.setLineDash([4, 4]);
    line(ctx, "M -27 -3 L 23 -3", "#d8bc8e", 2);
  }
  ctx.restore();
}

// Open hand seen from the back (release of a thrown weapon).
export function drawDorsalOpen(ctx, skin, armor = "leather", tunic = null) {
  const dk = tone(skin, -0.22);
  const bases = [[-31, -79], [-10, -87], [12, -85], [32, -73]];
  const widths = [23, 24, 22, 19];
  const lengths = [80, 90, 82, 62];
  const spread = [-0.2, -0.04, 0.12, 0.3];
  // thumb
  finger(ctx, [[-30, -25], [-55, -43], [-73, -64], [-86, -82]], [31, 26, 21, 17], skin, dk);
  bases.forEach((b, i) => {
    const a = spread[i];
    const ux = Math.sin(a), uy = -Math.cos(a);
    const pts = [0, 0.45, 0.75, 1].map(f => [b[0] + ux * lengths[i] * f, b[1] + uy * lengths[i] * f]);
    const w = widths[i];
    finger(ctx, pts, [w, w * 0.88, w * 0.76, w * 0.66], skin, dk);
  });
  const back = "M -30 8 C -34 -12 -43 -30 -45 -52 C -47 -68 -43 -82 -34 -87 Q -24 -94 -18 -89 Q -10 -99 0 -91 " +
    "Q 12 -97 20 -87 Q 32 -88 39 -77 C 47 -62 44 -39 37 -22 C 32 -10 31 0 30 8 Z";
  shape(ctx, back, skin, dk, "M 23 -96 L 55 -96 L 55 12 L 13 12 Z", 4.5);
  bases.forEach(([x, y], i) => {
    line(ctx, "M " + ((i - 1.5) * 9) + " -13 Q " + x + " -42 " + (x * 0.94) + " " + (y + 12), dk, 2.4);
  });
  drawFpWristCuff(ctx, armor, tunic);
}

function finger(ctx, pts, widths, skin, dk) {
  const left = [], right = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const w = widths[i] / 2;
    left.push([pts[i][0] + nx * w, pts[i][1] + ny * w]);
    right.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
  }
  const n = pts.length - 1;
  const tip = pts[n], prev = pts[n - 1];
  const tl = Math.hypot(tip[0] - prev[0], tip[1] - prev[1]) || 1;
  const ux = (tip[0] - prev[0]) / tl, uy = (tip[1] - prev[1]) / tl;
  const r = widths[n] * 0.62;
  const p = new Path2D();
  p.moveTo(left[0][0], left[0][1]);
  for (let i = 1; i < n; i++) p.lineTo(left[i][0], left[i][1]);
  p.lineTo(left[n][0], left[n][1]);
  p.bezierCurveTo(left[n][0] + ux * r, left[n][1] + uy * r, right[n][0] + ux * r, right[n][1] + uy * r, right[n][0], right[n][1]);
  for (let i = n - 1; i >= 1; i--) p.lineTo(right[i][0], right[i][1]);
  p.closePath();
  shape(ctx, p, skin, dk, null, 4.2);
  for (let i = 1; i < n; i++) {
    const c = pts[i];
    line(ctx, "M " + (c[0] - 6) + " " + c[1] + " L " + (c[0] + 6) + " " + c[1], dk, 2.2);
  }
  ctx.save();
  ctx.translate(tip[0] - ux * 6, tip[1] - uy * 6);
  ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2);
  const nw = widths[n] * 0.29;
  shape(ctx, "M " + (-nw) + " 4 L " + (-nw) + " -3 Q " + (-nw) + " -8 0 -8 Q " + nw + " -8 " + nw + " -3 L " + nw + " 4 Q 0 7 " + (-nw) + " 4 Z", tone(skin, 0.28), null, null, 1.8);
  ctx.restore();
}

// Bow string hand seen from behind. Three fingers hook around the string near x = -38.
export function drawDorsalDrawHand(ctx, skin, armor = "leather", tunic = null) {
  const dk = tone(skin, -0.22);
  const col = armor === "plate" ? "#a3abb3" : armor === "chain" ? "#8d949c" : armor === "rogue" ? "#3e2c22" : skin;
  const cd = armor === "leather" || armor === "robes" ? dk : tone(col, -0.23);
  // Pinky, tucked below the three drawing fingers.
  finger(ctx, [[18, -2], [-2, 2], [-17, -1]], [19, 17, 14], tone(col, -0.06), cd);
  const rows = [
    [[18, -68], [-6, -70], [-30, -65], [-39, -55]],
    [[20, -46], [-7, -47], [-32, -42], [-41, -32]],
    [[19, -24], [-5, -24], [-28, -19], [-37, -10]],
  ];
  for (let i = 2; i >= 0; i--) {
    const w = i === 2 ? 21 : 23;
    finger(ctx, rows[i], [w, w - 1, w - 4, w - 6], col, cd);
  }
  const back = "M 6 -82 C 25 -88 43 -76 46 -56 L 44 -23 C 42 -8 34 0 29 10 L -27 10 " +
    "C -25 -3 -12 -12 -9 -24 L -8 -67 C -8 -75 -2 -80 6 -82 Z";
  shape(ctx, back, col, cd, "M 29 -92 L 55 -92 L 55 15 L 23 15 Z", 4.4);
  for (const y of [-67, -45, -23]) {
    line(ctx, "M 2 " + (y - 5) + " Q -3 " + y + " 2 " + (y + 5), INK, 2.2);
    line(ctx, "M 8 0 Q 13 " + (y * 0.4) + " 10 " + y, cd, 2.1);
  }
  armorHandBack(ctx, armor, new Path2D(back), -12, -88, 48, 12);
  // Thumb rests behind the index finger.
  shape(ctx, "M 20 -76 C 12 -88 -4 -91 -17 -85 C -26 -81 -23 -72 -14 -72 L 16 -64 Z", col, null, null, 3.6);
  drawFpWristCuff(ctx, armor, tunic);
}
