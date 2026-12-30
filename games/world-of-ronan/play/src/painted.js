import { paintSideCharacter } from "./sidePaint.js";
import { paintArmorBody, paintArmorArms } from "./armorPaint.js";
// A World of Ronan — hand-painted 90s comic-book character painter.
// Draws smooth, ink-outlined, matte cel-shaded characters (no pixel blocks) with
// animation poses: idle, walk, run, sneak, jump, land, melee, ranged, cast.

const INK = "#16110d";

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(hex, target, t) {
  const c = rgb(hex).map((v, i) => Math.round(v + (target[i] - v) * t));
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
}
const dk = (hex, t = 0.25) => mix(hex, [22, 17, 13], t);
const lt = (hex, t = 0.2) => mix(hex, [255, 246, 226], t);

export const POSES = ["idle", "walk1", "walk2", "walk3", "walk4", "sneak", "sneak1", "sneak2", "jump", "land",
  "kneel", "melee1", "melee2", "melee3", "bow1", "bow2", "xbow", "throw1", "throw2", "cast1", "cast2"];

// Pose parameters. stride: leg phase (-1..1), arm: arm swing, crouch, lift, lean.
function poseParams(pose, t = 0) {
  const p = { stride: 0, arm: 0, crouch: 0, air: 0, lean: 0, breath: Math.sin(t * 2.2), action: null, phase: 0, sway: 0 };
  switch (pose) {
    case "walk1": p.stride = 1; p.arm = 1; break;
    case "walk2": p.stride = 0.15; p.arm = 0.15; p.bob = -1; break;
    case "walk3": p.stride = -1; p.arm = -1; break;
    case "walk4": p.stride = -0.15; p.arm = -0.15; p.bob = -1; break;
    case "run1": p.stride = 1.35; p.arm = 1.3; p.lean = 0.08; break;
    case "run2": p.stride = -1.35; p.arm = -1.3; p.lean = 0.08; break;
    case "sneak": p.crouch = 1; break;
    case "sneak1": p.crouch = 1; p.stride = 0.6; p.arm = 0.4; break;
    case "sneak2": p.crouch = 1; p.stride = -0.6; p.arm = -0.4; break;
    case "jump": p.air = 1; break;
    case "land": p.crouch = 0.55; break;
    case "kneel": p.crouch = 2.3; p.kneel = 1; p.lean = 0.12; break;
    case "melee1": p.action = "melee"; p.phase = 0; break;
    case "melee2": p.action = "melee"; p.phase = 1; break;
    case "melee3": p.action = "melee"; p.phase = 2; break;
    case "bow1": p.action = "bow"; p.phase = 0; break;
    case "bow2": p.action = "bow"; p.phase = 1; break;
    case "xbow": p.action = "xbow"; break;
    case "throw1": p.action = "throw"; p.phase = 0; break;
    case "throw2": p.action = "throw"; p.phase = 1; break;
    case "cast1": p.action = "cast"; p.phase = 0; break;
    case "cast2": p.action = "cast"; p.phase = 1; break;
    case "cast3": p.action = "cast"; p.phase = 2; break;
    case "xbow2": p.action = "xbow"; p.phase = 1; break;
    default: break;
  }
  return p;
}

function capsule(ctx, x0, y0, x1, y1, r0, r1, fill, outline = true) {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const ang = Math.atan2(dy, dx);
  const nx = -dy / len, ny = dx / len;
  ctx.beginPath();
  ctx.moveTo(x0 + nx * r0, y0 + ny * r0);
  ctx.lineTo(x1 + nx * r1, y1 + ny * r1);
  ctx.arc(x1, y1, r1, ang + Math.PI / 2, ang - Math.PI / 2, true);
  ctx.lineTo(x0 - nx * r0, y0 - ny * r0);
  ctx.arc(x0, y0, r0, ang - Math.PI / 2, ang + Math.PI / 2, true);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline) { ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.lineJoin = "round"; ctx.stroke(); }
}

function outlined(ctx, pathFn, fill, lw = 2.2) {
  ctx.beginPath();
  pathFn(ctx);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;
  ctx.lineJoin = "round";
  ctx.stroke();
}

// Flat cel shadow on the right side of a shape: clip to the shape, paint a darker band.
function celShadow(ctx, pathFn, color, xFrom) {
  ctx.save();
  ctx.beginPath();
  pathFn(ctx);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = dk(color, 0.26);
  ctx.fillRect(xFrom, -50, 300, 400);
  ctx.restore();
}

let WC = null; // active weapon color map {weaponId:{primary,trim}}
function drawWeapon(ctx, id, x, y, ang, scale = 1) {
  const cc = WC && WC[id === "staff" ? "staff" : id];
  const P1 = (d) => (cc && cc.primary) || d;
  const T1 = (d) => (cc && cc.trim) || d;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(scale, scale);
  ctx.lineJoin = "round";
  const strokeFill = (fill) => { ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(); };
  if (id === "axe" || id === "throwaxe") {
    ctx.beginPath(); ctx.rect(-2, -34, 4, 44); strokeFill(P1("#7a5230"));
    ctx.beginPath(); ctx.moveTo(1, -34); ctx.lineTo(14, -38); ctx.quadraticCurveTo(20, -28, 14, -18); ctx.lineTo(1, -22); strokeFill(T1("#c2c8ce"));
  } else if (id === "mace") {
    ctx.beginPath(); ctx.rect(-2, -30, 4, 40); strokeFill(P1("#6b4526"));
    ctx.beginPath(); ctx.arc(0, -36, 8, 0, Math.PI * 2); strokeFill(T1("#aab2b8"));
    ctx.fillStyle = dk("#aab2b8", 0.3); ctx.beginPath(); ctx.arc(3, -34, 4, 0, Math.PI * 2); ctx.fill();
  } else if (id === "halberd") {
    ctx.beginPath(); ctx.rect(-1.8, -62, 3.6, 80); strokeFill(P1("#7a5230"));
    ctx.beginPath(); ctx.moveTo(0, -74); ctx.lineTo(4, -60); ctx.lineTo(-4, -60); strokeFill(id === "knives" ? P1("#c9d0d6") : T1("#c9d0d6"));
    ctx.beginPath(); ctx.moveTo(2, -60); ctx.quadraticCurveTo(18, -56, 4, -44); strokeFill(T1("#c2c8ce"));
  } else if (id === "bow") {
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(-6, 0, 26, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = P1("#8a5a30"); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-6, 0, 26, -1.25, 1.25); ctx.stroke();
    const pull = scale < 0 ? 0 : 0;
    ctx.strokeStyle = "#efe6d2"; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(2, -25); ctx.lineTo(2 - (drawWeapon.pull || 0), 0); ctx.lineTo(2, 25); ctx.stroke();
    void pull;
  } else if (id === "crossbow") {
    ctx.beginPath(); ctx.rect(-3, -8, 6, 34); strokeFill(P1("#7a5230"));
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-20, -8); ctx.quadraticCurveTo(0, -16, 20, -8); ctx.stroke();
    ctx.strokeStyle = T1("#6b4526"); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-20, -8); ctx.quadraticCurveTo(0, -16, 20, -8); ctx.stroke();
    ctx.strokeStyle = "#efe6d2"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-19, -8); ctx.lineTo(0, -2); ctx.lineTo(19, -8); ctx.stroke();
  } else if (id === "knives") {
    ctx.beginPath(); ctx.moveTo(-2, 6); ctx.lineTo(2, 6); ctx.lineTo(1.5, -14); ctx.lineTo(0, -19); ctx.lineTo(-1.5, -14); strokeFill(id === "knives" ? P1("#c9d0d6") : T1("#c9d0d6"));
    ctx.beginPath(); ctx.rect(-2, 6, 4, 8); strokeFill(T1("#6b4526"));
  } else if (id === "dagger") {
    ctx.beginPath(); ctx.moveTo(-2.4, -3); ctx.lineTo(2.4, -3); ctx.lineTo(1.8, -20); ctx.lineTo(0, -26); ctx.lineTo(-1.8, -20); ctx.closePath(); strokeFill(P1("#c9d0d6"));
    ctx.beginPath(); ctx.rect(-6, -4, 12, 2.6); strokeFill(T1("#c9a24a"));
    ctx.beginPath(); ctx.rect(-1.8, -1.5, 3.6, 9); strokeFill(T1("#5e3c22"));
  } else if (id === "staff") {
    ctx.beginPath(); ctx.rect(-1.8, -58, 3.6, 72); strokeFill(P1("#7a5230"));
    ctx.beginPath(); ctx.arc(0, -60, 5, 0, Math.PI * 2); strokeFill(T1("#c9a24a"));
  } else {
    // sword
    ctx.beginPath(); ctx.moveTo(-3.2, -4); ctx.lineTo(3.2, -4); ctx.lineTo(2.6, -40); ctx.lineTo(0, -47); ctx.lineTo(-2.6, -40); strokeFill(P1("#c9d0d6"));
    ctx.strokeStyle = "#8e979e"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, -38); ctx.stroke();
    ctx.beginPath(); ctx.rect(-9, -5, 18, 3.6); strokeFill(T1("#c9a24a"));
    ctx.beginPath(); ctx.rect(-2, -1.5, 4, 11); strokeFill(T1("#5e3c22"));
    ctx.beginPath(); ctx.arc(0, 11, 2.6, 0, Math.PI * 2); strokeFill(T1("#c9a24a"));
  }
  ctx.restore();
}


// Expressive 90s animated-series face (Bruce Timm / X-Men TAS): crisp ink, angled brows,
// strong cheekbones, angular nose shadow, confident mouth. Normal friendly eyes only.
export function paintFace(ctx, cfg, { headTop, chin, hw, headH, mood = 0 }) {
  const CX = 72;
  const fem = cfg.style === "feminine";
  const ei = (cfg.eyes ?? 1) | 0, ni = (cfg.nose ?? 4) | 0, mi = (cfg.mouth ?? 3) | 0;
  const eyeY = headTop + headH * 0.45;
  const noseY = headTop + headH * 0.66;
  const mouthY = headTop + headH * 0.82;
  const span = hw * 0.46;
  const ew = 2.0 + (ei % 4) * 0.25;
  const eh = 1.15 + ((ei >> 2) % 3) * 0.22;
  const iris = ["#345987", "#3a6939", "#5c3b22", "#474a56", "#6b4a2b"][ei % 5];
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  // Crisp flat cel shadow on the right cheek & jaw plane
  ctx.fillStyle = dk(cfg.skin, 0.19);
  ctx.beginPath();
  ctx.moveTo(CX + hw * 0.36, eyeY - 1);
  ctx.lineTo(CX + hw * 0.88, eyeY + 1);
  ctx.lineTo(CX + hw * 0.72, chin - 1.5);
  ctx.lineTo(CX + hw * 0.22, chin - 0.5);
  ctx.lineTo(CX + hw * 0.34, mouthY);
  ctx.closePath();
  ctx.fill();
  for (const side of [-1, 1]) {
    const ex = CX + side * span;
    // sclera
    ctx.beginPath();
    ctx.moveTo(ex - ew, eyeY + 0.15);
    ctx.quadraticCurveTo(ex, eyeY - eh - (fem ? 0.35 : 0.05), ex + ew, eyeY - 0.1);
    ctx.quadraticCurveTo(ex, eyeY + eh * 0.9, ex - ew, eyeY + 0.15);
    ctx.closePath();
    ctx.fillStyle = "#f6f1e6";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    // iris + pupil (normal friendly eye, never glowing)
    ctx.beginPath();
    ctx.ellipse(ex + side * 0.1, eyeY, eh * 0.72, eh * 0.82, 0, 0, Math.PI * 2);
    ctx.fillStyle = iris;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(ex + side * 0.1, eyeY, eh * 0.34, eh * 0.45, 0, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
    // bold upper lid line
    ctx.strokeStyle = INK;
    ctx.lineWidth = fem ? 1.55 : 1.35;
    ctx.beginPath();
    ctx.moveTo(ex - ew - 0.3, eyeY + 0.1);
    ctx.quadraticCurveTo(ex, eyeY - eh - 0.65, ex + ew + 0.5, eyeY - 0.35);
    ctx.stroke();
    if (fem) {
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(ex + side * ew, eyeY - 0.3);
      ctx.lineTo(ex + side * (ew + 1.5), eyeY - 1.45);
      ctx.stroke();
    }
    // bold angled 90s TAS brow
    const browLift = mood === 0 ? -0.5 : mood === 2 ? 0.8 : 0;
    const angry = mood === 2 ? side * 1.1 : side * 0.35;
    ctx.strokeStyle = dk(cfg.hairColor || "#1a1410", 0.25);
    ctx.lineWidth = fem ? 1.15 : 1.85;
    ctx.beginPath();
    ctx.moveTo(ex - ew - 0.3, eyeY - eh - 1.9 + browLift - angry);
    ctx.lineTo(ex + side * 0.3, eyeY - eh - 2.9 + browLift);
    ctx.lineTo(ex + ew + 0.6, eyeY - eh - 1.7 + browLift + angry);
    ctx.stroke();
  }
  // Sharp angular 90s nose bridge + underside shadow
  const nw = 1.0 + (ni % 4) * 0.25;
  ctx.strokeStyle = dk(cfg.skin, 0.56);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(CX - 0.2, eyeY + 1.8);
  ctx.lineTo(CX - nw * 0.35, noseY);
  ctx.lineTo(CX + nw * 0.9, noseY + 0.4);
  ctx.stroke();
  // Confident small 90s mouth
  const mw = 2.1 + (mi % 4) * 0.35;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  if (mood === 0 || mi % 3 === 0) {
    ctx.moveTo(CX - mw, mouthY + 0.1);
    ctx.quadraticCurveTo(CX, mouthY + 1.2, CX + mw, mouthY - 0.35);
  } else if (mood === 2 || mi % 3 === 1) {
    ctx.moveTo(CX - mw, mouthY + 0.4);
    ctx.quadraticCurveTo(CX, mouthY - 0.8, CX + mw, mouthY + 0.4);
  } else {
    ctx.moveTo(CX - mw, mouthY);
    ctx.lineTo(CX + mw, mouthY - 0.25);
  }
  ctx.stroke();
  if (fem) {
    ctx.fillStyle = "#a33d48";
    ctx.beginPath();
    ctx.moveTo(CX - mw + 0.3, mouthY);
    ctx.quadraticCurveTo(CX, mouthY + 1.7, CX + mw - 0.3, mouthY);
    ctx.quadraticCurveTo(CX, mouthY + 0.5, CX - mw + 0.3, mouthY);
    ctx.fill();
  } else {
    // Crisp Bruce Timm chin-cleft / lower-lip shadow dash
    ctx.strokeStyle = dk(cfg.skin, 0.48);
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(CX - 1.4, mouthY + 2.1);
    ctx.lineTo(CX + 1.4, mouthY + 2.1);
    ctx.stroke();
    // Subtle cheekbone ink accent on left cheek
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(CX - hw * 0.65, noseY - 0.5);
    ctx.lineTo(CX - hw * 0.42, noseY + 1.6);
    ctx.stroke();
  }
  ctx.restore();
}

const BEARD_COLS = {
  ginger: { base: "#cf7c3e", dark: "#9a5226", light: "#e8b87e", chin: "#e3cba0" },
  brown:  { base: "#5a3a22", dark: "#3a2414", light: "#7a5436", chin: "#6e4a2e" },
  goatee: { base: "#4a3020", dark: "#2e1d12", light: "#6a4a32", chin: "#5a3c28" },
};

function paisleyMarks(ctx, pts, scale = 1) {
  ctx.save();
  ctx.strokeStyle = "#1d1a18"; ctx.fillStyle = "#1d1a18"; ctx.lineWidth = 0.55 * scale;
  for (const [x, y, r] of pts) {
    // small paisley teardrop curl
    ctx.beginPath();
    ctx.moveTo(x, y - 1.3 * scale);
    ctx.quadraticCurveTo(x + 1.4 * scale, y - 0.2 * scale, x + 0.5 * scale, y + 1.1 * scale);
    ctx.quadraticCurveTo(x - 1.2 * scale, y + 1.0 * scale, x - 1.0 * scale, y - 0.3 * scale);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y + 0.1 * scale, 0.38 * scale, 0, Math.PI * 2); ctx.fill();
  }
  // dotted border rows
  ctx.restore();
}

export function paintBeardAndHeadwear(ctx, cfg, G) {
  const { CX, back, headTop, chin, hw, headH, hair } = G;
  const beard = BEARD_COLS[cfg.beard] ? cfg.beard : "none";
  const band = cfg.headwear === "bandana";
  const hh = headH;
  ctx.save();
  ctx.lineJoin = "round"; ctx.lineCap = "round";

  if (!back && beard !== "none") {
    const B = BEARD_COLS[beard];
    const mouthY = headTop + hh * 0.82;
    const noseY = headTop + hh * 0.66;
    if (beard === "goatee") {
      outlined(ctx, (c) => {
        c.moveTo(CX - 3.4, mouthY + 1.6);
        c.quadraticCurveTo(CX - 4.2, chin + 1.5, CX, chin + 3.2);
        c.quadraticCurveTo(CX + 4.2, chin + 1.5, CX + 3.4, mouthY + 1.6);
        c.quadraticCurveTo(CX, mouthY + 3.2, CX - 3.4, mouthY + 1.6);
      }, B.base, 1.4);
    } else {
      // Full short beard hugging a broad jaw, with sideburns up to the ears
      const jaw = (c) => {
        c.moveTo(CX - hw - 0.2, headTop + hh * 0.5);
        c.lineTo(CX - hw + 0.4, chin - hh * 0.2);
        c.lineTo(CX - hw * 0.56, chin + 1.4);
        c.quadraticCurveTo(CX, chin + 3.4, CX + hw * 0.56, chin + 1.4);
        c.lineTo(CX + hw - 0.4, chin - hh * 0.2);
        c.lineTo(CX + hw + 0.2, headTop + hh * 0.5);
        c.lineTo(CX + hw - 2.6, headTop + hh * 0.56);
        c.quadraticCurveTo(CX + hw - 3.2, mouthY - 1.2, CX + hw * 0.62, mouthY - 1.6);
        c.quadraticCurveTo(CX + hw * 0.5, mouthY + 2.2, CX + 3.6, mouthY + 2.6);
        c.quadraticCurveTo(CX, mouthY + 3.6, CX - 3.6, mouthY + 2.6);
        c.quadraticCurveTo(CX - hw * 0.5, mouthY + 2.2, CX - hw * 0.62, mouthY - 1.6);
        c.quadraticCurveTo(CX - hw + 3.2, mouthY - 1.2, CX - hw + 2.6, headTop + hh * 0.56);
        c.closePath();
      };
      const jawFill = (fill) => { ctx.beginPath(); jaw(ctx); ctx.fillStyle = fill; ctx.fill("evenodd"); };
      jawFill(B.base);
      ctx.beginPath(); jaw(ctx); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
      // Lighter, blond-gray chin patch (Blake's beard lightens at the chin)
      ctx.save(); ctx.beginPath(); jaw(ctx); ctx.clip("evenodd");
      ctx.fillStyle = B.chin;
      ctx.beginPath();
      ctx.moveTo(CX - hw * 0.42, chin - hh * 0.02);
      ctx.quadraticCurveTo(CX, chin - hh * 0.1, CX + hw * 0.42, chin - hh * 0.02);
      ctx.lineTo(CX + hw * 0.5, chin + 4);
      ctx.lineTo(CX - hw * 0.5, chin + 4);
      ctx.closePath(); ctx.fill();
      // cel shadow on the right cheek of the beard
      ctx.fillStyle = B.dark; ctx.globalAlpha = 0.55;
      ctx.fillRect(CX + hw * 0.5, headTop + hh * 0.5, hw, hh);
      ctx.globalAlpha = 1;
      // short beard texture strokes
      ctx.strokeStyle = B.dark; ctx.lineWidth = 0.6;
      for (const [dx, dy] of [[-0.72, 0.72], [-0.5, 0.86], [0.55, 0.84], [0.74, 0.7]]) {
        ctx.beginPath(); ctx.moveTo(CX + dx * hw, headTop + dy * hh); ctx.lineTo(CX + dx * hw * 0.92, headTop + dy * hh + 1.6); ctx.stroke();
      }
      ctx.restore();
      ctx.beginPath(); jaw(ctx); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
      // mouth opening stays skin: redraw inner edge ink
    }
    // Mustache
    const mCol = beard === "ginger" ? B.base : B.base;
    outlined(ctx, (c) => {
      c.moveTo(CX - 4.6, noseY + 2.2);
      c.quadraticCurveTo(CX - 2.2, noseY + 1.2, CX, noseY + 2.0);
      c.quadraticCurveTo(CX + 2.2, noseY + 1.2, CX + 4.6, noseY + 2.2);
      c.quadraticCurveTo(CX + 3.2, mouthY - 0.6, CX + 0.8, mouthY - 1.2);
      c.lineTo(CX, mouthY - 0.6);
      c.lineTo(CX - 0.8, mouthY - 1.2);
      c.quadraticCurveTo(CX - 3.2, mouthY - 0.6, CX - 4.6, noseY + 2.2);
    }, mCol, 1.1);
    // Warm friendly smile showing between mustache and beard
    ctx.strokeStyle = INK; ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(CX - 2.6, mouthY + 0.3);
    ctx.quadraticCurveTo(CX, mouthY + (beard === "ginger" ? 1.7 : 1.1), CX + 2.6, mouthY + 0.3);
    ctx.stroke();
    if (beard === "ginger") {
      // soft ruddy cheeks
      ctx.fillStyle = "#e39a7c"; ctx.globalAlpha = 0.38;
      for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(CX + side * hw * 0.62, noseY + 0.6, 2.2, 1.3, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.globalAlpha = 1;
      // strong straight nose: bridge line + defined base
      ctx.strokeStyle = dk(cfg.skin, 0.5); ctx.lineWidth = 1.0;
      ctx.beginPath(); ctx.moveTo(CX - 0.9, headTop + hh * 0.5); ctx.lineTo(CX - 1.1, noseY - 0.2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(CX - 1.8, noseY + 0.5); ctx.quadraticCurveTo(CX, noseY + 1.3, CX + 1.8, noseY + 0.5); ctx.stroke();
    }
  }
  if (back && beard !== "none" && beard !== "goatee") {
    // Beard edge peeking past the jaw from behind
    const B = BEARD_COLS[beard];
    for (const side of [-1, 1]) {
      outlined(ctx, (c) => {
        c.moveTo(CX + side * (hw - 0.4), headTop + hh * 0.62);
        c.lineTo(CX + side * (hw + 0.6), chin - hh * 0.12);
        c.lineTo(CX + side * (hw * 0.5), chin + 2.2);
        c.lineTo(CX + side * (hw * 0.55), chin - hh * 0.02);
        c.closePath();
      }, B.base, 1.2);
    }
    outlined(ctx, (c) => {
      c.moveTo(CX - hw * 0.5, chin + 0.4);
      c.quadraticCurveTo(CX, chin + 3.2, CX + hw * 0.5, chin + 0.4);
      c.lineTo(CX + hw * 0.4, chin - 0.6);
      c.quadraticCurveTo(CX, chin + 1.2, CX - hw * 0.4, chin - 0.6);
    }, BEARD_COLS[beard].chin, 1.1);
  }

  if (band) {
    const top = headTop + hh * 0.2;
    const bot = headTop + hh * 0.43;
    const cloth = "#f1eee6", clothD = "#d6d1c4";
    if (!back) {
      // Bandana worn as a headband across the brow, hair tousled above it
      const bandPath = (c) => {
        c.moveTo(CX - hw - 1.6, top + 0.4);
        c.quadraticCurveTo(CX, top - 1.2, CX + hw + 1.6, top + 0.4);
        c.lineTo(CX + hw + 1.4, bot + 0.4);
        c.quadraticCurveTo(CX, bot - 0.6, CX - hw - 1.4, bot + 0.4);
        c.closePath();
      };
      outlined(ctx, bandPath, cloth, 1.5);
      ctx.save(); ctx.beginPath(); bandPath(ctx); ctx.clip();
      ctx.fillStyle = clothD; ctx.fillRect(CX + hw * 0.45, top - 3, hw, hh * 0.4);
      paisleyMarks(ctx, [[-hw * 0.62, (top + bot) / 2], [-hw * 0.2, (top + bot) / 2 + 0.3], [hw * 0.22, (top + bot) / 2 + 0.3], [hw * 0.64, (top + bot) / 2]], 0.95);
      ctx.restore();
      ctx.beginPath(); bandPath(ctx); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
      // folded knot bulge at the side edge
      outlined(ctx, (c) => { c.ellipse(CX + hw + 1.6, (top + bot) / 2 + 0.2, 1.8, 2.6, 0.3, 0, Math.PI * 2); }, cloth, 1.2);
    } else {
      // Back of the head: band wraps around, knotted with two tails sticking out
      const bandPath = (c) => {
        c.moveTo(CX - hw - 2.2, top + 0.6);
        c.quadraticCurveTo(CX, top + 2.4, CX + hw + 2.2, top + 0.6);
        c.lineTo(CX + hw + 2.0, bot + 0.8);
        c.quadraticCurveTo(CX, bot + 2.6, CX - hw - 2.0, bot + 0.8);
        c.closePath();
      };
      outlined(ctx, bandPath, cloth, 1.5);
      ctx.save(); ctx.beginPath(); bandPath(ctx); ctx.clip();
      ctx.fillStyle = clothD; ctx.fillRect(CX + hw * 0.45, top - 3, hw + 4, hh * 0.4);
      paisleyMarks(ctx, [[-hw * 0.66, (top + bot) / 2 + 1.4], [-hw * 0.3, (top + bot) / 2 + 2], [hw * 0.34, (top + bot) / 2 + 2], [hw * 0.7, (top + bot) / 2 + 1.4]], 0.95);
      ctx.restore();
      ctx.beginPath(); bandPath(ctx); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
      // tails sticking out from the knot: one up and out, one down and out
      const ky = (top + bot) / 2 + 1.6;
      outlined(ctx, (c) => {
        c.moveTo(CX + 2.5, ky - 1.5);
        c.quadraticCurveTo(CX + 7, ky - 6, CX + 11.5, ky - 10.5);
        c.lineTo(CX + 13.6, ky - 8.2);
        c.quadraticCurveTo(CX + 9, ky - 3.5, CX + 4.2, ky + 1.2);
        c.closePath();
      }, cloth, 1.3);
      ctx.fillStyle = "#1d1a18"; ctx.beginPath(); ctx.arc(CX + 9.2, ky - 5.4, 0.7, 0, Math.PI * 2); ctx.fill();
      outlined(ctx, (c) => {
        c.moveTo(CX + 3, ky + 0.5);
        c.quadraticCurveTo(CX + 8, ky + 2.5, CX + 12.5, ky + 7.5);
        c.lineTo(CX + 10.6, ky + 9.6);
        c.quadraticCurveTo(CX + 6.5, ky + 5.5, CX + 2.2, ky + 2.6);
        c.closePath();
      }, clothD, 1.3);
      ctx.fillStyle = "#1d1a18"; ctx.beginPath(); ctx.arc(CX + 8.6, ky + 4.8, 0.7, 0, Math.PI * 2); ctx.fill();
      // the knot
      outlined(ctx, (c) => { c.ellipse(CX + 1.6, ky, 3.0, 2.7, 0, 0, Math.PI * 2); }, cloth, 1.3);
      ctx.strokeStyle = "#1d1a18"; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.moveTo(CX + 0.4, (top + bot) / 2 + 0.4); ctx.lineTo(CX + 2.6, (top + bot) / 2 + 2.8); ctx.stroke();
    }
  }
  ctx.restore();
}

export function paintCharacter(ctx, cfg, L, O, { view = "front", pose = "idle", time = 0, mood = 0, weapon = null, element = null, drawFace = null, colors = null, dir = "overhead", dirSign = 1 } = {}) {
  WC = colors || null;
  const P = poseParams(pose, time);
  if (view === "side" || view === "left" || view === "right") {
    paintSideCharacter(ctx, cfg, L, O, { ...P, left: view === "left" }, weapon, drawWeapon);
    return;
  }
  const back = view === "back";
  const fem = L.fem;
  const skin = cfg.skin;
  const hair = cfg.hairColor;
  const style = cfg.hairStyle;
  const CX = 72;
  const heavy = L.heavy;
  const crouchDrop = P.crouch * (L.dwarf ? 10 : 16);
  const bob = (P.bob || 0) + (pose === "idle" ? -Math.max(0, P.breath) * 0.9 : 0);
  const groundY = 165;
  const hipY = L.crotch - 6 + crouchDrop + bob - P.air * 2;
  const shoulderY = L.shoulderY + crouchDrop * 0.92 + bob - P.air * 2;
  const headShift = crouchDrop * 0.9;
  const headTop = L.headTop + headShift + bob - P.air * 2;
  const chin = L.chin + headShift + bob - P.air * 2;
  const hw = L.headW / 2;
  const legR = L.legT * 0.52;
  const armR = L.armT * 0.55;

  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // ---------- cloak / cape / flowing duster coat behind body
  const sway = Math.sin(time * 3.4 + P.stride * 1.8) * (L.hero ? 3.2 : 2.0) + P.stride * (L.hero ? 3.0 : 1.6);
  if (O.cape) {
    const pal = O.armor === "paladin";
    const w = L.sh + (pal ? 9 : 6);
    const botY = pal ? groundY - 12 : hipY + 38;
    const capePath = (c) => {
      c.moveTo(CX - L.sh + 2, shoulderY + 2);
      c.quadraticCurveTo(CX - w - 3 + sway, (shoulderY + botY) * 0.55, CX - w + sway * 1.5, botY);
      c.quadraticCurveTo(CX + sway, botY + 4, CX + w + sway * 1.5, botY);
      c.quadraticCurveTo(CX + w + 3 + sway, (shoulderY + botY) * 0.55, CX + L.sh - 2, shoulderY + 2);
    };
    outlined(ctx, capePath, O.cape, 2.5);
    celShadow(ctx, capePath, O.cape, CX + L.sh * 0.35);
    ctx.beginPath(); capePath(ctx); ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  }
  if ((O.dusterCoat || O.longCoat) && !back) {
    // Open flowing trench coat / billionaire long coat tails framing the legs from behind
    const coatCol = dk(O.dusterCoat || O.longCoat, 0.22);
    const coatBot = groundY - (O.dusterCoat ? 16 : 24);
    const flare = O.dusterCoat ? 11 : 7;
    const coatPath = (c) => {
      c.moveTo(CX - L.hp - 1, hipY - 4);
      c.quadraticCurveTo(CX - L.hp - flare + sway * 0.7, (hipY + coatBot) * 0.55, CX - L.hp - flare - 2 + sway, coatBot);
      c.lineTo(CX + L.hp + flare + 2 + sway, coatBot);
      c.quadraticCurveTo(CX + L.hp + flare + sway * 0.7, (hipY + coatBot) * 0.55, CX + L.hp + 1, hipY - 4);
    };
    outlined(ctx, coatPath, coatCol, 2.4);
  }

  // ---------- long hair behind
  const longBack = style === 2 || style === 9 || style === 14;
  const hairSway = P.stride * 1.2;
  if (!O.hood && style !== 7) {
    if (longBack || back) {
      const ext = style === 9 ? 11 : style === 14 ? 10 : longBack ? 8 : 2;
      const bottom = longBack ? chin + (style === 14 ? 38 : style === 9 ? 32 : 25) : style === 3 ? chin + 7 : chin + 1;
      outlined(ctx, (c) => {
        c.moveTo(CX - hw - ext, headTop + 8);
        c.quadraticCurveTo(CX - hw - ext - 3 + hairSway, (headTop + bottom) / 2, CX - hw - ext + 2 + hairSway, bottom);
        c.quadraticCurveTo(CX, bottom + 5, CX + hw + ext - 2 + hairSway, bottom);
        c.quadraticCurveTo(CX + hw + ext + 3 + hairSway, (headTop + bottom) / 2, CX + hw + ext, headTop + 8);
        c.quadraticCurveTo(CX + hw, headTop - 6, CX - hw - ext, headTop + 8);
      }, dk(hair, 0.08));
      celShadow(ctx, (c) => {
        c.moveTo(CX - hw - ext, headTop + 8);
        c.quadraticCurveTo(CX - hw - ext - 3 + hairSway, (headTop + bottom) / 2, CX - hw - ext + 2 + hairSway, bottom);
        c.quadraticCurveTo(CX, bottom + 5, CX + hw + ext - 2 + hairSway, bottom);
        c.quadraticCurveTo(CX + hw + ext + 3 + hairSway, (headTop + bottom) / 2, CX + hw + ext, headTop + 8);
        c.quadraticCurveTo(CX + hw, headTop - 6, CX - hw - ext, headTop + 8);
      }, hair, CX + hw * 0.35);
    }
  }

  // ---------- legs
  const strideAmt = P.stride * (L.dwarf ? 5 : 8);
  const legs = [];
  for (const side of [-1, 1]) {
    const s = side < 0 ? P.stride : -P.stride;
    const hipX = CX + side * (L.hp * 0.50);
    let footX = CX + side * (L.hp * 0.64 + (heavy ? 3 : 2.5));
    let footY = groundY - 3;
    let kneeBend = 0;
    if (P.air) {
      footY -= 12;
      footX += side * 2;
      kneeBend = 6;
    }
    if (P.crouch) {
      footX += side * 3;
    }
    let kneelShin = false;
    let kneeX0, kneeY0;
    if (P.kneel) {
      // One knee on the ground. Screen-left leg: knee down on the ground, shin lying back.
      // Screen-right leg: foot planted forward, knee raised in front.
      if (side < 0) {
        kneeX0 = CX - L.hp * 0.7;
        kneeY0 = groundY - 5;
        footX = CX - L.hp * 0.7 - (back ? -12 : 12);
        footY = groundY - 2;
        kneelShin = true;
      } else {
        footX = CX + L.hp * 0.55 + (back ? -9 : 9);
        footY = groundY - 3;
      }
    }
    // stride: one leg forward (shorter on screen, lifted), other planted back
    const lift = s > 0 ? s * 4 : 0;
    footY -= lift;
    footX += side * Math.abs(s) * 1.5;
    let kneeX = (hipX + footX) / 2 + side * (P.crouch * 4 + kneeBend * 0.4) + (s > 0 ? -side * 0 : 0);
    let kneeY = (hipY + footY) / 2 + (P.crouch ? 2 : 0);
    if (P.kneel && kneeX0 !== undefined) { kneeX = kneeX0; kneeY = kneeY0; }
    if (P.kneel && side > 0) { kneeX = CX + L.hp * 0.55 + (back ? -13 : 13); kneeY = Math.min(groundY - 20, hipY + 12); }
    legs.push({ side, hipX, footX, footY, kneeX, kneeY, s, kneelShin });
  }
  // draw back leg first (the one lifted / behind)
  legs.sort((a, b) => a.s - b.s);
  for (const lg of legs) {
    const bootTop = lg.footY - (L.dwarf ? 9 : O.kneeBoots ? 24 : 13);
    // muscular athletic thigh + sculpted calf taper
    capsule(ctx, lg.hipX, hipY - 2, lg.kneeX, lg.kneeY, legR * 1.18, legR * 0.86, O.pants);
    if (lg.kneelShin) {
      // Shin lies flat on the ground behind the knee.
      capsule(ctx, lg.kneeX, lg.kneeY, lg.footX, lg.footY - 2, legR * 0.88, legR * 0.7, O.pants);
    } else {
      capsule(ctx, lg.kneeX, lg.kneeY, lg.footX, bootTop + 3, legR * 0.92, legR * 0.72, O.kneeBoots ? O.boots : O.pants);
    }
    // inner shade
    ctx.save();
    ctx.strokeStyle = dk(O.pants, 0.28); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(lg.hipX + lg.side * legR * 0.45, hipY + 2); ctx.lineTo(lg.kneeX + lg.side * legR * 0.4, lg.kneeY); ctx.stroke();
    ctx.restore();
    // boot
    capsule(ctx, lg.footX, bootTop, lg.footX, lg.footY - 3, legR * 0.95, legR * 0.9, O.boots);
    outlined(ctx, (c) => {
      c.moveTo(lg.footX - legR, lg.footY - 5);
      c.lineTo(lg.footX + legR, lg.footY - 5);
      c.quadraticCurveTo(lg.footX + legR + (lg.side > 0 ? 4 : 1), lg.footY, lg.footX + legR + (lg.side > 0 ? 3 : 0), lg.footY + 2);
      c.lineTo(lg.footX - legR - (lg.side < 0 ? 3 : 0), lg.footY + 2);
      c.quadraticCurveTo(lg.footX - legR - (lg.side < 0 ? 4 : 1), lg.footY, lg.footX - legR, lg.footY - 5);
    }, O.boots, 2);
    ctx.fillStyle = lt(O.boots, 0.18);
    ctx.fillRect(lg.footX - legR + 1, bootTop + 1, legR * 0.6, 2);
    if (O.kneeBoots) { ctx.fillStyle = O.trim; ctx.fillRect(lg.footX - legR, bootTop, legR * 2, 2.2); }
    void strideAmt;
  }

  // ---------- pelvis
  outlined(ctx, (c) => {
    c.moveTo(CX - L.hp, hipY - 8);
    c.lineTo(CX + L.hp, hipY - 8);
    c.quadraticCurveTo(CX + L.hp, hipY + 5, CX + 2, hipY + 6);
    c.lineTo(CX - 2, hipY + 6);
    c.quadraticCurveTo(CX - L.hp, hipY + 5, CX - L.hp, hipY - 8);
  }, O.pants, 2);

  // ---------- arms
  const armLen = (L.crotch - L.shoulderY) * 0.92;
  const hands = {};
  const G_arms = [];
  for (const side of [-1, 1]) {
    const sw = (side < 0 ? P.arm : -P.arm);
    const sx = CX + side * (L.sh - 3.5);
    const sy = shoulderY + 6;
    let ex = sx + side * (armR * 0.85 + (heavy ? 3.5 : 2.6));
    let ey = sy + armLen * 0.50 + sw * 2.2;
    let hx = sx + side * (armR * 0.52 + (heavy ? 2.5 : 1.6));
    let hy = sy + armLen * 0.98 - sw * 3.2;
    if (P.crouch) { hx -= side * 1; hy -= 4; ex += side * 2; }
    if (P.air) { ey -= 6; hy -= 14; ex += side * 4; hx += side * 6; }
    if (P.action === "melee") {
      if (side > 0) {
        if (dir === "stab") {
          if (P.phase === 0) { ex = sx + 10; ey = sy + 12; hx = sx + 4; hy = sy + 16; }
          if (P.phase === 1) { ex = sx + 14; ey = sy + 2; hx = sx + 28; hy = sy - 4; }
          if (P.phase === 2) { ex = sx + 8; ey = sy + 8; hx = sx + 16; hy = sy + 10; }
        } else if (dir === "horizontal") {
          if (P.phase === 0) { ex = sx + 16; ey = sy + 4; hx = sx + 26; hy = sy + 2; }
          if (P.phase === 1) { ex = CX + 4; ey = sy + 8; hx = CX - 18; hy = sy + 8; }
          if (P.phase === 2) { ex = CX - 6; ey = sy + 12; hx = CX - 24; hy = sy + 14; }
        } else if (dir === "diagonal") {
          if (P.phase === 0) { ex = sx + 14; ey = sy - 10; hx = sx + 20; hy = sy - 20; }
          if (P.phase === 1) { ex = CX + 8; ey = sy + 8; hx = CX - 12; hy = sy + 18; }
          if (P.phase === 2) { ex = CX - 4; ey = sy + 16; hx = CX - 20; hy = sy + 26; }
        } else {
          // overhead chop
          if (P.phase === 0) { ex = sx + 6; ey = sy - 10; hx = sx + 2; hy = sy - 24; }
          if (P.phase === 1) { ex = sx + 8; ey = sy + 8; hx = sx + 12; hy = sy + 18; }
          if (P.phase === 2) { ex = CX + 10; ey = sy + 16; hx = CX + 6; hy = sy + 26; }
        }
      } else { hx -= 2; }
    } else if (P.action === "bow") {
      if (side < 0) { ex = CX - 16; ey = sy + 4; hx = CX - 30; hy = sy + 8; }
      else if (P.phase === 0) { ex = CX - 4; ey = sy + 10; hx = CX - 16; hy = sy + 8; }
      else { ex = sx + 4; ey = sy + 2; hx = sx - 2; hy = sy + 6; }
    } else if (P.action === "xbow") {
      // After firing, lower the crossbow to reload.
      const lower = P.phase === 1 ? 10 : 0;
      ex = CX + side * 12; ey = sy + 12 + lower * 0.6; hx = CX + side * 4; hy = sy + 16 + lower;
    } else if (P.action === "throw") {
      if (side > 0) {
        if (P.phase === 0) { ex = sx + 8; ey = sy - 2; hx = sx + 2; hy = sy - 14; }
        else { ex = sx + 6; ey = sy + 2; hx = CX + 4; hy = sy - 8; }
      }
    } else if (P.action === "cast") {
      if (P.phase === 0) {
        ex = sx + side * 3; ey = sy + 8;
        hx = CX + side * 7; hy = sy + 2;
      } else if (P.phase === 1) {
        ex = sx + side * 2; ey = sy + 2;
        hx = CX + side * 6; hy = sy - 12;
      } else {
        ex = sx + side * 4; ey = sy - 2;
        hx = CX + side * 10; hy = sy - 18;
      }
    }
    hands[side] = { x: hx, y: hy };
    G_arms.push({ sx, sy, ex, ey, hx, hy });
    const fullSleeve = O.armor === "duster" || O.armor === "visor" || O.armor === "reporter" || O.armor === "billionaire" || O.armor === "paladin" || O.armor === "denim";
    const rolled = O.armor === "scholar";
    const sleeveCol = rolled ? O.shirt : O.jacket;
    const forearmCol = fullSleeve ? O.jacket : skin;
    // muscular upper arm (deltoid -> bicep)
    capsule(ctx, sx, sy, ex, ey, armR * 1.22, armR * 0.96, sleeveCol);
    // sculpted forearm
    capsule(ctx, ex, ey, hx, hy - 2, armR * 0.88, armR * 0.72, forearmCol);
    if (!fullSleeve && !rolled) {
      // fantasy bracer
      ctx.save();
      ctx.strokeStyle = "#7a5230"; ctx.lineWidth = armR * 1.18;
      ctx.beginPath(); ctx.moveTo(ex + (hx - ex) * 0.15, ey + (hy - ey) * 0.15); ctx.lineTo(ex + (hx - ex) * 0.38, ey + (hy - ey) * 0.38); ctx.stroke();
      ctx.restore();
    }
    // confident clenched fist / gloved hand
    const gloveCol = O.armor === "visor" ? "#c99a2e" : O.armor === "billionaire" ? "#1a1a22" : O.armor === "paladin" ? "#9f2828" : O.armor === "duster" ? "#262328" : skin;
    ctx.beginPath(); ctx.ellipse(hx, hy, armR * 0.92, armR * 1.05, 0, 0, Math.PI * 2);
    ctx.fillStyle = gloveCol; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.9; ctx.stroke();
    if (O.armor === "duster") {
      // fingerless glove tip showing skin knuckles
      ctx.beginPath(); ctx.arc(hx, hy + armR * 0.42, armR * 0.48, 0, Math.PI * 2);
      ctx.fillStyle = skin; ctx.fill();
    }
    // muscle hint
    if (L.b.arm > 1.3) {
      ctx.beginPath(); ctx.ellipse(sx + side * 1, sy + 7, armR * 0.9, 5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = dk(O.jacket, 0.35); ctx.lineWidth = 1.2; ctx.stroke();
    }
  }

  // ---------- torso
  const torsoBot = hipY - 2;
  const waistY = shoulderY + (torsoBot - shoulderY) * 0.6;
  const belly = heavy ? 7 : 0;
  const torsoPath = (c) => {
    c.moveTo(CX - L.sh + 3, shoulderY);
    c.quadraticCurveTo(CX, shoulderY - 3, CX + L.sh - 3, shoulderY);
    c.quadraticCurveTo(CX + L.sh + 1 + belly * 0.4, shoulderY + 8, CX + L.ch + belly * 0.5, shoulderY + 12);
    c.quadraticCurveTo(CX + L.wa + belly, waistY, CX + L.wa + belly * 0.8, waistY + 2);
    c.quadraticCurveTo(CX + L.hp + 1, torsoBot - 6, CX + L.hp, torsoBot);
    c.quadraticCurveTo(CX, torsoBot + 3, CX - L.hp, torsoBot);
    c.quadraticCurveTo(CX - L.hp - 1, torsoBot - 6, CX - L.wa - belly * 0.8, waistY + 2);
    c.quadraticCurveTo(CX - L.wa - belly, waistY, CX - L.ch - belly * 0.5, shoulderY + 12);
    c.quadraticCurveTo(CX - L.sh - 1 - belly * 0.4, shoulderY + 8, CX - L.sh + 3, shoulderY);
  };
  outlined(ctx, torsoPath, O.jacket, 2.6);
  celShadow(ctx, torsoPath, O.jacket, CX + L.ch * 0.32);
  // re-stroke bold silhouette outline after shadow
  ctx.beginPath(); torsoPath(ctx); ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
  // shoulder highlight
  ctx.strokeStyle = lt(O.jacket, 0.22); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(CX - L.sh + 4, shoulderY + 2); ctx.quadraticCurveTo(CX - L.sh * 0.4, shoulderY - 1, CX - 2, shoulderY - 1); ctx.stroke();
  if (L.b.sh >= 1.25) {
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(CX + side * (L.sh - 1), shoulderY + 4, 5, 4, 0, 0, Math.PI * 2);
      ctx.fillStyle = O.jacketL; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
    }
  }

  // neck
  const neckW = heavy ? 12 : fem ? 7 : 9;
  ctx.fillStyle = dk(skin, 0.12);
  ctx.fillRect(CX - neckW / 2, chin - 3, neckW, shoulderY - chin + 5);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(CX - neckW / 2, chin - 1); ctx.lineTo(CX - neckW / 2, shoulderY + 1); ctx.moveTo(CX + neckW / 2, chin - 1); ctx.lineTo(CX + neckW / 2, shoulderY + 1); ctx.stroke();

  if (!back) {
    // collar / shirt opening
    outlined(ctx, (c) => {
      c.moveTo(CX - 6, shoulderY);
      c.lineTo(CX, shoulderY + (fem ? 14 : 10));
      c.lineTo(CX + 6, shoulderY);
    }, O.shirt, 1.6);
    const guard = O.helmet === "steel";
    if (guard) {
      // tabard stripe
      ctx.fillStyle = O.trim;
      ctx.fillRect(CX - 2, shoulderY + 6, 4, torsoBot - shoulderY - 10);
      ctx.fillRect(CX - L.ch + 4, shoulderY + 12, (L.ch - 4) * 2, 3);
      ctx.strokeStyle = INK; ctx.lineWidth = 1;
      ctx.strokeRect(CX - 2, shoulderY + 6, 4, torsoBot - shoulderY - 10);
    } else if (fem) {
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(CX, shoulderY + 18 + i * 5, 1.4, 0, Math.PI * 2); ctx.fillStyle = O.trim; ctx.fill(); }
    } else {
      ctx.strokeStyle = O.jacketD; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(CX, shoulderY + 11); ctx.lineTo(CX, waistY); ctx.stroke();
    }
    if (cfg.outfit === "sailor") {
      outlined(ctx, (c) => { c.moveTo(CX - 8, shoulderY); c.lineTo(CX, shoulderY + 10); c.lineTo(CX + 8, shoulderY); }, "#f2f2f2", 1.4);
    }
    // cloth folds
    ctx.strokeStyle = dk(O.jacket, 0.3); ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(CX - L.wa + 2, waistY + 6); ctx.quadraticCurveTo(CX - L.wa + 4, waistY + 10, CX - L.wa + 3, torsoBot - 3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(CX + L.wa - 3, waistY + 7); ctx.quadraticCurveTo(CX + L.wa - 4, waistY + 11, CX + L.wa - 2, torsoBot - 4); ctx.stroke();
  } else {
    ctx.strokeStyle = O.jacketD; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(CX, shoulderY + 4); ctx.lineTo(CX, torsoBot - 4); ctx.stroke();
  }
  // belt
  const beltY = waistY + (torsoBot - waistY) * 0.45;
  const beltHalf = L.wa + belly * 0.8 + 1;
  ctx.fillStyle = O.belt;
  ctx.fillRect(CX - beltHalf, beltY, beltHalf * 2, 4.5);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(CX - beltHalf, beltY); ctx.lineTo(CX + beltHalf, beltY); ctx.moveTo(CX - beltHalf, beltY + 4.5); ctx.lineTo(CX + beltHalf, beltY + 4.5); ctx.stroke();
  if (!back) {
    ctx.fillStyle = O.trim; ctx.fillRect(CX - 3, beltY - 1, 6, 6.5);
    ctx.strokeRect(CX - 3, beltY - 1, 6, 6.5);
  }
  // hem shadow
  ctx.fillStyle = dk(O.jacket, 0.3);
  ctx.fillRect(CX - L.hp + 1, torsoBot - 2.5, L.hp * 2 - 2, 2);

  if (back && !O.helmet && cfg.outfit !== "shadow" && !O.armor) {
    // satchel
    ctx.strokeStyle = "#8a5c32"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(CX - L.sh + 4, shoulderY + 2); ctx.lineTo(CX + L.sh - 6, beltY); ctx.stroke();
    const sw = Math.min(22, L.ch * 2 - 4);
    outlined(ctx, (c) => { c.rect(CX - sw / 2, shoulderY + 12, sw, 18); }, "#8a5a34", 2);
    ctx.fillStyle = "#a8743e"; ctx.fillRect(CX - sw / 2 + 1, shoulderY + 13, sw - 2, 7);
    ctx.fillStyle = O.trim; ctx.fillRect(CX - 1.5, shoulderY + 18, 3, 4);
  }

  paintArmorBody(ctx, cfg, L, O, { CX, back, shoulderY, torsoBot, waistY, beltY, hipY, belly, torsoPath, groundY, sway });
  paintArmorArms(ctx, O, G_arms, armR);

  // ---------- head
  // ears
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(CX + side * (hw + 0.5), headTop + L.headH * 0.55, 2.4, 4, 0, 0, Math.PI * 2);
    ctx.fillStyle = skin; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
    if (cfg.race === "orc") {
      outlined(ctx, (c) => { c.moveTo(CX + side * hw, headTop + L.headH * 0.5); c.lineTo(CX + side * (hw + 7), headTop + L.headH * 0.36); c.lineTo(CX + side * (hw + 1), headTop + L.headH * 0.62); }, skin, 1.6);
    }
  }
  const headPath = (c) => {
    const top = headTop, bot = chin + 1;
    c.moveTo(CX, top);
    c.bezierCurveTo(CX + hw + 0.8, top, CX + hw + 0.8, top + L.headH * 0.50, CX + hw - 0.5, top + L.headH * 0.68);
    if (fem) {
      c.quadraticCurveTo(CX + hw - 2.2, bot - 1.2, CX + 2.4, bot);
      c.lineTo(CX - 2.4, bot);
      c.quadraticCurveTo(CX - hw + 2.2, bot - 1.2, CX - hw + 0.5, top + L.headH * 0.68);
    } else {
      // Iconic 90s animated-series chiseled square jaw
      c.lineTo(CX + hw - 1.2, bot - L.headH * 0.25);
      c.lineTo(CX + hw * 0.52, bot);
      c.lineTo(CX - hw * 0.52, bot);
      c.lineTo(CX - hw + 1.2, bot - L.headH * 0.25);
      c.lineTo(CX - hw + 0.5, top + L.headH * 0.68);
    }
    c.bezierCurveTo(CX - hw - 0.8, top + L.headH * 0.50, CX - hw - 0.8, top, CX, top);
  };
  outlined(ctx, headPath, skin, 2.2);
  celShadow(ctx, headPath, skin, CX + hw * 0.45);
  ctx.beginPath(); headPath(ctx); ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();

  // ---------- back of the head: hair covers the skull, ears stay at the sides, nape meets the neck
  if (back && !O.hood) {
    const hh = L.headH;
    if (style === 7) {
      // Bald: bare scalp from behind, with a soft occipital shade and the nape line. No face features.
      ctx.save();
      ctx.beginPath(); headPath(ctx); ctx.closePath(); ctx.clip();
      ctx.fillStyle = dk(skin, 0.10);
      ctx.beginPath(); ctx.ellipse(CX + hw * 0.42, headTop + hh * 0.55, hw * 0.42, hh * 0.42, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = dk(skin, 0.32); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(CX - hw * 0.45, chin - hh * 0.16); ctx.quadraticCurveTo(CX, chin - hh * 0.05, CX + hw * 0.45, chin - hh * 0.16); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(CX, chin - hh * 0.12); ctx.lineTo(CX, chin + 1); ctx.stroke();
    } else {
      const longBack2 = style === 2 || style === 9 || style === 14;
      const napeY = style === 3 ? chin + hh * 0.22 : style === 12 ? chin + hh * 0.16 : longBack2 ? chin + (style === 14 ? hh * 1.75 : style === 9 ? hh * 1.45 : hh * 1.15) : chin - hh * 0.02;
      const ext = style === 9 ? 5.2 : style === 14 ? 4.8 : style === 12 ? 3.2 : longBack2 ? 3.8 : style === 4 ? 4 : 1.8;
      const topLift = style === 13 ? 7 : style === 1 ? 5 : style === 4 || style === 12 ? 4.2 : style === 15 ? 4.4 : 2.8;
      const cap = (c) => {
        c.moveTo(CX - hw - ext, headTop + hh * 0.62);
        c.bezierCurveTo(CX - hw - ext - 1, headTop - topLift, CX + hw + ext + 1, headTop - topLift, CX + hw + ext, headTop + hh * 0.62);
        if (longBack2 || style === 3) {
          c.quadraticCurveTo(CX + hw + ext + 1 + hairSway, (headTop + napeY) / 2 + 4, CX + hw * 0.75 + ext + hairSway, napeY);
          c.quadraticCurveTo(CX + hairSway, napeY + 5, CX - hw * 0.75 - ext + hairSway, napeY);
          c.quadraticCurveTo(CX - hw - ext - 1 + hairSway, (headTop + napeY) / 2 + 4, CX - hw - ext, headTop + hh * 0.62);
        } else if (style === 5) {
          // Ponytail: hair gathered at the nape, tail hangs down the back.
          c.quadraticCurveTo(CX + hw * 0.7, chin + 2, CX + 4, chin - 1);
          c.quadraticCurveTo(CX - hw * 0.7, chin + 2, CX - hw - ext, headTop + hh * 0.62);
        } else {
          // Short, spiky, curly, bun: hair ends at the nape, leaving the neck visible.
          c.quadraticCurveTo(CX + hw * 0.9, napeY + 2, CX + hw * 0.42, napeY - hh * 0.04);
          c.quadraticCurveTo(CX, napeY + hh * 0.06, CX - hw * 0.42, napeY - hh * 0.04);
          c.quadraticCurveTo(CX - hw * 0.9, napeY + 2, CX - hw - ext, headTop + hh * 0.62);
        }
      };
      outlined(ctx, cap, hair, 2.2);
      celShadow(ctx, cap, hair, CX + hw * 0.3);
      ctx.beginPath(); cap(ctx); ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
      // Matte strand lines running down the back of the head toward the crown.
      ctx.save();
      ctx.beginPath(); cap(ctx); ctx.closePath(); ctx.clip();
      ctx.strokeStyle = dk(hair, 0.32); ctx.lineWidth = 1.3;
      for (const dx of [-0.55, -0.2, 0.18, 0.52]) {
        ctx.beginPath();
        ctx.moveTo(CX + dx * hw * 0.5, headTop + hh * 0.12);
        ctx.quadraticCurveTo(CX + dx * hw * 1.25, headTop + hh * 0.55, CX + dx * hw * 1.35 + hairSway * 0.5, Math.min(napeY, chin + hh * 0.6));
        ctx.stroke();
      }
      ctx.strokeStyle = lt(hair, 0.26); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(CX - hw * 0.62, headTop + hh * 0.2); ctx.quadraticCurveTo(CX - hw * 0.35, headTop + hh * 0.02, CX - hw * 0.05, headTop + hh * 0.0 + 1); ctx.stroke();
      if (style === 10) {
        // Slick Back (Bruce Wayne): crisp swept-back comb sheen lines at crown
        ctx.strokeStyle = lt(hair, 0.32); ctx.lineWidth = 1.25;
        ctx.beginPath(); ctx.moveTo(CX - hw * 0.45, headTop + hh * 0.08); ctx.lineTo(CX - hw * 0.12, headTop + hh * 0.55); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(CX + hw * 0.25, headTop + hh * 0.08); ctx.lineTo(CX + hw * 0.12, headTop + hh * 0.55); ctx.stroke();
      } else if (style === 11) {
        // Side Part (Clark Kent): crisp parted crown line on left
        ctx.strokeStyle = dk(hair, 0.52); ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(CX - hw * 0.35, headTop + hh * 0.04); ctx.quadraticCurveTo(CX - hw * 0.15, headTop + hh * 0.22, CX - hw * 0.05, headTop + hh * 0.38); ctx.stroke();
      }
      if (style === 9) {
        ctx.fillStyle = "#f1eee6";
        ctx.beginPath();
        ctx.moveTo(CX - hw * 0.62, headTop + 1);
        ctx.quadraticCurveTo(CX - hw * 0.95, headTop + hh * 0.6, CX - hw * 0.78 + hairSway, napeY - 2);
        ctx.lineTo(CX - hw * 0.58 + hairSway, napeY - 1);
        ctx.quadraticCurveTo(CX - hw * 0.72, headTop + hh * 0.6, CX - hw * 0.40, headTop + 1);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      if (style === 1 || style === 13) {
        const sp = style === 13
          ? [[-9, -6], [-5, -10], [0, -11], [5, -10], [9, -6]]
          : [[-7, -5], [-2, -7], [3, -7], [7, -4]];
        for (const [dx, dy] of sp) {
          ctx.beginPath(); ctx.moveTo(CX + dx - 3, headTop + 1); ctx.lineTo(CX + dx, headTop + dy); ctx.lineTo(CX + dx + 3, headTop + 1);
          ctx.fillStyle = hair; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
        }
      }
      if (style === 4) {
        for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
          ctx.beginPath(); ctx.arc(CX + side * (hw + 3), headTop + 6 + i * 6, 4, 0, Math.PI * 2);
          ctx.fillStyle = hair; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
        }
        for (const dx of [-6, 0, 6]) {
          ctx.beginPath(); ctx.arc(CX + dx, headTop - 2, 4.2, 0, Math.PI * 2);
          ctx.fillStyle = hair; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
        }
      }
      if (style === 15) {
        // Short Crop from behind: tousled crown tufts
        for (const [dx, dy] of [[-6, -5.5], [-2, -7.5], [2.5, -6.8], [6, -4.8]]) {
          ctx.beginPath(); ctx.moveTo(CX + dx - 2.6, headTop + 0.5); ctx.lineTo(CX + dx, headTop + dy); ctx.lineTo(CX + dx + 2.6, headTop + 0.5);
          ctx.fillStyle = hair; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
        }
      }
      if (style === 5) {
        // Tie and ponytail seen from behind.
        capsule(ctx, CX, chin - 2, CX + hairSway, chin + hh * 0.75, 4.2, 2.8, hair);
        ctx.beginPath(); ctx.ellipse(CX, chin - 2, 4.5, 3, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#8e1b2c"; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
      }
      if (style === 6) {
        ctx.beginPath(); ctx.ellipse(CX, headTop - 4, 6.5, 5.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = hair; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.strokeStyle = dk(hair, 0.3); ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(CX, headTop - 4, 3.2, 0.4, 2.6); ctx.stroke();
      }
    }
    // Ears sit at the sides of the back of the head, partly tucked behind the hair.
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(CX + side * (hw + 1.2), headTop + hh * 0.58, 2.6, 4.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = dk(skin, 0.06); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.strokeStyle = dk(skin, 0.3); ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.ellipse(CX + side * (hw + 1.2), headTop + hh * 0.58, 1.1, 2.2, 0, 0, Math.PI * 2); ctx.stroke();
      if (cfg.race === "orc") {
        outlined(ctx, (c) => { c.moveTo(CX + side * hw, headTop + hh * 0.5); c.lineTo(CX + side * (hw + 7.5), headTop + hh * 0.34); c.lineTo(CX + side * (hw + 1), headTop + hh * 0.64); }, skin, 1.6);
      }
    }
  }

  // ---------- hair front / top
  if (O.hood) {
    outlined(ctx, (c) => {
      c.moveTo(CX - hw - 5, chin + 4);
      c.quadraticCurveTo(CX - hw - 7, headTop - 8, CX, headTop - 8);
      c.quadraticCurveTo(CX + hw + 7, headTop - 8, CX + hw + 5, chin + 4);
      c.lineTo(CX + hw + 1, chin + 6);
      if (!back) {
        c.lineTo(CX + hw - 1, headTop + 6);
        c.quadraticCurveTo(CX, headTop + 2, CX - hw + 1, headTop + 6);
      }
      c.lineTo(CX - hw - 1, chin + 6);
    }, O.hood, 2.2);
  } else if (style !== 7) {
    if (!back) {
      const hairPath = (c) => {
        if (style === 10) {
          // Slick Back (Bruce Wayne TAS): high clean forehead, sharp swept-back crown & temple sideburns
          c.moveTo(CX - hw - 1.2, headTop + 7.5);
          c.quadraticCurveTo(CX - hw - 2.6, headTop - 5.5, CX, headTop - 5.2);
          c.quadraticCurveTo(CX + hw + 2.6, headTop - 5.5, CX + hw + 1.2, headTop + 7.5);
          c.lineTo(CX + hw - 0.6, headTop + 4.2);
          c.quadraticCurveTo(CX + hw * 0.45, headTop + 1.4, CX, headTop + 2.4);
          c.quadraticCurveTo(CX - hw * 0.45, headTop + 1.4, CX - hw + 0.6, headTop + 4.2);
        } else if (style === 11) {
          // Side Part (Clark Kent TAS): clean gentleman side-part, open forehead, classic S-curl
          c.moveTo(CX - hw - 1.4, headTop + 7.5);
          c.quadraticCurveTo(CX - hw - 2.8, headTop - 5.5, CX - 0.5, headTop - 5.2);
          c.quadraticCurveTo(CX + hw + 3.2, headTop - 5.6, CX + hw + 1.6, headTop + 7.5);
          c.lineTo(CX + hw - 0.5, headTop + 4.2);
          c.quadraticCurveTo(CX + 2, headTop + 1.8, CX - 3.2, headTop + 1.2);
          c.quadraticCurveTo(CX - hw * 0.65, headTop + 3.8, CX - hw + 0.8, headTop + 4.8);
        } else if (style === 12) {
          // Swept Auburn (Gambit / Peter Parker TAS): stylish windswept layered bangs with open eyes
          c.moveTo(CX - hw - 3.2, headTop + 9.5);
          c.quadraticCurveTo(CX - hw - 5.0, headTop - 6.2, CX, headTop - 6.2);
          c.quadraticCurveTo(CX + hw + 5.0, headTop - 6.2, CX + hw + 3.2, headTop + 9.5);
          c.lineTo(CX + hw - 0.2, headTop + 6.0);
          c.lineTo(CX + 3.5, headTop + 3.0);
          c.lineTo(CX + 0.8, headTop + 6.4);
          c.lineTo(CX - 2.8, headTop + 3.2);
          c.lineTo(CX - hw + 0.8, headTop + 6.2);
        } else if (style === 15) {
          // Short Crop: clipped short at the sides, tousled textured top
          c.moveTo(CX - hw - 0.8, headTop + 6.6);
          c.quadraticCurveTo(CX - hw - 2.2, headTop - 3.2, CX - hw * 0.55, headTop - 4.6);
          c.lineTo(CX - hw * 0.42, headTop - 6.4);
          c.lineTo(CX - hw * 0.18, headTop - 4.8);
          c.lineTo(CX + hw * 0.02, headTop - 7.2);
          c.lineTo(CX + hw * 0.24, headTop - 5.0);
          c.lineTo(CX + hw * 0.46, headTop - 6.2);
          c.quadraticCurveTo(CX + hw + 2.2, headTop - 3.6, CX + hw + 0.8, headTop + 6.6);
          c.lineTo(CX + hw - 0.6, headTop + 5.4);
          c.quadraticCurveTo(CX + hw * 0.5, headTop + 3.2, CX + hw * 0.1, headTop + 3.8);
          c.quadraticCurveTo(CX - hw * 0.4, headTop + 2.6, CX - hw + 0.6, headTop + 5.0);
        } else if (style === 9) {
          // Refined 90s X-Men Rogue Waves: big sweeping asymmetric crown & glamorous volume
          c.moveTo(CX - hw - 4.5, headTop + 9.5);
          c.bezierCurveTo(CX - hw - 7, headTop - 7.5, CX - 1, headTop - 8, CX + 3, headTop - 6);
          c.bezierCurveTo(CX + hw + 7, headTop - 7, CX + hw + 5.5, headTop + 3, CX + hw + 4, headTop + 9.5);
          c.lineTo(CX + hw - 0.5, headTop + 5.5);
          c.quadraticCurveTo(CX + 2, headTop + 2.5, CX - 2, headTop + 1.5);
          c.quadraticCurveTo(CX - hw * 0.7, headTop + 4.2, CX - hw + 0.5, headTop + 6.2);
        } else {
          c.moveTo(CX - hw - 1.8, headTop + 8);
          c.quadraticCurveTo(CX - hw - 3.8, headTop - 5, CX, headTop - 4.8);
          c.quadraticCurveTo(CX + hw + 3.8, headTop - 5, CX + hw + 1.8, headTop + 8);
          c.lineTo(CX + hw - 0.8, headTop + 5.2);
          c.quadraticCurveTo(CX + 3.5, headTop + 4.2, CX + 1, headTop + 2.0);
          c.quadraticCurveTo(CX - 3.5, headTop + 5.6, CX - hw + 1.5, headTop + 4.8);
        }
      };
      outlined(ctx, hairPath, hair, 2.0);
      if (style === 11) {
        // Iconic Clark Kent S-curl lock on forehead
        ctx.strokeStyle = INK; ctx.lineWidth = 1.9;
        ctx.beginPath(); ctx.moveTo(CX - 2.4, headTop + 1.6); ctx.quadraticCurveTo(CX + 1.8, headTop + 4.4, CX - 0.8, headTop + 5.8); ctx.stroke();
        ctx.strokeStyle = hair; ctx.lineWidth = 1.05;
        ctx.beginPath(); ctx.moveTo(CX - 2.4, headTop + 1.6); ctx.quadraticCurveTo(CX + 1.8, headTop + 4.4, CX - 0.8, headTop + 5.8); ctx.stroke();
      }
      // Sculpted side waves / flowing locks framing the face
      if (style === 2 || style === 9 || style === 14 || style === 12 || style === 3 || (fem && style !== 6 && style !== 10 && style !== 11)) {
        const len = style === 14 ? 38 : style === 9 ? 34 : style === 2 ? 25 : style === 12 ? 14 : 12;
        const flare = style === 9 ? 10.5 : style === 14 ? 9 : style === 12 ? 5.2 : 4.5;
        for (const side of [-1, 1]) {
          outlined(ctx, (c) => {
            c.moveTo(CX + side * (hw - 0.5), headTop + 4);
            c.bezierCurveTo(
              CX + side * (hw + flare), headTop + len * 0.28,
              CX + side * (hw + flare * 0.55), headTop + len * 0.65,
              CX + side * (hw + flare * 0.85) + hairSway, headTop + len
            );
            c.quadraticCurveTo(CX + side * (hw + 1.2), headTop + len - 2, CX + side * (hw - 2.2), headTop + 11);
          }, hair, 1.8);
        }
      }
      if (style === 9) {
        // Glamorous sweeping white/silver front streak (90s X-Men Rogue style)
        outlined(ctx, (c) => {
          c.moveTo(CX - hw + 1.5, headTop - 3.5);
          c.bezierCurveTo(CX - hw - 6, headTop + 6, CX - hw - 8.5, headTop + 18, CX - hw - 6.5 + hairSway, headTop + 31);
          c.lineTo(CX - hw - 2.5 + hairSway, headTop + 30);
          c.bezierCurveTo(CX - hw - 3.8, headTop + 17, CX - hw - 2, headTop + 7, CX - hw + 4.8, headTop - 2.2);
        }, "#f2efe7", 1.25);
      }
      // sharp matte 90s hair highlight
      ctx.strokeStyle = lt(hair, 0.28); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(CX - hw + 3, headTop + 0.5); ctx.quadraticCurveTo(CX - 1, headTop - 2.5, CX + 3.5, headTop - 0.2); ctx.stroke();
    }
    if (style === 1 || style === 13) {
      const sp = style === 13
        ? [[-8, -6], [-4.5, -10], [0, -11], [4.5, -10], [8, -6]]
        : [[-7, -5], [-2, -7], [3, -7], [7, -4]];
      for (const [dx, dy] of sp) {
        ctx.beginPath(); ctx.moveTo(CX + dx - 3, headTop + 1); ctx.lineTo(CX + dx, headTop + dy); ctx.lineTo(CX + dx + 3, headTop + 1);
        ctx.fillStyle = hair; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
      }
    }
    if (style === 4) {
      for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.arc(CX + side * (hw + 3), headTop + 6 + i * 6, 4, 0, Math.PI * 2);
        ctx.fillStyle = hair; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
      }
    }
    if (style === 5) {
      ctx.beginPath(); ctx.ellipse(CX, headTop - 5, 6, 5, 0, 0, Math.PI * 2);
      ctx.fillStyle = hair; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
      if (back) { capsule(ctx, CX, headTop + 8, CX, chin + 14, 4, 3, hair); }
    }
    if (style === 6) {
      ctx.beginPath(); ctx.ellipse(CX, headTop - 4, 6, 5.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = hair; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
    }
  }
  if (style === 8 && !O.hood) {
    outlined(ctx, (c) => { c.moveTo(CX - hw - 1, headTop + 5); c.quadraticCurveTo(CX, headTop - 7, CX + hw + 1, headTop + 5); }, O.jacketD, 1.8);
  }
  if (O.helmet === "steel") {
    outlined(ctx, (c) => {
      c.moveTo(CX - hw - 2, headTop + 8);
      c.quadraticCurveTo(CX - hw - 2, headTop - 7, CX, headTop - 7);
      c.quadraticCurveTo(CX + hw + 2, headTop - 7, CX + hw + 2, headTop + 8);
    }, "#7b848e", 2.2);
    ctx.fillStyle = "#aab3bc"; ctx.fillRect(CX - hw + 2, headTop - 4, hw - 3, 2.5);
    ctx.fillStyle = "#59616b"; ctx.fillRect(CX - hw - 3, headTop + 6, L.headW + 6, 3);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.strokeRect(CX - hw - 3, headTop + 6, L.headW + 6, 3);
    if (!back) for (const side of [-1, 1]) { ctx.fillStyle = "#6d7680"; ctx.fillRect(CX + side * (hw + 0.5) - 1.5, headTop + 8, 3, 9); }
  } else if (O.helmet === "sailor") {
    outlined(ctx, (c) => { c.moveTo(CX - hw - 1, headTop + 4); c.quadraticCurveTo(CX, headTop - 8, CX + hw + 1, headTop + 4); }, "#1f3f7a", 2);
    ctx.fillStyle = "#f2f2f2"; ctx.fillRect(CX - hw - 2, headTop + 3, L.headW + 4, 2);
  }

  // ---------- face
  if (!back && drawFace) {
    drawFace(ctx, { headTop, chin, hw, L });
  if (!back) {
    if (O.visorBand) {
      // Sleek ruby-and-gold metallic visor band over the brow (pure band/visor, no eye imagery)
      const vy = headTop + L.headH * 0.37;
      const vh = L.headH * 0.23;
      outlined(ctx, (c) => {
        c.moveTo(CX - hw - 1.5, vy + 0.5);
        c.lineTo(CX + hw + 1.5, vy + 0.5);
        c.lineTo(CX + hw + 0.8, vy + vh + 1);
        c.lineTo(CX, vy + vh + 2);
        c.lineTo(CX - hw - 0.8, vy + vh + 1);
      }, "#c99a2e", 1.7);
      ctx.fillStyle = "#b5222a";
      ctx.fillRect(CX - hw + 0.5, vy + 1.4, (hw - 0.5) * 2, vh - 0.8);
      ctx.fillStyle = "#ea5b54";
      ctx.fillRect(CX - hw + 2, vy + 1.9, hw * 0.9, 1.3);
    } else if (O.headband) {
      // Sleek dark headband across the brow (Cajun-Rogue Duster)
      const hy = headTop + L.headH * 0.21;
      outlined(ctx, (c) => {
        c.moveTo(CX - hw - 1.2, hy);
        c.lineTo(CX + hw + 1.2, hy);
        c.lineTo(CX + hw + 0.8, hy + 3.2);
        c.lineTo(CX - hw - 0.8, hy + 3.2);
      }, "#25232b", 1.4);
      ctx.fillStyle = "#9c6d4a";
      ctx.fillRect(CX - 3, hy + 0.7, 6, 1.6);
    } else if (O.spectacles) {
      // Ultra-clean thin rectangular spectacles (Gentleman Reporter) — eyes stay bright & clear
      const sy2 = headTop + L.headH * 0.45;
      const sp = hw * 0.46;
      ctx.strokeStyle = "#2b2520"; ctx.lineWidth = 0.85;
      ctx.strokeRect(CX - sp - 2.9, sy2 - 1.9, 5.8, 3.7);
      ctx.strokeRect(CX + sp - 2.9, sy2 - 1.9, 5.8, 3.7);
      ctx.beginPath(); ctx.moveTo(CX - sp + 2.9, sy2 - 0.5); ctx.lineTo(CX + sp - 2.9, sy2 - 0.5); ctx.stroke();
    }
  }
    if (cfg.race === "dwarf" && !fem) {
      const mouthY = headTop + L.headH * 0.84;
      outlined(ctx, (c) => {
        c.moveTo(CX - hw + 3, mouthY + 1);
        c.quadraticCurveTo(CX - hw + 2, chin + 8, CX, chin + 11);
        c.quadraticCurveTo(CX + hw - 2, chin + 8, CX + hw - 3, mouthY + 1);
        c.quadraticCurveTo(CX, mouthY + 5, CX - hw + 3, mouthY + 1);
      }, hair, 1.8);
    }
    if (cfg.race === "orc") {
      const mouthY = headTop + L.headH * 0.84;
      for (const side of [-1, 1]) {
        outlined(ctx, (c) => { c.moveTo(CX + side * 6 - 1.2, mouthY + 1); c.lineTo(CX + side * 6, mouthY - 4); c.lineTo(CX + side * 6 + 1.2, mouthY + 1); }, "#f1ead2", 1);
      }
    }
  } else if (back && !O.hood && (O.visorBand || O.headband)) {
    const by = headTop + L.headH * (O.visorBand ? 0.42 : 0.26);
    const col = O.visorBand ? "#c99a2e" : "#25232b";
    outlined(ctx, (c) => {
      c.moveTo(CX - hw - 1.5, by);
      c.lineTo(CX + hw + 1.5, by);
      c.lineTo(CX + hw + 1.2, by + 3.2);
      c.lineTo(CX - hw - 1.2, by + 3.2);
    }, col, 1.4);
  } else if (back && cfg.race === "dwarf" && !fem && !O.hood) {
    // nothing
  }

  // ---------- facial hair and headwear (hero options; NPCs never set these)
  if (L.hero && !O.hood) {
    paintBeardAndHeadwear(ctx, cfg, { CX, back, headTop, chin, hw, headH: L.headH, hair, fem });
  }

  // ---------- weapons & effects in hands
  const rh = hands[1], lh = hands[-1];
  if (weapon && P.action === "melee") {
    let ang = P.phase === 0 ? 0.35 : P.phase === 1 ? 1.85 : 2.65;
    if (dir === "stab") ang = P.phase === 0 ? 1.25 : P.phase === 1 ? 1.57 : 1.42;
    else if (dir === "horizontal") ang = P.phase === 0 ? 1.2 : P.phase === 1 ? -1.45 : -1.85;
    else if (dir === "diagonal") ang = P.phase === 0 ? 0.65 : P.phase === 1 ? -1.05 : -1.45;
    drawWeapon(ctx, weapon, rh.x, rh.y, ang, 1.45);
    if (P.phase === 1) {
      ctx.lineCap = "round";
      if (dir === "stab") {
        // Horizontal forward comic thrust lines
        ctx.strokeStyle = INK; ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.moveTo(rh.x + 12, rh.y - 6); ctx.lineTo(rh.x + 42, rh.y - 6); ctx.moveTo(rh.x + 14, rh.y + 6); ctx.lineTo(rh.x + 40, rh.y + 6); ctx.stroke();
        ctx.strokeStyle = "#f4ecd8"; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(rh.x + 12, rh.y - 6); ctx.lineTo(rh.x + 42, rh.y - 6); ctx.moveTo(rh.x + 14, rh.y + 6); ctx.lineTo(rh.x + 40, rh.y + 6); ctx.stroke();
      } else if (dir === "horizontal") {
        // Wide side-to-side horizontal comic slash
        ctx.strokeStyle = INK; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(CX - 48, shoulderY + 10); ctx.quadraticCurveTo(CX, shoulderY + 2, CX + 48, shoulderY + 10); ctx.stroke();
        ctx.strokeStyle = "#f4ecd8"; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(CX - 48, shoulderY + 10); ctx.quadraticCurveTo(CX, shoulderY + 2, CX + 48, shoulderY + 10); ctx.stroke();
      } else if (dir === "diagonal") {
        // Diagonal 45-degree comic slash
        ctx.strokeStyle = INK; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(CX + 44 * dirSign, shoulderY - 26); ctx.quadraticCurveTo(CX, shoulderY + 4, CX - 42 * dirSign, shoulderY + 34); ctx.stroke();
        ctx.strokeStyle = "#f4ecd8"; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(CX + 44 * dirSign, shoulderY - 26); ctx.quadraticCurveTo(CX, shoulderY + 4, CX - 42 * dirSign, shoulderY + 34); ctx.stroke();
      } else {
        // Overhead chop arc
        ctx.strokeStyle = INK; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(CX, shoulderY + 4, 46, -1.5, 0.7); ctx.stroke();
        ctx.strokeStyle = "#f4ecd8"; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(CX, shoulderY + 4, 46, -1.5, 0.7); ctx.stroke();
      }
    }
  } else if (weapon && (P.action === "bow")) {
    drawWeapon.pull = P.phase === 0 ? 12 : 0;
    drawWeapon(ctx, "bow", lh.x + 4, lh.y, 0, 1);
    if (P.phase === 0) {
      ctx.strokeStyle = "#b08a50"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(lh.x - 8, lh.y); ctx.lineTo(lh.x + 22, lh.y); ctx.stroke();
    }
  } else if (weapon && P.action === "xbow") {
    drawWeapon(ctx, "crossbow", CX, (rh.y + lh.y) / 2 + 4, P.phase === 1 ? 0.45 : 0, 1);
  } else if (weapon && P.action === "throw") {
    if (P.phase === 0) drawWeapon(ctx, weapon === "throwaxe" ? "throwaxe" : "knives", rh.x, rh.y, 0.3, 0.9);
  } else if (weapon && !P.action && !back) {
    // sheathed / held at rest on the hip for melee weapons
  }
  if (P.action === "cast") {
    drawCastSigil(ctx, element || "fire", P.phase, rh, lh, time, CX);
  }
}

function inkStroke(ctx, pts, color, lw) {
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.strokeStyle = INK; ctx.lineWidth = lw + 1.8;
  ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = lw;
  ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
}

function sigilRing(ctx, x, y, r, color, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((t || 0) * 1.6);
  ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    const px = Math.cos(a) * r * 0.72, py = Math.sin(a) * r * 0.72;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath(); ctx.stroke();
  ctx.restore();
}

function inkFill(ctx, fill) {
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
}

// Multi-stage elemental / support casting effects, crisp cel ink.
function drawCastSigil(ctx, element, phase, rh, lh, time) {
  const mx = (rh.x + lh.x) / 2;
  const my = (rh.y + lh.y) / 2 - 4;
  const t = time || 0;

  if (element === "lightning") {
    const bolt = (x, y, dir, len, wob) => {
      const pts = [[x, y]];
      for (let i = 1; i <= 4; i++) pts.push([x + dir * len * i / 4 + (i % 2 ? wob : -wob), y - 3 * i + (i % 2 ? 3 : -2)]);
      inkStroke(ctx, pts, "#f2d23a", 2.2);
    };
    const wob = Math.sin(t * 28) * 2.2;
    for (const h of [rh, lh]) {
      bolt(h.x - 6, h.y - 2, 1, 12, wob);
      bolt(h.x + 2, h.y + 3, -1, 10, -wob);
    }
    if (phase === 0) sigilRing(ctx, mx, my, 8, "#f2d23a", t);
    if (phase >= 1) {
      inkStroke(ctx, [[mx, my], [mx + 6, my - 14], [mx - 2, my - 18], [mx + 8, my - 34]], "#f6dc55", 2.6);
      inkStroke(ctx, [[lh.x, lh.y], [lh.x - 8, lh.y - 12], [lh.x - 3, lh.y - 16], [lh.x - 12, lh.y - 30]], "#f6dc55", 2);
      inkStroke(ctx, [[rh.x, rh.y], [rh.x + 8, rh.y - 12], [rh.x + 3, rh.y - 17], [rh.x + 13, rh.y - 28]], "#f6dc55", 2);
    }
    return;
  }

  if (element === "fire") {
    const r = phase === 0 ? 6 : phase === 1 ? 11 : 7;
    const fy = phase === 2 ? my - 22 : my - 2;
    ctx.beginPath();
    ctx.moveTo(mx - r, fy + r * 0.4);
    ctx.quadraticCurveTo(mx - r * 1.1, fy - r * 0.6, mx - r * 0.3, fy - r * 0.8);
    ctx.quadraticCurveTo(mx - r * 0.2, fy - r * 1.8, mx + r * 0.15, fy - r * 2.1);
    ctx.quadraticCurveTo(mx + r * 0.5, fy - r * 1.1, mx + r * 0.9, fy - r * 0.7);
    ctx.quadraticCurveTo(mx + r * 1.2, fy + r * 0.3, mx + r * 0.4, fy + r);
    ctx.quadraticCurveTo(mx - r * 0.4, fy + r * 1.1, mx - r, fy + r * 0.4);
    inkFill(ctx, "#e0642a");
    ctx.beginPath();
    ctx.moveTo(mx - r * 0.4, fy + r * 0.3);
    ctx.quadraticCurveTo(mx, fy - r * 0.9, mx + r * 0.1, fy - r * 1.2);
    ctx.quadraticCurveTo(mx + r * 0.55, fy - r * 0.2, mx + r * 0.25, fy + r * 0.45);
    ctx.closePath();
    ctx.fillStyle = "#f0b43a"; ctx.fill();
    if (phase === 0) sigilRing(ctx, mx, my + 6, 9, "#e0642a", t);
    if (phase === 2) {
      inkStroke(ctx, [[mx - 4, fy + 12], [mx - 6, fy + 20]], "#e0642a", 2);
      inkStroke(ctx, [[mx + 4, fy + 12], [mx + 7, fy + 22]], "#f0b43a", 2);
    }
    return;
  }

  if (element === "ice") {
    if (phase === 0) sigilRing(ctx, mx, my, 9, "#8fd0ea", t);
    const shard = (x, y, h, w) => {
      ctx.beginPath();
      ctx.moveTo(x, y - h); ctx.lineTo(x + w, y); ctx.lineTo(x, y + h * 0.45); ctx.lineTo(x - w, y);
      ctx.closePath(); inkFill(ctx, "#bfe6f4");
    };
    const n = phase === 0 ? 3 : 6;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + t;
      const rad = phase === 2 ? 16 : 11;
      shard(mx + Math.cos(a) * rad, my - (phase === 2 ? 14 : 0) + Math.sin(a) * rad * 0.7, 5, 2.2);
    }
    ctx.strokeStyle = "#d7eef6"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(mx - 8, my + 4, 5, 0.2, 3.4); ctx.stroke();
    ctx.beginPath(); ctx.arc(mx + 9, my + 2, 4, 3.4, 6.2); ctx.stroke();
    return;
  }

  if (element === "poison") {
    if (phase === 0) sigilRing(ctx, mx, my, 9, "#6fae3c", t);
    const cy = phase === 2 ? my - 18 : my;
    const puff = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); inkFill(ctx, "#6fae3c"); };
    puff(mx - 5, cy, 5);
    puff(mx + 4, cy - 2, 6);
    puff(mx, cy - 6, 4.5);
    ctx.fillStyle = "#3e6e24";
    ctx.beginPath(); ctx.arc(mx + 5, cy - 1, 2.4, 0, Math.PI * 2); ctx.fill();
    for (const [dx, dy] of [[-10, 6], [11, 4], [-3, 10], [6, 9]]) {
      ctx.beginPath();
      ctx.moveTo(mx + dx, cy + dy - 3);
      ctx.quadraticCurveTo(mx + dx + 2.2, cy + dy + 1, mx + dx, cy + dy + 2.4);
      ctx.quadraticCurveTo(mx + dx - 2.2, cy + dy + 1, mx + dx, cy + dy - 3);
      inkFill(ctx, "#8ccf4a");
    }
    return;
  }

  // Bard songs: paired notes in each song's color, with a distinct shape.
  const bardCol = { hymn: "#e0b341", charm: "#d46a88", ward: "#5c8ed6", dirge: "#7d60a8" }[element];
  if (bardCol) {
    const x = rh.x + 30, y = my + 24 - (phase === 2 ? 6 : 0);
    const note = (nx, ny) => {
      inkStroke(ctx, [[nx + 3, ny], [nx + 3, ny - 13], [nx + 8, ny - 10]], bardCol, 2);
      ctx.beginPath(); ctx.ellipse(nx, ny, 4.2, 3.1, -0.35, 0, Math.PI * 2);
      inkFill(ctx, bardCol);
    };
    note(x - 6, y + 3);
    note(x + 6, y - 2);
    if (element === "hymn") {
      inkStroke(ctx, [[x, y - 23], [x, y - 17]], bardCol, 2);
      inkStroke(ctx, [[x - 7, y - 20], [x - 4, y - 16]], bardCol, 2);
      inkStroke(ctx, [[x + 7, y - 20], [x + 5, y - 16]], bardCol, 2);
    } else if (element === "charm") {
      ctx.beginPath();
      ctx.moveTo(x, y + 14);
      ctx.bezierCurveTo(x - 12, y + 7, x - 4, y + 2, x, y + 7);
      ctx.bezierCurveTo(x + 4, y + 2, x + 12, y + 7, x, y + 14);
      inkFill(ctx, bardCol);
    } else if (element === "ward") {
      sigilRing(ctx, lh.x - 27, y - 2, 9, bardCol, t);
    } else {
      inkStroke(ctx, [[x - 12, y + 11], [x - 4, y + 13], [x + 4, y + 11], [x + 12, y + 13]], bardCol, 2);
      inkStroke(ctx, [[x - 9, y + 17], [x, y + 19], [x + 9, y + 17]], bardCol, 2);
    }
    return;
  }

  // Other necromancer summons: rising spectral shards in the summon's color.
  const necCol = { bonearcher: "#c9a24a", wraith: "#82c8da", boneknight: "#b4bcc4" }[element];
  if (necCol) {
    const x = rh.x + 30, y = my + 24 - (phase === 2 ? 6 : 0);
    sigilRing(ctx, lh.x - 27, y, 9, necCol, t);
    for (const [dx, h] of [[-8, 9], [0, 17], [8, 9]]) {
      ctx.beginPath();
      ctx.moveTo(x + dx, y - h * 0.6);
      ctx.lineTo(x + dx + 3.5, y + h * 0.4);
      ctx.lineTo(x + dx - 3.5, y + h * 0.4);
      ctx.closePath();
      inkFill(ctx, necCol);
    }
    return;
  }

  const col = { heal: "#d8b04a", shield: "#4a78b8", summon: "#8a8a7a", tornado: "#9ab8b0" }[element] || "#d8b04a";
  sigilRing(ctx, mx, my - (phase === 2 ? 8 : 0), phase === 0 ? 7 : 11, col, t);
  if (element === "heal") {
    ctx.fillStyle = "#f3e2a0";
    ctx.fillRect(mx - 1.6, my - 7, 3.2, 12);
    ctx.fillRect(mx - 6, my - 2.6, 12, 3.2);
    ctx.strokeStyle = INK; ctx.lineWidth = 1;
    ctx.strokeRect(mx - 1.6, my - 7, 3.2, 12);
  } else if (element === "shield") {
    ctx.beginPath();
    ctx.moveTo(mx - 6, my - 6); ctx.lineTo(mx + 6, my - 6); ctx.lineTo(mx + 5, my + 2);
    ctx.quadraticCurveTo(mx, my + 9, mx - 5, my + 2); ctx.closePath();
    inkFill(ctx, "#6f98cc");
  } else if (element === "summon") {
    ctx.beginPath(); ctx.arc(mx, my - 2, 5, Math.PI, 0); inkFill(ctx, "#e6e0cc");
    ctx.fillStyle = INK; ctx.fillRect(mx - 3, my - 3, 2, 2); ctx.fillRect(mx + 1, my - 3, 2, 2);
    ctx.fillRect(mx - 3, my + 2, 6, 3);
  } else if (element === "tornado") {
    ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(mx, my - 6 + i * 5, 9 - i * 2.2, 2.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}
