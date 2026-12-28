// First-person spell hands seen from behind: dorsal knuckles, nails, and gauntlet cuffs.
// Local coordinates describe the right hand; the left hand is its mirror image.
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

function path(ctx, d) { return new Path2D(d); }

function shape(ctx, d, fill, shadow = null, shadowPath = null, lw = 4.5) {
  const p = typeof d === "string" ? path(ctx, d) : d;
  ctx.fillStyle = fill;
  ctx.fill(p);
  if (shadow && shadowPath) {
    ctx.save();
    ctx.clip(p);
    ctx.fillStyle = shadow;
    ctx.fill(typeof shadowPath === "string" ? path(ctx, shadowPath) : shadowPath);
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
  ctx.lineJoin = "round";
  ctx.stroke(typeof d === "string" ? path(ctx, d) : d);
}

// A tapered finger following a polyline. Returns the centerline tip.
function digit(ctx, pts, widths, skin, dk, opts = {}) {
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
  for (let i = 1; i < n; i++) {
    p.quadraticCurveTo(left[i][0], left[i][1], (left[i][0]+left[i+1][0])/2, (left[i][1]+left[i+1][1])/2);
  }
  p.lineTo(left[n][0], left[n][1]);
  p.bezierCurveTo(left[n][0] + ux * r, left[n][1] + uy * r, right[n][0] + ux * r, right[n][1] + uy * r, right[n][0], right[n][1]);
  for (let i = n - 1; i > 0; i--) {
    p.quadraticCurveTo(right[i][0], right[i][1], (right[i][0]+right[i-1][0])/2, (right[i][1]+right[i-1][1])/2);
  }
  p.lineTo(right[0][0], right[0][1]);
  p.closePath();

  const sh = new Path2D();
  sh.moveTo(right[0][0], right[0][1]);
  for (let i = 1; i <= n; i++) sh.lineTo(right[i][0], right[i][1]);
  sh.lineTo(tip[0] + ux * r, tip[1] + uy * r);
  for (let i = n; i >= 0; i--) {
    sh.lineTo(pts[i][0] + (right[i][0] - pts[i][0]) * 0.28, pts[i][1] + (right[i][1] - pts[i][1]) * 0.28);
  }
  sh.closePath();
  shape(ctx, p, skin, dk, sh, 4.2);

  // Joint creases across the back of the finger.
  for (let i = 1; i < n; i++) {
    const c = pts[i];
    const ax = left[i][0] - c[0], ay = left[i][1] - c[1];
    const q = new Path2D();
    q.moveTo(c[0] + ax * 0.55, c[1] + ay * 0.55);
    q.quadraticCurveTo(c[0] + ux * 1.5, c[1] + uy * 1.5, c[0] - ax * 0.45, c[1] - ay * 0.45);
    line(ctx, q, dk, 2.8);
    if (opts.hooked) {
      const k = new Path2D();
      k.moveTo(c[0] + ax * 0.65, c[1] + ay * 0.65 - 3);
      k.lineTo(c[0] - ax * 0.55, c[1] - ay * 0.55 - 3);
      line(ctx, k, INK, 2.3);
    }
  }
  if (opts.nail !== false) {
    ctx.save();
    ctx.translate(tip[0] - ux * 5, tip[1] - uy * 5);
    ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2);
    const nw = widths[n] * 0.29;
    const nail = new Path2D();
    nail.moveTo(-nw, 4);
    nail.lineTo(-nw, -3);
    nail.quadraticCurveTo(-nw, -8, 0, -8);
    nail.quadraticCurveTo(nw, -8, nw, -3);
    nail.lineTo(nw, 4);
    nail.quadraticCurveTo(0, 7, -nw, 4);
    nail.closePath();
    shape(ctx, nail, tone(skin, 0.28), null, null, 1.8);
    ctx.restore();
  }
  return [tip[0] + ux * r * 0.6, tip[1] + uy * r * 0.6];
}

function straight(ctx, base, ang, len, w, skin, dk) {
  const ux = Math.sin(ang), uy = -Math.cos(ang);
  const pts = [0, 0.43, 0.75, 1].map(f => [base[0] + ux * len * f, base[1] + uy * len * f]);
  return digit(ctx, pts, [w, w * 0.88, w * 0.76, w * 0.66], skin, dk);
}

// Folded finger seen from the back: only the proximal segment and the bent joint show.
function folded(ctx, base, xOff, len, w, skin, dk) {
  const top = [base[0] + xOff, base[1] - len];
  digit(ctx, [base, [base[0] + xOff * 0.5, base[1] - len * 0.5], top], [w, w * 0.96, w * 0.86], skin, dk, { nail: false });
  ctx.save();
  ctx.translate(top[0], top[1] + 5);
  line(ctx, "M -6 0 Q 0 -4 6 0 M -4 5 Q 0 3 4 5", INK, 2.2);
  ctx.restore();
  return top;
}

function arm(ctx, skin, sleeve, length) {
  const sd = tone(sleeve, -0.25);
  const L = Math.max(300, length);
  // Sleeve widens toward the viewer and exits through the bottom edge.
  shape(ctx, "M -52 112 L 52 112 L 104 " + L + " L -104 " + L + " Z", sleeve, sd,
    "M 16 112 L 120 112 L 120 " + L + " L 32 " + L + " Z", 5);
  line(ctx, "M -22 142 Q -30 190 -40 " + Math.min(L, 310) + " M 20 145 Q 30 200 36 " + Math.min(L, 330), INK, 3);
  // Leather bracer.
  shape(ctx, "M -35 4 L 35 4 L 57 120 Q 0 134 -57 120 Z", "#6b4529", "#432a19",
    "M 13 4 L 70 4 L 70 140 L 23 140 Z", 5);
  line(ctx, "M -27 18 L -43 112", "#8a5d39", 3);
  // Flared cuff at the elbow end.
  shape(ctx, "M -55 99 Q 0 111 55 99 L 64 126 Q 0 141 -64 126 Z", "#4d301d", "#382316",
    "M 18 100 L 70 100 L 70 145 L 24 145 Z", 4.5);
  for (const [y, w] of [[57, 47], [84, 52]]) {
    shape(ctx, "M " + (-w) + " " + y + " Q 0 " + (y + 7) + " " + w + " " + y + " L " + (w + 2) + " " + (y + 13) +
      " Q 0 " + (y + 20) + " " + (-w - 2) + " " + (y + 13) + " Z", "#805536", null, null, 3.5);
    shape(ctx, "M 17 " + (y - 1) + " L 36 " + (y - 2) + " L 37 " + (y + 17) + " L 17 " + (y + 18) + " Z",
      "#b89548", null, null, 3);
    line(ctx, "M 22 " + (y + 4) + " L 31 " + (y + 4) + " L 31 " + (y + 12) + " L 22 " + (y + 12) + " Z", INK, 2);
  }
}

function wristCuff(ctx) {
  // The near cuff overlaps the wrist, placing the hand beyond the forearm.
  shape(ctx, "M -39 -5 Q -18 1 0 -7 Q 18 1 39 -5 L 42 25 Q 0 36 -42 25 Z", "#5c3921", "#3e2717",
    "M 14 -8 L 45 -8 L 45 38 L 17 38 Z", 4.5);
  line(ctx, "M -34 2 Q -17 8 0 0 Q 17 8 34 2", "#8b603d", 2.5);
  for (const x of [-25, 25]) {
    ctx.beginPath(); ctx.arc(x, 15, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = "#b89548"; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
  }
}

export function drawDorsalHand(ctx, sign, skin, sleeve, armLength = 320) {
  const dk = tone(skin, -0.22);
  // Forearm bends farther outward toward the lower edge of the screen.
  ctx.save();
  ctx.translate(0, 8);
  ctx.transform(1, 0, 0.24, 1, 0, 0);
  ctx.translate(0, -8);
  arm(ctx, skin, sleeve, armLength);
  ctx.restore();

  const bases = [[-31, -79], [-10, -87], [12, -85], [32, -73]];
  const widths = [23, 24, 22, 19];
  const lengths = [79, 88, 80, 61];
  const tips = [];
  let ring = null;

  const up = (i, spread = 0, scale = 1) => {
    const natural = [-0.10, -0.02, 0.07, 0.17][i];
    tips[i] = straight(ctx, bases[i], natural + spread, lengths[i] * scale, widths[i], skin, dk);
  };
  const down = (i) => { folded(ctx, bases[i], (i - 1.5) * 2, 22 - Math.abs(i - 1) * 1.5, widths[i] + 1, skin, dk); };
  const hook = (i) => {
    const b = bases[i];
    const s = (i - 1.5);
    const mid = [b[0] + s * 13, b[1] - lengths[i] * 0.58];
    const end = [b[0] + s * 10 - 3, b[1] - lengths[i] * 0.83];
    tips[i] = digit(ctx, [b, [b[0] + s * 6, b[1] - lengths[i] * 0.3], mid, end],
      [widths[i], widths[i] * 0.9, widths[i] * 0.82, widths[i] * 0.62], skin, dk, { hooked: true });
  };

  // Thumb sits on the inner side of each hand.
  let thumb = null;
  const thumbOut = () => {
    thumb = digit(ctx, [[-30, -25], [-55, -43], [-73, -64], [-86, -82]], [31, 26, 21, 17], skin, dk);
  };

  if (sign === "open-palm" || sign === "claw") thumbOut();

  if (sign === "horns") {
    up(0, -0.08); down(1); down(2); up(3, 0.13);
  } else if (sign === "l-sign") {
    up(0, 0.08, 1.05); down(1); down(2); down(3);
    thumb = digit(ctx, [[-32, -29], [-57, -38], [-80, -43], [-103, -46]], [32, 27, 22, 18], skin, dk);
  } else if (sign === "ok-sign") {
    up(1, 0.02); up(2, 0.12); up(3, 0.25);
  } else if (sign === "open-palm") {
    up(0, -0.17); up(1, 0); up(2, 0.12); up(3, 0.27);
  } else if (sign === "blessing") {
    up(0, 0.07); up(1, -0.01); down(2); down(3);
  } else if (sign === "bard") {
    // Three fingers raised in a conductor's flourish; pinky folded.
    up(0, -0.12); up(1, 0); up(2, 0.14); down(3);
  } else {
    for (let i = 0; i < 4; i++) hook(i);
  }

  if (sign === "ok-sign") {
    // Index curves inward and downward; thumb rises to meet it, leaving an open ring.
    digit(ctx, [[-31, -78], [-43, -108], [-65, -119], [-84, -105], [-86, -83]],
      [24, 21, 19, 17, 16], skin, dk, { nail: false });
    thumb = digit(ctx, [[-31, -25], [-57, -39], [-76, -57], [-85, -78]],
      [31, 26, 21, 17], skin, dk);
    ring = [-61, -82];
  }

  // Back of the hand, covering the finger roots.
  const back = "M -30 8 C -34 -12 -43 -30 -45 -52 C -47 -68 -43 -82 -34 -87 " +
    "Q -24 -94 -18 -89 Q -10 -99 0 -91 Q 12 -97 20 -87 Q 32 -88 39 -77 " +
    "C 47 -62 44 -39 37 -22 C 32 -10 31 0 30 8 Z";
  shape(ctx, back, skin, dk,
    "M 23 -96 L 55 -96 L 55 12 L 13 12 C 25 -15 34 -40 30 -65 Q 29 -82 23 -96 Z", 4.5);

  // Tendons and the four dorsal knuckles.
  for (let i = 0; i < 4; i++) {
    const [x, y] = bases[i];
    const wx = (i - 1.5) * 9;
    const t = new Path2D();
    t.moveTo(wx, -13);
    t.quadraticCurveTo((wx + x) / 2, -42, x * 0.94, y + 12);
    line(ctx, t, dk, 2.5);
    const k = new Path2D();
    k.moveTo(x - 7, y + 5);
    k.quadraticCurveTo(x, y - 2, x + 7, y + 5);
    k.moveTo(x - 4, y + 10);
    k.quadraticCurveTo(x, y + 8, x + 4, y + 10);
    line(ctx, k, INK, 2.3);
  }
  line(ctx, "M -36 -48 Q -29 -31 -19 -20", dk, 2.8);

  // Tucked thumb peeks out along the inner edge for closed-thumb signs.
  if (["horns", "blessing", "bard"].includes(sign)) {
    thumb = digit(ctx, [[-32, -22], [-49, -39], [-53, -59]], [27, 23, 18], skin, dk);
  }
  wristCuff(ctx);

  const valid = tips.filter(Boolean);
  return {
    tips: valid,
    index: tips[0] || [-40, -130],
    pinky: tips[3] || [40, -120],
    thumb: thumb || [-50, -50],
    ring,
    center: [-4, -112],
  };
}
