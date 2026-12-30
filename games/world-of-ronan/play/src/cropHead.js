// Refined Short Crop, facial hair, and paisley headband for the player character.
// Flat matte cel colors and clean ink. NPCs never use this painter.
const INK = "#1b1511";
const CLOTH = "#f3efe4", CLOTH_D = "#d5cfc0";

const tint = (a, b, t) => {
  const parse = (h) => {
    const q = /^#[0-9a-f]{6}$/i.test(h || "") ? h.slice(1) : "c98a4e";
    return [0, 2, 4].map(i => parseInt(q.slice(i, i + 2), 16));
  };
  const A = parse(a), B = parse(b);
  return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("");
};

export function usesCropHead(cfg, L, O) {
  return !!L.hero && !O.hood && !O.helmet && cfg.race !== "orc" &&
    (cfg.hairStyle === 15 || ["ginger", "brown", "goatee"].includes(cfg.beard) || cfg.headwear === "bandana");
}

function painter(ctx, cx, top, sx, sy) {
  const X = x => cx + x * sx, Y = y => top + y * sy;
  const lwScale = Math.min(1.25, Math.max(0.8, sy));
  function path(d) {
    const t = d.match(/[MLCQZ]|-?(?:\d+\.?\d*|\.\d+)/g) || [];
    ctx.beginPath();
    let i = 0, cmd = "";
    const pt = () => [X(Number(t[i++])), Y(Number(t[i++]))];
    while (i < t.length) {
      if (/[MLCQZ]/.test(t[i])) cmd = t[i++];
      if (cmd === "Z") { ctx.closePath(); cmd = ""; continue; }
      if (cmd === "M") { const p = pt(); ctx.moveTo(...p); cmd = "L"; }
      else if (cmd === "L") { ctx.lineTo(...pt()); }
      else if (cmd === "Q") { const a = pt(), b = pt(); ctx.quadraticCurveTo(...a, ...b); }
      else if (cmd === "C") { const a = pt(), b = pt(), c = pt(); ctx.bezierCurveTo(...a, ...b, ...c); }
      else throw new Error("Invalid character path");
    }
  }
  function fill(d, color) { path(d); ctx.fillStyle = color; ctx.fill(); }
  function line(d, color = INK, w = 0.45) {
    path(d); ctx.strokeStyle = color; ctx.lineWidth = w * lwScale;
    ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.stroke();
  }
  function shape(d, color, w = 0.9) { fill(d, color); if (w) line(d, INK, w); }
  function clip(d, fn) { ctx.save(); path(d); ctx.clip(); fn(); ctx.restore(); }
  // Mirror an absolute path written with x/y pairs about the vertical center.
  function mirror(d) {
    let axis = 0;
    return (d.match(/[MLCQZ]|-?(?:\d+\.?\d*|\.\d+)/g) || []).map(t => {
      if (/[MLCQZ]/.test(t)) { axis = 0; return t; }
      const v = axis++ % 2 === 0 ? -Number(t) : Number(t);
      return String(v);
    }).join(" ");
  }
  return { path, fill, line, shape, clip, mirror, X, Y, ctx };
}

function colors(cfg) {
  const warm = cfg.beard === "ginger" && (cfg.skin || "").toLowerCase() === "#f8d3b4";
  const skin = warm ? "#f1c29f" : (cfg.skin || "#f1c29f");
  const hair = cfg.hairColor || "#c98a4e";
  const hairName = hair.toLowerCase();
  const hc = hairName === "#c98a4e"
    ? { base: "#cf9255", dark: "#ad6d3e", line: "#966033" }
    : { base: hair, dark: tint(hair, "#3b2519", 0.25), line: tint(hair, "#241811", 0.42) };
  const beards = {
    ginger: { base: "#c77d43", dark: "#aa6034", line: "#92512e", mid: "#cf8b50", chin: "#d7ad80" },
    brown: { base: "#65432b", dark: "#4b2f20", line: "#3d281c", mid: "#705039", chin: "#71503a" },
    goatee: { base: "#60412c", dark: "#473020", line: "#38271b", mid: "#6e4d35", chin: "#6e4d35" },
  };
  return {
    skin, skinD: tint(skin, warm ? "#c87558" : "#8e5140", warm ? 0.42 : 0.35),
    cheek: tint(skin, "#d77f61", warm ? 0.23 : 0.10),
    nose: tint(skin, "#754230", 0.72),
    hair: hc.base, hairD: hc.dark, hairL: hc.line, B: beards[cfg.beard] || null,
  };
}

// Solid curved teardrops and open curls. No rings, centers, or dots.
function paisley(p, marks) {
  marks.forEach(([x, y, s, angle, kind], idx) => {
    const a = angle * Math.PI / 180, co = Math.cos(a), si = Math.sin(a);
    const flip = idx % 3 === 1 ? -1 : 1;
    const tr = d => {
      let axis = 0;
      return d.match(/[MLCQZ]|-?(?:\d+\.?\d*|\.\d+)/g).map(t => {
        if (/[MLCQZ]/.test(t)) { axis = 0; return t; }
        return t;
      });
    };
    const shape = kind === 1
      ? "M -1.65 .35 C -.95 -.65 .15 -.75 .65 -.15 C 1.05 .30 1.55 -.05 1.35 -.55"
      : "M -1.30 .20 C -1.40 -.75 -.40 -1.05 .20 -.65 C .85 -.25 1.10 -.75 1.65 -1.05 C 1.60 -.10 1.05 .85 .10 .95 C -.65 1.03 -1.23 .76 -1.30 .20 Z";
    const out = [];
    const t = tr(shape);
    for (let i = 0; i < t.length;) {
      if (/[MLCQZ]/.test(t[i])) { out.push(t[i++]); continue; }
      const u = Number(t[i++]) * s, v = Number(t[i++]) * s * flip;
      out.push((x + u * co - v * si).toFixed(3), (y + u * si + v * co).toFixed(3));
    }
    if (kind === 1) p.line(out.join(" "), INK, 0.32 * Math.min(1.15, s + 0.25));
    else p.fill(out.join(" "), "#24201c");
  });
}

function frontBeard(p, cfg, C) {
  const B = C.B;
  if (!B) return;
  if (cfg.beard === "goatee") {
    p.shape("M -3.3 17.6 Q -3.8 20.4 -1.8 21.6 Q 0 22.5 1.8 21.6 Q 3.8 20.4 3.3 17.6 Q 0 18.8 -3.3 17.6 Z", B.base, .65);
  } else {
    const d = "M -10.45 9.2 L -9.25 9.5 C -9.0 11.3 -8.5 12.5 -7.5 13.3 C -6.2 14.3 -5.3 14.8 -4.4 15.6 Q -3.8 17.8 -2.2 18.3 Q 0 18.8 2.2 18.3 Q 3.8 17.8 4.4 15.6 C 5.3 14.8 6.2 14.3 7.5 13.3 C 8.5 12.5 9.0 11.3 9.25 9.5 L 10.45 9.2 C 10.65 12.2 10.25 15.2 9.0 17.4 C 7.5 20.1 4.3 21.9 0 22.0 C -4.3 21.9 -7.5 20.1 -9.0 17.4 C -10.25 15.2 -10.65 12.2 -10.45 9.2 Z";
    p.fill(d, B.base);
    p.clip(d, () => {
      p.fill("M 7.5 11 L 12 10 L 12 23 L 1 23 C 4.7 21.0 7.0 19.0 8.1 16.5 C 8.8 14.8 8.4 13 7.5 11 Z", B.dark);
      if (cfg.beard === "ginger") {
        // Interlocking tapered locks blend the lighter chin into the ginger beard.
        p.fill("M -4.5 20.5 Q -3.3 20.1 -2.8 19.35 Q -2.4 19.9 -1.8 19.75 Q -1.2 19.1 -.9 18.9 Q -.4 19.5 .2 18.85 Q .7 19.5 1.4 19.05 Q 1.9 19.8 2.7 19.45 Q 3.4 20.2 4.4 20.5 Q 2.5 22.0 0 22.0 Q -2.6 21.9 -4.5 20.5 Z", B.mid);
        p.fill("M -2.7 20.1 Q -1.8 20.0 -1.45 19.4 Q -1.0 19.8 -.5 19.2 Q .15 19.65 .65 19.15 Q 1.25 19.8 1.9 19.55 Q 2.4 20.15 3.0 20.25 Q 1.8 21.55 .1 21.7 Q -1.7 21.55 -2.7 20.1 Z", B.chin);
        p.line("M -2.0 20.05 Q -1.8 20.7 -1.4 21.05 M .0 19.4 Q .1 20.2 -.1 20.8 M 1.9 19.9 Q 1.7 20.5 1.3 21.0", B.mid, .32);
      }
      p.line("M -8.8 13.0 Q -8.5 15.6 -7.2 17.5 M -6.3 16.4 Q -5.7 18.2 -4.5 19.2 M 7.1 15.4 Q 6.4 17.6 4.9 19.0 M -6.8 14.0 Q -6.4 15.0 -5.7 15.6", B.line, .32);
    });
    // Softer upper cheek boundary, ink only around the outer jaw.
    p.line("M -10.45 9.2 C -10.65 12.2 -10.25 15.2 -9.0 17.4 C -7.5 20.1 -4.3 21.9 0 22.0 C 4.3 21.9 7.5 20.1 9.0 17.4 C 10.25 15.2 10.65 12.2 10.45 9.2", INK, .9);
    p.line("M -9.25 9.5 C -9.0 11.3 -8.5 12.5 -7.5 13.3 C -6.2 14.3 -5.3 14.8 -4.4 15.6 M 9.25 9.5 C 9.0 11.3 8.5 12.5 7.5 13.3 C 6.2 14.3 5.3 14.8 4.4 15.6", B.line, .38);
  }
  // Open, friendly smile.
  const smile = "M -4.15 15.85 Q -1.9 16.35 0 16.35 Q 1.9 16.35 4.15 15.85 C 3.55 18.15 -3.35 18.25 -4.15 15.85 Z";
  p.fill(smile, "#573024");
  p.clip(smile, () => p.fill("M -4.3 15.6 L 4.3 15.6 L 4.0 17.0 Q 0 17.65 -4.0 17.0 Z", "#f4ead6"));
  p.line(smile, INK, .48);
  // Full mustache joining the beard at both corners.
  p.shape("M 0 14.35 C -1.1 13.85 -2.5 14.25 -3.6 15.05 C -4.5 15.65 -5.0 16.35 -5.6 16.65 C -4.2 16.95 -2.5 16.25 -1.5 15.95 Q -.5 15.65 0 15.15 Q .5 15.65 1.5 15.95 C 2.5 16.25 4.2 16.95 5.6 16.65 C 5.0 16.35 4.5 15.65 3.6 15.05 C 2.5 14.25 1.1 13.85 0 14.35 Z", B.base, 0);
  p.line("M -5.35 16.65 C -4.1 16.8 -2.5 16.25 -1.5 15.95 Q -.5 15.65 0 15.15 Q .5 15.65 1.5 15.95 C 2.5 16.25 4.1 16.8 5.35 16.65", B.dark, .42);
  p.line("M -.8 14.65 Q -2.4 14.75 -3.8 15.85 M .9 14.7 Q 2.5 14.85 3.7 15.8", B.line, .28);
}

function frontFace(p, cfg, C, mood, hw, headH, ctx) {
  p.fill("M 5.4 2.8 C 8.6 3.8 10.2 6.5 10.4 10.5 C 10.6 15.0 8.0 19.5 3.6 21 L 1.8 20.4 C 6.0 18.8 8.1 15.2 8.2 12.0 L 6.7 10.8 L 8.5 10.0 C 8.4 6.8 7.4 4.6 5.4 2.8 Z", C.skinD);
  if (cfg.beard === "ginger") {
    const cheek = "M -8.6 11.65 Q -6.6 10.9 -4.8 11.8 Q -6.1 12.65 -8.2 12.7 Z";
    p.fill(cheek, C.cheek); p.fill(p.mirror(cheek), C.cheek);
  }
  for (const side of [-1, 1]) {
    const m = d => side < 0 ? d : p.mirror(d);
    // Friendly, slightly smiling eyes.
    const eye = m("M -7.25 9.15 Q -5.35 7.35 -2.35 8.95 Q -3.15 10.85 -5.05 10.75 Q -6.45 10.55 -7.25 9.15 Z");
    p.fill(eye, "#f5efdf");
    const ex = side * 4.65;
    p.clip(eye, () => {
      ctx.save();
      const yy = 9.25;
      ctx.fillStyle = "#426078";
      ctx.beginPath(); ctx.ellipse(p.X(ex), p.Y(yy), 1.02 * hw / 9, 1.35 * headH / 21, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#211b18";
      ctx.beginPath(); ctx.ellipse(p.X(ex), p.Y(yy), .46 * hw / 9, .85 * headH / 21, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
    p.line(m("M -7.45 9.0 Q -5.35 7.25 -2.25 8.95"), INK, .62);
    p.line(m("M -6.85 9.85 Q -4.9 10.95 -2.65 9.35"), C.nose, .30);
    const brow = mood === 2
      ? "M -7.8 6.65 Q -4.7 6.25 -2.15 7.65 L -2.3 8.25 Q -4.8 7.25 -7.65 7.45 Z"
      : "M -7.85 7.35 Q -6.2 6.25 -4.45 6.45 Q -3.0 6.55 -2.15 7.05 L -2.3 7.85 Q -4.5 7.15 -6.0 7.55 L -7.7 8.05 Z";
    p.fill(m(brow), tint(cfg.hairColor || "#c98a4e", "#382116", .48));
  }
  // Straight heroic nose with a single flat shadow.
  p.fill("M .45 8.65 L 1.05 11.95 L 2.25 13.25 L 1.35 14.05 L -.65 13.85 L .25 13.05 Z", C.skinD);
  p.line("M -.35 8.8 L -.65 12.15 Q -.85 13.0 -1.65 13.35 Q -1.8 14.0 -.75 14.05 M 1.65 13.65 Q 1.25 14.3 .15 14.15", C.nose, .48);
  p.line("M -3.0 13.7 Q -4.0 14.5 -4.65 15.5 M 3.0 13.7 Q 4.0 14.5 4.65 15.5", C.skinD, .43);
  if (!C.B) {
    p.line("M -3.8 16.15 Q 0 18.25 3.8 16.15", INK, .58);
    p.line("M -1.4 18.35 Q .1 18.75 1.5 18.3", C.skinD, .4);
  }
}

function bandFront(p, C, cfg) {
  // Folded cloth rides across the upper forehead, leaving the brows clear.
  if (cfg.hairStyle !== 15) {
    p.fill("M -9.8 4.8 L 9.8 4.8 L 9.5 5.7 Q 0 4.9 -9.5 5.7 Z", C.skinD);
  } else {
    p.fill("M -9.7 4.9 Q 0 3.9 9.7 4.9 L 9.65 5.65 Q 0 4.65 -9.65 5.65 Z", C.skinD);
  }
  const d = "M -10.85 1.65 C -6.3 .35 5.8 .25 10.85 1.55 L 10.75 5.05 C 5.6 3.95 -5.6 4.0 -10.75 5.15 Z";
  p.shape(d, CLOTH, .78);
  p.clip(d, () => {
    p.fill("M 8.0 .2 L 12 .2 L 12 6 L 7.5 6 Q 8.7 3.0 8.0 .2 Z", CLOTH_D);
    p.fill("M -11 4.75 C -5.5 3.55 5.5 3.5 11 4.65 L 11 5.7 L -11 5.7 Z", CLOTH_D);
    paisley(p, [
      [-9.0, 3.05, .62, -24, 0], [-6.65, 2.15, .72, 16, 0],
      [-4.25, 3.05, .60, -12, 1], [-1.95, 1.95, .78, -18, 0],
      [.65, 2.95, .64, 28, 0], [2.95, 1.85, .57, 8, 1],
      [5.25, 2.85, .76, -20, 0], [7.65, 1.95, .55, 35, 1],
      [9.55, 3.25, .61, -8, 0], [-7.65, 1.55, .35, 20, 1],
      [-.55, 1.35, .33, -30, 0], [4.0, 3.45, .30, 15, 0]
    ]);
  });
  p.line(d, INK, .78);
}

function bandBack(p) {
  const d = "M -11.0 2.0 C -6 3.0 6 3.0 11.0 2.0 L 10.95 5.35 C 6.0 6.5 3.0 6.55 0 6.7 C -3.0 6.55 -6.0 6.5 -10.95 5.35 Z";
  p.shape(d, CLOTH, .78);
  p.clip(d, () => {
    p.fill("M 7.8 1 L 12 1 L 12 8 L 7.0 8 Z", CLOTH_D);
    p.fill("M -12 5.0 Q 0 6.9 12 5.0 L 12 8 L -12 8 Z", CLOTH_D);
    paisley(p, [
      [-9.1, 3.65, .62, 12, 0], [-6.6, 4.35, .70, -22, 1],
      [-4.3, 3.55, .65, 20, 0], [4.1, 3.65, .70, -15, 0],
      [6.65, 4.5, .59, 28, 0], [9.1, 3.6, .57, -10, 1],
      [-8.0, 2.85, .32, 30, 0], [-2.5, 4.7, .46, 0, 0]
    ]);
  });
  p.line(d, INK, .78);

  // Two short tails hang down and outward from a compact folded knot.
  p.shape("M -.35 5.65 C -2.0 6.8 -4.1 8.5 -5.65 10.45 L -4.15 10.65 L -3.65 11.65 C -1.75 10.0 -.15 8.0 .65 6.25 Z", CLOTH, .70);
  p.shape("M .35 5.65 C 2.1 6.55 4.25 8.25 5.75 10.05 L 4.25 10.45 L 3.85 11.35 C 1.8 9.8 .35 8.0 -.65 6.25 Z", CLOTH_D, .70);
  paisley(p, [[-2.75, 8.65, .48, 42, 0], [2.95, 8.65, .43, -40, 1]]);
  p.line("M -1.0 6.8 Q -2.5 8.7 -4.0 10.45 M 1.0 6.8 Q 2.5 8.5 4.0 10.15", "#bdb5a5", .30);

  p.shape("M -2.05 3.45 Q -.85 2.95 .15 3.65 Q 1.25 2.95 2.15 3.75 L 1.85 5.15 Q 2.45 6.25 1.45 6.85 Q .35 6.55 -.15 6.05 Q -1.1 6.95 -2.05 6.35 L -1.65 4.95 Z", CLOTH, .70);
  p.fill("M -.15 4.05 Q .7 3.75 1.35 4.05 L .95 5.85 Q .2 5.8 -.55 6.15 Z", CLOTH_D);
  p.line("M -1.25 3.85 Q -.25 4.65 .85 6.25 M 1.35 3.9 Q .1 4.65 -1.25 6.0", INK, .38);
}

export function paintCropHead(ctx, cfg, G) {
  const { CX, back, headTop, hw, headH, mood = 0, O = {} } = G;
  const C = colors(cfg);
  const p = painter(ctx, CX, headTop, hw / 9, headH / 21);
  ctx.save(); ctx.lineJoin = "round"; ctx.lineCap = "round";

  const ear = "M -9.6 8.75 C -12.65 7.65 -12.65 11.5 -11.25 13.15 C -10.65 13.9 -9.8 13.85 -9.4 12.9 Z";
  const inner = "M -11.1 9.55 Q -10.0 9.0 -10.05 10.45 L -10.65 11.9";
  for (const s of [-1, 1]) {
    p.shape(s < 0 ? ear : p.mirror(ear), s < 0 ? C.skin : C.skinD, .78);
    p.line(s < 0 ? inner : p.mirror(inner), C.nose, .34);
  }

  if (!back) {
    const face = "M 0 -.35 C -6.7 -.65 -10.55 2.8 -10.45 8.1 C -10.55 11.5 -10.0 15.1 -8.5 17.4 C -6.7 20.05 -3.6 21.25 0 21.3 C 3.6 21.25 6.7 20.05 8.5 17.4 C 10.0 15.1 10.55 11.5 10.45 8.1 C 10.55 2.8 6.7 -.65 0 -.35 Z";
    p.shape(face, C.skin, .92);
    frontFace(p, cfg, C, mood, hw, headH, ctx);
    frontBeard(p, cfg, C);

    if (cfg.hairStyle === 15) {
    const hair = "M -10.65 10.25 C -11.25 7.2 -11.4 4.0 -10.15 1.6 C -9.15 -.25 -7.65 -1.45 -5.85 -2.05 Q -5.15 -2.45 -4.65 -2.95 Q -4.15 -2.9 -3.35 -2.75 C -2.0 -3.15 -.7 -3.25 .35 -3.1 Q 1.45 -3.25 2.15 -3.55 Q 2.75 -3.25 3.35 -2.65 C 5.4 -2.35 6.9 -1.65 7.85 -.95 Q 8.6 -.85 9.0 -.45 Q 9.0 -.05 9.35 .45 C 11.1 2.35 11.25 6.4 10.65 10.25 L 9.5 9.65 L 9.1 5.2 C 8.5 3.3 7.6 2.8 6.5 2.55 Q 5.2 3.2 3.65 3.05 Q 4.25 2.55 4.4 2.25 Q 1.8 3.3 -.75 3.15 Q .05 2.65 .35 2.3 Q -2.8 3.3 -5.65 3.0 Q -7.9 2.95 -9.05 5.1 L -9.55 9.65 Z";
    p.shape(hair, C.hair, .86);
    p.clip(hair, () => {
      p.fill("M 6.7 -3 L 12 -3 L 12 12 L 8.8 12 L 8.8 5.0 Q 9.3 1.0 6.7 -3 Z", C.hairD);
      p.line("M -8.8 2.0 C -7.8 -.3 -5.6 -1.4 -2.7 -1.65 M -5.8 .75 C -3.6 -1.0 -.5 -1.65 1.8 -1.25 M -.2 .15 C 1.8 -1.1 4.4 -1.05 6.5 .15 M 4.2 1.0 Q 6.6 .65 8.1 1.8", C.hairD, .48);
    });
    }
  } else {
    // The entire back of the skull is hair; no beard is drawn from behind.
    if (cfg.hairStyle === 15) {
    const hair = "M -10.85 7.0 C -11.35 3.5 -10.6 .85 -8.75 -.75 C -7.6 -1.7 -6.2 -2.3 -5.0 -2.55 Q -4.3 -3.0 -3.7 -3.1 L -2.65 -2.9 C -.9 -3.3 .8 -3.3 2.05 -3.0 Q 2.8 -3.35 3.3 -3.05 L 4.2 -2.45 C 7.1 -1.85 9.3 -.35 10.25 1.65 C 11.3 3.9 11.15 8.1 10.65 11.5 C 10.25 15.1 8.55 17.8 5.9 19.5 Q 3.6 21.05 1.7 20.75 Q .5 21.55 -.85 20.95 Q -2.8 21.25 -4.1 20.1 C -7.6 18.95 -10.1 15.8 -10.65 11.6 C -10.9 10.0 -10.95 8.4 -10.85 7.0 Z";
    p.shape(hair, C.hair, .90);
    p.clip(hair, () => {
      p.fill("M 5.8 -3.5 C 9.5 1.0 9.0 9.0 7.7 13.1 C 6.5 17.1 3.8 19.6 .5 21.5 L 12 22 L 12 -4 Z", C.hairD);
      p.line("M -1.2 -1.8 C -4.8 -1.5 -7.4 .2 -8.6 2.4 M 1.0 -1.9 C -1.0 -.5 -2.8 .5 -4.5 1.6 M 2.1 -1.5 Q 5.0 -.8 7.0 1.0 M -8.8 6.8 C -8.8 10.8 -7.6 14.6 -5.4 17.4 M -5.9 7.4 C -5.8 11.5 -4.5 15.3 -2.3 18.5 M -2.6 11.7 Q -1.8 15.6 .1 18.9 M 5.8 7.5 C 6.2 11.3 4.8 15.3 2.5 18.2 M 8.7 7.4 C 8.6 11.5 7.3 14.7 5.5 17.0", C.hairL, .36);
    });
    } else {
      p.shape("M 0 -.35 C -6.7 -.65 -10.55 2.8 -10.45 8.1 C -10.55 11.5 -10.0 15.1 -8.5 17.4 C -6.7 20.05 -3.6 21.25 0 21.3 C 3.6 21.25 6.7 20.05 8.5 17.4 C 10.0 15.1 10.55 11.5 10.45 8.1 C 10.55 2.8 6.7 -.65 0 -.35 Z", cfg.hairStyle === 7 ? C.skin : C.hair, .9);
    }
  }

  if (cfg.hairStyle !== 15) { ctx.restore(); return; }
  finishCropHead(p, cfg, back, C, O);
  ctx.restore();
}
function finishCropHead(p, cfg, back, C, O) {
  // Outfit accessories retain their place when the head is redrawn.
  if (!back && cfg.headwear !== "bandana") {
    if (O.visorBand) {
      p.shape("M -10.7 7.7 L 10.7 7.7 L 10.3 11.5 L 0 12.0 L -10.3 11.5 Z", "#c99a2e", .8);
      p.fill("M -10.0 8.2 L 10.0 8.2 L 9.6 10.9 L 0 11.3 L -9.6 10.9 Z", "#b5222a");
    } else if (O.headband) {
      p.shape("M -10.7 4.4 L 10.7 4.4 L 10.5 7.2 L -10.5 7.2 Z", "#25232b", .7);
    } else if (O.spectacles) {
      p.line("M -8.0 8.15 L -1.65 8.15 L -1.95 11.35 L -7.55 11.35 Z M 1.65 8.15 L 8.0 8.15 L 7.55 11.35 L 1.95 11.35 Z M -1.65 9.0 L 1.65 9.0", INK, .55);
    }
  } else if (back && cfg.headwear !== "bandana" && (O.visorBand || O.headband)) {
    p.shape("M -10.8 4.4 L 10.8 4.4 L 10.6 7.3 L -10.6 7.3 Z", O.visorBand ? "#c99a2e" : "#25232b", .7);
  }
  if (cfg.headwear === "bandana") back ? bandBack(p) : bandFront(p, C, cfg);
}


// Matching accessories when the player combines them with another hairstyle.
export function paintCropAccessories(ctx, cfg, G) {
  const C = colors(cfg);
  const p = painter(ctx, G.CX, G.headTop, G.hw / 9, G.headH / 21);
  ctx.save(); ctx.lineJoin = "round"; ctx.lineCap = "round";
  if (G.finishOnly) {
    finishCropHead(p, cfg, G.back, C, G.O || {});
  } else {
    if (!G.back) frontBeard(p, cfg, C);
    if (cfg.headwear === "bandana") G.back ? bandBack(p) : bandFront(p, C, cfg);
  }
  ctx.restore();
}

function sideBeard(p, cfg, C) {
  const B = C.B;
  if (!B) return;
  if (cfg.beard === "goatee") {
    p.shape("M 3.3 17.8 Q 5.7 18.1 8.25 17.5 C 9.0 19.1 8.0 21.4 5.5 21.9 C 3.7 22.1 2.8 20.4 3.3 17.8 Z", B.base, .65);
  } else {
    const d = "M -1.15 5.8 L .65 5.9 L .65 9.35 C 1.3 11.5 2.5 12.8 3.9 13.65 C 5.2 14.4 6.1 14.7 6.8 15.0 L 7.65 14.65 C 8.3 15.15 8.45 15.8 8.15 16.3 C 8.65 16.8 8.55 17.3 8.35 17.65 C 9.05 18.65 8.65 20.25 7.35 21.15 C 5.65 22.3 2.25 22.15 -.05 20.75 C -2.65 20.05 -4.0 17.65 -3.65 15.35 C -3.1 12.2 -2.15 9.0 -1.15 5.8 Z";
    p.fill(d, B.base);
    p.clip(d, () => {
      p.fill("M -3.5 13 C -1.8 16.5 -.1 18.8 2.5 19.8 C 4.7 20.8 6.8 20.6 8.6 19.7 L 10 23 L -4 23 Z", B.dark);
      if (cfg.beard === "ginger") {
        p.fill("M 3.1 20.15 Q 4.4 19.7 4.8 18.9 Q 5.4 19.3 5.8 18.65 Q 6.4 19.1 7.0 18.45 L 8.65 18.35 C 9.1 19.8 8.0 21.35 6.35 21.75 Q 4.5 22.0 3.1 21.15 Q 4.0 20.7 3.1 20.15 Z", B.mid);
        p.fill("M 4.25 20.25 Q 5.15 19.95 5.5 19.35 Q 6.1 19.8 6.8 19.05 L 8.25 18.95 Q 8.3 20.25 6.65 21.15 Q 5.2 21.35 4.25 20.25 Z", B.chin);
        p.line("M 5.0 19.8 Q 5.4 20.5 6.0 20.85 M 6.5 19.5 Q 6.8 20.1 7.2 20.5", B.mid, .30);
      }
      p.line("M -.95 13.2 Q -.8 16.0 .5 18.0 M 1.35 14.4 Q 1.8 16.8 3.3 18.5 M 3.7 15.1 Q 4.0 16.5 4.8 17.5 M -1.9 15.5 Q -1.3 18.0 .5 19.6", B.line, .33);
    });
    p.line("M -1.15 5.8 C -2.15 9.0 -3.1 12.2 -3.65 15.35 C -4.0 17.65 -2.65 20.05 -.05 20.75 C 2.25 22.15 5.65 22.3 7.35 21.15 C 8.65 20.25 9.05 18.65 8.35 17.65", INK, .86);
    p.line("M .65 9.35 C 1.3 11.5 2.5 12.8 3.9 13.65 C 5.2 14.4 6.1 14.7 6.8 15.0", B.line, .38);
  }
  // Upturned corner of a friendly smile.
  p.line("M 4.65 16.15 Q 6.35 17.35 8.35 16.55", INK, .50);
  p.fill("M 5.65 16.65 Q 7.0 17.15 8.05 16.75 L 7.65 17.35 Q 6.5 17.55 5.65 16.65 Z", "#f4ead6");
  p.fill("M 7.65 14.0 C 6.25 13.95 4.85 14.9 3.85 16.35 C 5.35 16.35 6.55 15.75 7.5 15.55 Q 8.3 15.75 8.85 15.25 C 8.75 14.65 8.25 14.15 7.65 14.0 Z", B.base);
  p.line("M 4.0 16.3 C 5.35 16.25 6.55 15.75 7.5 15.55 Q 8.3 15.75 8.85 15.25", B.dark, .40);
  p.line("M 7.25 14.5 Q 5.8 14.95 4.9 15.75", B.line, .28);
}

function sideEar(p, C) {
  p.shape("M -1.0 8.9 C -3.65 7.9 -4.25 10.65 -3.35 12.35 C -2.65 13.7 -.95 13.8 -.45 12.35 L .0 10.2 Z", C.skin, .72);
  p.line("M -1.25 9.65 C -2.85 9.15 -3.15 10.9 -2.35 11.65 L -1.55 12.15 M -1.3 10.45 Q -2.05 10.55 -1.65 11.4", C.nose, .36);
}

function sideBand(p) {
  const d = "M -11.15 2.85 C -6.4 1.55 2.5 .6 7.65 .95 L 7.9 4.35 C 2.5 4.15 -6.0 5.1 -11.75 6.35 Z";
  p.shape(d, CLOTH, .78);
  p.clip(d, () => {
    p.fill("M -12 5.65 C -6 4.55 2.5 3.65 8.3 3.8 L 8.3 5 L -12 7 Z", CLOTH_D);
    p.fill("M -12 2 L -9.3 2 L -9.5 7 L -12 7 Z", CLOTH_D);
    paisley(p, [
      [-9.7, 4.45, .52, -12, 1], [-7.35, 3.55, .70, 14, 0],
      [-4.85, 4.05, .53, -30, 1], [-2.95, 2.65, .72, -8, 0],
      [-.45, 3.35, .62, 24, 0], [1.8, 2.15, .57, -18, 1],
      [4.05, 2.95, .69, 8, 0], [6.5, 2.15, .61, -25, 0],
      [-5.8, 2.65, .33, 25, 0], [2.1, 3.5, .30, -10, 0]
    ]);
  });
  p.line(d, INK, .78);
  p.shape("M -11.7 4.0 C -13.4 3.8 -14.7 4.4 -16.15 5.25 L -15.45 6.05 L -16.0 6.85 C -14.35 6.45 -12.8 5.85 -11.5 5.45 Z", CLOTH, .65);
  p.shape("M -11.65 5.0 C -12.7 6.6 -13.45 8.15 -13.85 9.85 L -12.75 9.45 L -12.05 10.05 C -11.65 8.3 -10.95 6.8 -10.45 5.45 Z", CLOTH_D, .65);
  p.shape("M -12.65 3.65 Q -11.65 3.05 -10.75 3.75 L -10.65 5.75 Q -11.65 6.65 -12.75 5.85 Q -13.25 4.75 -12.65 3.65 Z", CLOTH, .70);
  p.line("M -12.25 4.05 L -11.25 5.65", INK, .36);
}

export function paintCropSide(ctx, cfg, G) {
  const { x, top, hh, O = {} } = G;
  const C = colors(cfg);
  const p = painter(ctx, x, top, hh / 21, hh / 21);
  ctx.save(); ctx.lineJoin = "round"; ctx.lineCap = "round";
  const face = "M -1.0 -.25 C -7.1 -.65 -10.85 2.85 -11.05 8.0 C -11.25 12.4 -9.1 16.25 -5.85 18.55 C -3.0 20.8 .85 21.65 4.65 21.05 C 6.85 20.7 8.05 19.75 8.05 18.45 L 7.85 17.15 L 8.35 16.45 L 7.8 15.55 L 7.85 14.25 L 11.0 13.65 Q 12.05 13.35 11.55 12.55 L 7.55 7.25 Q 7.85 6.65 7.65 5.65 L 7.55 3.65 C 7.15 1.15 3.5 -.25 -1.0 -.25 Z";
  p.shape(face, C.skin, .92);
  p.fill("M -9.8 11.8 C -7.5 16.6 -3.0 19.8 2.0 20.1 L 4.8 21.0 C .5 21.6 -3.4 20.5 -5.85 18.55 C -8.1 16.8 -9.5 14.4 -9.8 11.8 Z", C.skinD);
  if (cfg.beard === "ginger") p.fill("M 2.7 11.85 Q 4.6 10.95 6.4 11.55 Q 5.5 12.65 3.3 12.75 Z", C.cheek);
  p.line("M 9.1 13.45 Q 9.8 12.95 10.45 13.45", C.nose, .36);

  if (cfg.hairStyle === 15) {
  const hair = "M 7.65 2.75 C 7.5 .65 5.85 -.95 3.65 -1.85 Q 2.75 -2.35 2.45 -2.85 Q 1.65 -2.85 .85 -2.65 C -1.4 -3.05 -3.0 -2.95 -4.25 -2.55 Q -5.35 -2.75 -5.95 -2.55 L -6.55 -1.85 C -9.65 -.75 -11.75 2.0 -12.05 5.25 Q -12.35 6.0 -12.55 6.45 L -12.05 7.15 C -12.05 10.4 -10.65 13.8 -8.55 16.25 L -6.4 17.65 Q -4.7 20.0 -2.0 20.0 C -2.4 17.0 -1.9 13.9 -1.0 12.0 L .65 11.15 L 1.05 6.25 C 2.2 4.25 4.0 3.25 5.65 3.15 L 7.65 2.75 Z";
  p.shape(hair, C.hair, .86);
  p.clip(hair, () => {
    p.fill("M -12.8 8.0 C -9.4 7.5 -7.8 10.5 -7.0 13.0 L -5.5 18 L -13 18 Z", C.hairD);
    p.line("M 5.7 -.6 C 2.2 -2.0 -2.8 -1.5 -6.3 .25 M 1.5 .65 C -3.0 .0 -7.5 1.5 -9.8 3.8 M -7.5 6.5 C -9.6 8.3 -9.5 11.2 -7.8 14.5 M -4.8 6.1 C -6.1 8.4 -5.7 11.9 -5.4 14.8 M -1.0 4.7 Q -1.7 6.2 -1.1 7.8", C.hairL, .36);
  });
  }
  sideBeard(p, cfg, C);
  sideEar(p, C);

  const eye = "M 4.05 9.0 Q 5.65 7.85 7.35 8.85 Q 6.65 10.35 5.35 10.25 Q 4.45 10.0 4.05 9.0 Z";
  p.fill(eye, "#f5efdf");
  p.clip(eye, () => {
    p.fill("M 5.65 8 L 7.25 8 L 7.25 10.5 L 5.65 10.5 Z", "#426078");
    p.fill("M 6.3 8.2 L 7.25 8.2 L 7.25 10.1 L 6.3 10.1 Z", "#211b18");
  });
  p.line("M 3.9 8.9 Q 5.65 7.75 7.4 8.8", INK, .58);
  p.fill("M 3.65 7.25 Q 5.5 6.35 7.55 6.95 L 7.55 7.75 Q 5.65 7.35 3.8 8.0 Z", tint(cfg.hairColor || "#c98a4e", "#382116", .48));
  if (!C.B) p.line("M 4.8 16.1 Q 6.4 17.2 8.2 16.4", INK, .5);

  if (cfg.hairStyle === 15) finishCropSide(p, cfg, O);
  ctx.restore();
}
function finishCropSide(p, cfg, O) {
  if (cfg.headwear === "bandana") sideBand(p);
  else if (O.visorBand) {
    p.shape("M -3.3 8.05 L 8.0 8.05 L 7.9 11.15 L -3.3 11.0 Z", "#c99a2e", .7);
    p.fill("M -.2 8.5 L 7.6 8.5 L 7.5 10.7 L -.2 10.6 Z", "#b5222a");
  } else if (O.headband) p.shape("M -11.3 4.5 L 7.7 4.5 L 7.6 7.1 L -11.4 7.1 Z", "#25232b", .7);
  else if (O.spectacles) p.line("M 3.1 8.1 L 8.0 8.1 L 7.9 11.1 L 3.3 11.1 Z M -1 8.8 L 3.1 8.8", INK, .55);
 }


export function paintSideCropAccessories(ctx, cfg, G) {
  const C = colors(cfg);
  const p = painter(ctx, G.x, G.top, G.hh / 21, G.hh / 21);
  ctx.save(); ctx.lineJoin = "round"; ctx.lineCap = "round";
  if (G.finishOnly) {
    if (cfg.hairStyle !== 7) sideEar(p, C);
    finishCropSide(p, cfg, G.O || {});
    ctx.restore();
    return;
  }
  sideBeard(p, cfg, C);
  if (C.B) sideEar(p, C);
  if (cfg.headwear === "bandana") sideBand(p);
  ctx.restore();
}
