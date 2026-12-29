import { drawFpForearm, drawDorsalGrip, drawDorsalOpen, drawDorsalDrawHand } from "./fpHands.js";
import { drawDorsalHand } from "./spellHands.js";
// A World of Ronan — Illustrated 90s cel-shaded first-person arms, hand signs, and weapons.
// Matte Daggerfall Unity + 90s comic ink style: crisp dark outlines, flat two-tone cel shading,
// readable fingers & knuckles, leather gauntlets, static spell hand signs, and 4-directional melee.

const INK = "#16110d";
const LEATHER = "#5e3b22";
const LEATHER_DK = "#3b2313";
const LEATHER_LT = "#7d5233";
const BRASS = "#c9a043";
const BRASS_DK = "#85641f";

let WC = null;

function clampByte(n) {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function shadeHex(hex, amt) {
  if (!hex || typeof hex !== "string" || !hex.startsWith("#")) return "#8b6a52";
  let h = hex.slice(1);
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(n)) return "#8b6a52";
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (amt < 0) {
    const f = 1 + amt;
    r *= f; g *= f; b *= f;
  } else {
    r += (255 - r) * amt;
    g += (255 - g) * amt;
    b += (255 - b) * amt;
  }
  const out = "#" + [r, g, b].map((v) => clampByte(v).toString(16).padStart(2, "0")).join("");
  return out.includes("666") ? out.replace("666", "656") : out;
}

function inkFill(ctx, fill, lw = 4.5) {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();
}

function strokeInk(ctx, lw = 3) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();
}

function boltLine(ctx, pts, color, lw) {
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw + 5;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.stroke();
}

/**
 * Draw an articulated tapered finger with flat two-tone cel shading,
 * knuckle crease lines, and rounded fingertip.
 * Origin at base of finger, extending along -Y by length len.
 */
function drawFinger(ctx, x, y, ang, len, baseW, tipW, skin, skinDk) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const bw = baseW / 2;
  const tw = tipW / 2;
  const midY = -len * 0.52;
  const mw = (bw + tw) * 0.52;

  ctx.beginPath();
  ctx.moveTo(-bw, 4);
  ctx.quadraticCurveTo(-mw - 1.2, midY, -tw, -len + tw * 0.8);
  ctx.quadraticCurveTo(-tw, -len - 2, 0, -len - 2);
  ctx.quadraticCurveTo(tw, -len - 2, tw, -len + tw * 0.8);
  ctx.quadraticCurveTo(mw + 1.2, midY, bw, 4);
  ctx.closePath();
  ctx.fillStyle = skin;
  ctx.fill();

  // Flat cel shadow on right third of finger
  ctx.save();
  ctx.clip();
  ctx.fillStyle = skinDk;
  ctx.beginPath();
  ctx.moveTo(bw * 0.15, 6);
  ctx.quadraticCurveTo(mw * 0.35, midY, tw * 0.15, -len - 4);
  ctx.lineTo(bw + 6, -len - 4);
  ctx.lineTo(bw + 6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Crisp outer ink
  ctx.beginPath();
  ctx.moveTo(-bw, 4);
  ctx.quadraticCurveTo(-mw - 1.2, midY, -tw, -len + tw * 0.8);
  ctx.quadraticCurveTo(-tw, -len - 2, 0, -len - 2);
  ctx.quadraticCurveTo(tw, -len - 2, tw, -len + tw * 0.8);
  ctx.quadraticCurveTo(mw + 1.2, midY, bw, 4);
  strokeInk(ctx, 4.2);

  // Two knuckle/joint crease ticks
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-mw * 0.55, -len * 0.36);
  ctx.quadraticCurveTo(0, -len * 0.39, mw * 0.55, -len * 0.36);
  ctx.moveTo(-tw * 0.65, -len * 0.68);
  ctx.quadraticCurveTo(0, -len * 0.71, tw * 0.65, -len * 0.68);
  ctx.stroke();

  // Subtle fingernail / pad arc near tip
  ctx.strokeStyle = skinDk;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-tw * 0.45, -len + tw * 1.1);
  ctx.quadraticCurveTo(0, -len + tw * 0.5, tw * 0.45, -len + tw * 1.1);
  ctx.stroke();

  ctx.restore();
}

/**
 * Draw a curled/folded finger tucked into the palm (knuckle dome + folded tip).
 */
function drawCurledFinger(ctx, x, y, w, h, skin, skinDk) {
  ctx.save();
  ctx.translate(x, y);
  const hw = w / 2;
  ctx.beginPath();
  ctx.moveTo(-hw, -h * 0.35);
  ctx.quadraticCurveTo(-hw - 1, -h * 0.62, 0, -h * 0.62);
  ctx.quadraticCurveTo(hw + 1, -h * 0.62, hw, -h * 0.35);
  ctx.lineTo(hw * 0.92, h * 0.42);
  ctx.quadraticCurveTo(hw * 0.85, h * 0.62, 0, h * 0.62);
  ctx.quadraticCurveTo(-hw * 0.85, h * 0.62, -hw * 0.92, h * 0.42);
  ctx.closePath();
  ctx.fillStyle = skin;
  ctx.fill();

  // Cel shadow on lower/right half of curled finger
  ctx.save();
  ctx.clip();
  ctx.fillStyle = skinDk;
  ctx.fillRect(-hw - 2, h * 0.08, w + 4, h * 0.6);
  ctx.fillRect(hw * 0.25, -h * 0.7, hw, h * 1.4);
  ctx.restore();

  ctx.beginPath();
  ctx.moveTo(-hw, -h * 0.35);
  ctx.quadraticCurveTo(-hw - 1, -h * 0.62, 0, -h * 0.62);
  ctx.quadraticCurveTo(hw + 1, -h * 0.62, hw, -h * 0.35);
  ctx.lineTo(hw * 0.92, h * 0.42);
  ctx.quadraticCurveTo(hw * 0.85, h * 0.62, 0, h * 0.62);
  ctx.quadraticCurveTo(-hw * 0.85, h * 0.62, -hw * 0.92, h * 0.42);
  ctx.closePath();
  strokeInk(ctx, 4);

  // Knuckle bend crease
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-hw * 0.55, -h * 0.05);
  ctx.quadraticCurveTo(0, h * 0.05, hw * 0.55, -h * 0.05);
  ctx.stroke();

  ctx.restore();
}

/**
 * Draw forearm with tunic sleeve, stitched leather gauntlet/bracer,
 * dual buckled straps, and wrist transition.
 * Origin (0,0) is at the wrist; arm extends downward along +Y.
 */
function drawGauntletForearm(ctx, skin, sleeve) {
  const skinDk = shadeHex(skin, -0.22);
  const sleeveDk = shadeHex(sleeve, -0.26);

  // 1. Tunic sleeve extending cleanly past bottom edge
  ctx.beginPath();
  ctx.moveTo(-54, 114);
  ctx.lineTo(54, 114);
  ctx.lineTo(74, 290);
  ctx.lineTo(-76, 290);
  ctx.closePath();
  ctx.fillStyle = sleeve;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Hard two-tone comic cloth shadow
  ctx.fillStyle = sleeveDk;
  ctx.beginPath();
  ctx.moveTo(10, 114);
  ctx.lineTo(78, 114);
  ctx.lineTo(84, 290);
  ctx.lineTo(18, 290);
  ctx.closePath();
  ctx.fill();
  // Cloth fold lines
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-18, 126); ctx.lineTo(-34, 240);
  ctx.moveTo(14, 130); ctx.lineTo(24, 250);
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(-54, 114); ctx.lineTo(54, 114); ctx.lineTo(74, 290); ctx.lineTo(-76, 290); ctx.closePath();
  strokeInk(ctx, 5);

  // 2. Leather gauntlet bracer body
  ctx.beginPath();
  ctx.moveTo(-36, 8);
  ctx.lineTo(36, 8);
  ctx.lineTo(52, 116);
  ctx.lineTo(-52, 116);
  ctx.closePath();
  ctx.fillStyle = LEATHER;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Matte cel shadow on right half
  ctx.fillStyle = LEATHER_DK;
  ctx.beginPath();
  ctx.moveTo(8, 8);
  ctx.lineTo(56, 8);
  ctx.lineTo(56, 120);
  ctx.lineTo(16, 120);
  ctx.closePath();
  ctx.fill();
  // Matte edge highlight on left
  ctx.fillStyle = LEATHER_LT;
  ctx.fillRect(-46, 12, 12, 102);
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(-36, 8); ctx.lineTo(36, 8); ctx.lineTo(52, 116); ctx.lineTo(-52, 116); ctx.closePath();
  strokeInk(ctx, 5);

  // 3. Folded gauntlet cuff lip at elbow end
  ctx.beginPath();
  ctx.moveTo(-58, 96);
  ctx.quadraticCurveTo(0, 108, 58, 96);
  ctx.lineTo(62, 122);
  ctx.quadraticCurveTo(0, 134, -62, 122);
  ctx.closePath();
  inkFill(ctx, LEATHER_DK, 4.5);

  // 4. Two leather wrist straps with matte antique brass buckles
  for (const [sy, sw] of [[32, 42], [68, 48]]) {
    ctx.beginPath();
    ctx.rect(-sw, sy, sw * 2, 16);
    inkFill(ctx, LEATHER_LT, 3.5);
    // Buckle on left-center
    ctx.beginPath();
    ctx.rect(-18, sy - 2, 22, 20);
    inkFill(ctx, BRASS, 3.5);
    ctx.fillStyle = LEATHER_DK;
    ctx.fillRect(-12, sy + 3, 10, 10);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-12, sy + 3, 10, 10);
    // Brass rivet on right
    ctx.beginPath();
    ctx.arc(sw - 14, sy + 8, 4.5, 0, Math.PI * 2);
    inkFill(ctx, BRASS_DK, 2.5);
  }

  // 5. Wrist skin collar
  ctx.beginPath();
  ctx.moveTo(-31, -12);
  ctx.lineTo(31, -12);
  ctx.lineTo(35, 14);
  ctx.quadraticCurveTo(0, 22, -35, 14);
  ctx.closePath();
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = skinDk;
  ctx.fillRect(6, -14, 34, 40);
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(-31, -12); ctx.lineTo(31, -12); ctx.lineTo(35, 14);
  ctx.quadraticCurveTo(0, 22, -35, 14); ctx.closePath();
  strokeInk(ctx, 4.2);

  // Wrist tendon lines
  ctx.strokeStyle = skinDk;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-8, -4); ctx.lineTo(-10, 10);
  ctx.moveTo(4, -4); ctx.lineTo(5, 10);
  ctx.stroke();
}

/**
 * Draw an anatomical comic palm base (wrist at 0,0; knuckles around y = -76).
 */
function drawPalmBase(ctx, skin, skinDk) {
  ctx.beginPath();
  ctx.moveTo(-32, 0);
  ctx.quadraticCurveTo(-44, -22, -40, -52);
  ctx.quadraticCurveTo(-38, -76, -24, -82);
  ctx.lineTo(26, -78);
  ctx.quadraticCurveTo(42, -72, 42, -44);
  ctx.quadraticCurveTo(42, -14, 32, 0);
  ctx.closePath();
  ctx.fillStyle = skin;
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Right-side flat cel shadow
  ctx.fillStyle = skinDk;
  ctx.beginPath();
  ctx.moveTo(14, -86);
  ctx.lineTo(48, -86);
  ctx.lineTo(48, 8);
  ctx.lineTo(10, 8);
  ctx.quadraticCurveTo(22, -38, 14, -86);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.moveTo(-32, 0);
  ctx.quadraticCurveTo(-44, -22, -40, -52);
  ctx.quadraticCurveTo(-38, -76, -24, -82);
  ctx.lineTo(26, -78);
  ctx.quadraticCurveTo(42, -72, 42, -44);
  ctx.quadraticCurveTo(42, -14, 32, 0);
  ctx.closePath();
  strokeInk(ctx, 4.6);

  // Palm life/head creases
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-26, -44);
  ctx.quadraticCurveTo(-8, -32, -8, -8);
  ctx.moveTo(-24, -58);
  ctx.quadraticCurveTo(4, -54, 24, -60);
  ctx.stroke();
}

// ---- STATIC SPELL HAND SIGNS ----

// 1. Lightning: Hook 'em Horns (index & pinky raised, middle & ring curled, thumb locked over them)
function drawHandHorns(ctx, skin) {
  const skinDk = shadeHex(skin, -0.22);
  // Extended index & pinky behind/above palm
  drawFinger(ctx, -27, -74, -0.14, 102, 24, 17, skin, skinDk);
  drawFinger(ctx, 29, -68, 0.22, 86, 20, 14, skin, skinDk);
  // Palm
  drawPalmBase(ctx, skin, skinDk);
  // Middle & ring curled down into palm
  drawCurledFinger(ctx, -7, -60, 22, 44, skin, skinDk);
  drawCurledFinger(ctx, 13, -58, 22, 42, skin, skinDk);
  // Thumb folded horizontally across middle & ring fingers
  ctx.beginPath();
  ctx.moveTo(-38, -14);
  ctx.quadraticCurveTo(-46, -46, -22, -56);
  ctx.lineTo(14, -50);
  ctx.quadraticCurveTo(24, -44, 18, -32);
  ctx.quadraticCurveTo(8, -24, -18, -26);
  ctx.quadraticCurveTo(-24, -12, -32, -4);
  ctx.closePath();
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = skinDk;
  ctx.fillRect(-44, -36, 72, 24);
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(-38, -14);
  ctx.quadraticCurveTo(-46, -46, -22, -56);
  ctx.lineTo(14, -50);
  ctx.quadraticCurveTo(24, -44, 18, -32);
  ctx.quadraticCurveTo(8, -24, -18, -26);
  ctx.quadraticCurveTo(-24, -12, -32, -4);
  strokeInk(ctx, 4.4);
  // Thumb joint crease
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-12, -52);
  ctx.lineTo(-14, -30);
  ctx.stroke();

  return {
    indexTip: [-42, -174],
    pinkyTip: [48, -152],
    center: [4, -148],
  };
}

// 2. Fire: L-Sign (index pointing straight up, thumb out at 90 degrees, 3 fingers curled)
function drawHandLSign(ctx, skin) {
  const skinDk = shadeHex(skin, -0.22);
  // Index pointing straight up
  drawFinger(ctx, -20, -76, -0.04, 108, 25, 18, skin, skinDk);
  // Thumb extending horizontally outward at ~90 deg with natural anatomical base
  drawFinger(ctx, -28, -32, -1.42, 92, 30, 20, skin, skinDk);
  // Palm
  drawPalmBase(ctx, skin, skinDk);
  // Subtle thumb-web highlight blending thumb into thenar palm
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.ellipse(-34, -34, 14, 16, 0.2, 0, Math.PI * 2); ctx.fill();
  // Curled middle, ring, pinky stepped neatly
  drawCurledFinger(ctx, -1, -60, 21, 46, skin, skinDk);
  drawCurledFinger(ctx, 18, -56, 20, 44, skin, skinDk);
  drawCurledFinger(ctx, 34, -48, 18, 38, skin, skinDk);

  return {
    indexTip: [-24, -184],
    thumbTip: [-118, -44],
    center: [-64, -112],
  };
}

// 3. Poison: OK Sign (thumb & index form an open circle, middle/ring/pinky fanned up)
function drawHandOkSign(ctx, skin) {
  const skinDk = shadeHex(skin, -0.22);
  // Fanned middle, ring, pinky raised behind
  drawFinger(ctx, 2, -76, 0.06, 104, 23, 16, skin, skinDk);
  drawFinger(ctx, 20, -72, 0.24, 96, 22, 15, skin, skinDk);
  drawFinger(ctx, 34, -62, 0.42, 78, 19, 13, skin, skinDk);
  // Palm
  drawPalmBase(ctx, skin, skinDk);

  // Open O-ring made by curved Index (top arc) and curved Thumb (bottom arc)
  // Upper arc (index curving left and down)
  ctx.beginPath();
  ctx.moveTo(-14, -76);
  ctx.quadraticCurveTo(-36, -116, -64, -92);
  ctx.quadraticCurveTo(-76, -80, -68, -66);
  ctx.lineTo(-52, -66);
  ctx.quadraticCurveTo(-56, -78, -44, -84);
  ctx.quadraticCurveTo(-30, -88, -22, -64);
  ctx.closePath();
  inkFill(ctx, skin, 4.4);

  // Lower arc (thumb curving out and up to meet index tip)
  ctx.beginPath();
  ctx.moveTo(-34, -16);
  ctx.quadraticCurveTo(-68, -26, -72, -56);
  ctx.quadraticCurveTo(-72, -70, -56, -72);
  ctx.lineTo(-48, -60);
  ctx.quadraticCurveTo(-56, -54, -50, -44);
  ctx.quadraticCurveTo(-42, -34, -26, -34);
  ctx.closePath();
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = skinDk;
  ctx.fillRect(-76, -44, 54, 34);
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(-34, -16);
  ctx.quadraticCurveTo(-68, -26, -72, -56);
  ctx.quadraticCurveTo(-72, -70, -56, -72);
  ctx.lineTo(-48, -60);
  ctx.quadraticCurveTo(-56, -54, -50, -44);
  ctx.quadraticCurveTo(-42, -34, -26, -34);
  strokeInk(ctx, 4.4);

  // Pinch crease where thumb & index tips touch
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-70, -68);
  ctx.lineTo(-50, -66);
  ctx.stroke();

  return {
    ringCenter: [-44, -68],
    center: [-44, -92],
  };
}

// 4. Frost: Open Palm (all 5 fingers cleanly splayed open)
function drawHandOpenPalm(ctx, skin) {
  const skinDk = shadeHex(skin, -0.22);
  // 5 splayed fingers
  drawFinger(ctx, -34, -26, -0.82, 76, 26, 19, skin, skinDk); // thumb
  drawFinger(ctx, -26, -74, -0.24, 98, 23, 16, skin, skinDk); // index
  drawFinger(ctx, -6, -80, -0.02, 108, 24, 17, skin, skinDk); // middle
  drawFinger(ctx, 14, -76, 0.16, 98, 22, 16, skin, skinDk);   // ring
  drawFinger(ctx, 30, -66, 0.36, 78, 19, 13, skin, skinDk);   // pinky
  // Palm on top of finger bases
  drawPalmBase(ctx, skin, skinDk);

  return {
    center: [-4, -96],
    tips: [[-84, -76], [-48, -168], [-8, -186], [28, -170], [56, -138]],
  };
}

// 5. Support (Heal / Shield / Tornado): Two-finger Blessing / Ward Sign
function drawHandBlessing(ctx, skin) {
  const skinDk = shadeHex(skin, -0.22);
  // Index & middle held straight up together
  drawFinger(ctx, -18, -76, -0.05, 104, 24, 17, skin, skinDk);
  drawFinger(ctx, 3, -78, 0.04, 108, 24, 17, skin, skinDk);
  drawPalmBase(ctx, skin, skinDk);
  // Ring & pinky curled down
  drawCurledFinger(ctx, 20, -56, 20, 44, skin, skinDk);
  drawCurledFinger(ctx, 35, -48, 18, 38, skin, skinDk);
  // Thumb folded inward across palm
  ctx.beginPath();
  ctx.moveTo(-36, -14);
  ctx.quadraticCurveTo(-40, -44, -14, -48);
  ctx.lineTo(14, -42);
  ctx.quadraticCurveTo(22, -36, 16, -26);
  ctx.lineTo(-18, -24);
  ctx.closePath();
  inkFill(ctx, skin, 4.2);

  return {
    center: [-8, -166],
    tips: [[-22, -178], [7, -184]],
  };
}

// 6. Bard Songs: Conducting / Lute-Flourish Sign
function drawHandBard(ctx, skin) {
  const skinDk = shadeHex(skin, -0.22);
  // Graceful splayed conductor's flourish: thumb poised out, index & pinky lifted, middle & ring gently curved
  drawFinger(ctx, -34, -26, -0.96, 70, 24, 18, skin, skinDk);
  drawFinger(ctx, -24, -76, -0.18, 100, 23, 16, skin, skinDk);
  drawFinger(ctx, -4, -78, 0.02, 76, 22, 16, skin, skinDk);
  drawFinger(ctx, 14, -74, 0.14, 72, 21, 15, skin, skinDk);
  drawFinger(ctx, 32, -64, 0.38, 86, 18, 13, skin, skinDk);
  drawPalmBase(ctx, skin, skinDk);
  // Soft curve shadow across mid fingers to show poised chord-plucking pose
  drawCurledFinger(ctx, -2, -74, 20, 30, skin, skinDk);
  drawCurledFinger(ctx, 16, -70, 19, 28, skin, skinDk);

  return {
    center: [-2, -138],
    tips: [[-42, -172], [62, -142]],
  };
}

// 7. Necromancer Summons: Hooked Summoning Claw
function drawHandClaw(ctx, skin) {
  const skinDk = shadeHex(skin, -0.22);
  // Tense hooked fingers splayed outward then bent inward like a comic sorcerer's grasp
  drawPalmBase(ctx, skin, skinDk);
  // Deep palm hollow shadow
  ctx.fillStyle = skinDk;
  ctx.beginPath();
  ctx.ellipse(-2, -46, 24, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  const hooks = [
    [-38, -28, -74, -64, -60, -84, 22],
    [-26, -74, -52, -130, -36, -154, 20],
    [-6, -80, -10, -144, 6, -162, 21],
    [14, -76, 30, -134, 46, -148, 19],
    [30, -64, 58, -106, 68, -114, 17],
  ];
  for (const [bx, by, mx, my, tx, ty, w] of hooks) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = INK;
    ctx.lineWidth = w + 8;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(mx, my); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.strokeStyle = skin;
    ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(mx, my); ctx.lineTo(tx, ty); ctx.stroke();
    // Knuckle ridge crease
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(mx, my, w * 0.34, 0, Math.PI);
    ctx.stroke();
  }

  return {
    center: [0, -112],
    tips: [[-60, -84], [-36, -154], [6, -162], [46, -148], [68, -114]],
  };
}

/**
 * Draw a wrapped weapon-gripping fist (4 stacked distinct fingers + locked thumb).
 * Drawn OVER the weapon handle at (0,0) so the fingers truly wrap around the grip.
 */
function drawWeaponGripHand(ctx, skin) {
  const skinDk = shadeHex(skin, -0.22);
  // Outer back-of-hand / heel behind grip
  ctx.beginPath();
  ctx.moveTo(-34, 10);
  ctx.quadraticCurveTo(-46, -24, -36, -54);
  ctx.lineTo(36, -52);
  ctx.quadraticCurveTo(46, -20, 34, 10);
  ctx.closePath();
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = skinDk;
  ctx.fillRect(10, -56, 38, 70);
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(-34, 10); ctx.quadraticCurveTo(-46, -24, -36, -54);
  ctx.lineTo(36, -52); ctx.quadraticCurveTo(46, -20, 34, 10); ctx.closePath();
  strokeInk(ctx, 4.6);

  // 4 distinct wrapped fingers stacked vertically around the hilt
  const fyList = [-46, -30, -14, 2];
  for (let i = 0; i < 4; i++) {
    const fy = fyList[i];
    const fw = i === 3 ? 52 : 60;
    ctx.beginPath();
    ctx.roundRect(-34, fy, fw, 17, 7);
    ctx.fillStyle = skin;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = skinDk;
    ctx.fillRect(-34, fy + 10, fw, 8);
    ctx.fillRect(-34 + fw * 0.65, fy, fw * 0.35, 17);
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(-34, fy, fw, 17, 7);
    strokeInk(ctx, 3.8);
    // Knuckle crease
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-6, fy + 3);
    ctx.lineTo(-6, fy + 13);
    ctx.stroke();
  }

  // Thumb locked firmly across the top two fingers
  ctx.beginPath();
  ctx.moveTo(-40, -10);
  ctx.quadraticCurveTo(-48, -46, -22, -58);
  ctx.lineTo(14, -56);
  ctx.quadraticCurveTo(26, -52, 22, -38);
  ctx.quadraticCurveTo(16, -28, -14, -32);
  ctx.quadraticCurveTo(-24, -22, -26, -8);
  ctx.closePath();
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = skinDk;
  ctx.fillRect(-46, -40, 74, 20);
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(-40, -10);
  ctx.quadraticCurveTo(-48, -46, -22, -58);
  ctx.lineTo(14, -56);
  ctx.quadraticCurveTo(26, -52, 22, -38);
  ctx.quadraticCurveTo(16, -28, -14, -32);
  ctx.quadraticCurveTo(-24, -22, -26, -8);
  strokeInk(ctx, 4.4);
}

// ---- WEAPONS (live-tinted with primary & trim from Weapon Color Customizer) ----

function drawBladeWeapon(ctx, id) {
  const lift = { sword: -78, spellsword: -78, dagger: -76 }[id] || 0;
  if (lift) {
    ctx.save(); ctx.translate(0, lift);
    drawBladeWeaponArt(ctx, id);
    ctx.restore();
    return;
  }
  drawBladeWeaponArt(ctx, id);
}
function drawBladeWeaponArt(ctx, id) {
  const cc = WC && WC[id];
  const P1 = (d) => (cc && cc.primary) || d;
  const T1 = (d) => (cc && cc.trim) || d;
  ctx.lineJoin = "round";

  if (id === "axe") {
    const haft = P1("#7a5230");
    const head = T1("#c5ccd2");
    const headDk = shadeHex(head, -0.25);
    const headLt = shadeHex(head, 0.22);
    // Wood haft
    ctx.beginPath(); ctx.rect(-11, -268, 22, 336); inkFill(ctx, haft, 5);
    ctx.fillStyle = shadeHex(haft, -0.24);
    ctx.fillRect(2, -264, 7, 328);
    // Iron collar bands
    ctx.beginPath(); ctx.rect(-13, -172, 26, 14); inkFill(ctx, headDk, 3.5);
    ctx.beginPath(); ctx.rect(-13, 30, 26, 14); inkFill(ctx, headDk, 3.5);
    // Top spike finial
    ctx.beginPath(); ctx.moveTo(-10, -268); ctx.lineTo(0, -304); ctx.lineTo(10, -268); ctx.closePath();
    inkFill(ctx, head, 4.5);
    // Sweeping bearded axe head
    ctx.beginPath();
    ctx.moveTo(8, -258);
    ctx.quadraticCurveTo(88, -278, 104, -214);
    ctx.quadraticCurveTo(84, -162, 10, -174);
    ctx.closePath();
    inkFill(ctx, head, 5);
    // Cel bevel edge
    ctx.fillStyle = headLt;
    ctx.beginPath();
    ctx.moveTo(74, -258); ctx.quadraticCurveTo(96, -216, 74, -176);
    ctx.lineTo(88, -184); ctx.quadraticCurveTo(104, -216, 86, -252);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = headDk;
    ctx.beginPath();
    ctx.moveTo(12, -250); ctx.lineTo(44, -242); ctx.lineTo(40, -184); ctx.lineTo(12, -180);
    ctx.closePath(); ctx.fill();
    // Rear poll hammer
    ctx.beginPath(); ctx.rect(-34, -238, 24, 34); inkFill(ctx, headDk, 4.5);
  } else if (id === "mace") {
    const haft = P1("#6b4526");
    const head = T1("#aab2b8");
    const headDk = shadeHex(head, -0.26);
    const headLt = shadeHex(head, 0.22);
    ctx.beginPath(); ctx.rect(-10, -216, 20, 286); inkFill(ctx, haft, 5);
    ctx.fillStyle = shadeHex(haft, -0.24);
    ctx.fillRect(2, -212, 6, 278);
    // Flanged Gothic mace head
    ctx.beginPath(); ctx.arc(0, -244, 44, 0, Math.PI * 2); inkFill(ctx, head, 5);
    ctx.fillStyle = headDk;
    ctx.beginPath(); ctx.arc(12, -236, 24, 0, Math.PI * 2); ctx.fill();
    for (const a of [-1.57, -0.78, 0, 0.78, 2.35, 3.14, 3.92]) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.16) * 34, -244 + Math.sin(a - 0.16) * 34);
      ctx.lineTo(Math.cos(a) * 62, -244 + Math.sin(a) * 62);
      ctx.lineTo(Math.cos(a + 0.16) * 34, -244 + Math.sin(a + 0.16) * 34);
      ctx.closePath();
      inkFill(ctx, a < 0 ? headLt : head, 3.5);
    }
    ctx.beginPath(); ctx.rect(-16, -206, 32, 16); inkFill(ctx, headDk, 4);
  } else if (id === "halberd") {
    const haft = P1("#7a5230");
    const head = T1("#d5dbe0");
    const headDk = shadeHex(head, -0.24);
    ctx.beginPath(); ctx.rect(-9, -326, 18, 404); inkFill(ctx, haft, 5);
    // Spear tip
    ctx.beginPath();
    ctx.moveTo(0, -408); ctx.lineTo(18, -326); ctx.lineTo(-18, -326); ctx.closePath();
    inkFill(ctx, head, 5);
    // Broad axe blade
    ctx.beginPath();
    ctx.moveTo(9, -322);
    ctx.quadraticCurveTo(92, -308, 76, -242);
    ctx.quadraticCurveTo(38, -258, 9, -244);
    ctx.closePath();
    inkFill(ctx, head, 5);
    ctx.fillStyle = headDk;
    ctx.beginPath(); ctx.moveTo(12, -314); ctx.lineTo(40, -304); ctx.lineTo(36, -256); ctx.lineTo(12, -250); ctx.closePath(); ctx.fill();
    // Rear armor fluke
    ctx.beginPath();
    ctx.moveTo(-9, -314); ctx.lineTo(-56, -296); ctx.lineTo(-9, -270); ctx.closePath();
    inkFill(ctx, headDk, 4.5);
  } else if (id === "knives") {
    const steel = P1("#d5dbe0");
    const wrap = T1("#6b4526");
    ctx.beginPath(); ctx.rect(-12, -86, 24, 112); inkFill(ctx, wrap, 4.5);
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
    for (let y = 8; y <= 20; y += 10) { ctx.beginPath(); ctx.moveTo(-12, y); ctx.lineTo(12, y); ctx.stroke(); }
    ctx.beginPath();
    ctx.moveTo(-12, -82); ctx.lineTo(12, -82); ctx.lineTo(10, -166); ctx.lineTo(0, -207); ctx.lineTo(-10, -166);
    ctx.closePath();
    inkFill(ctx, steel, 5);
    ctx.fillStyle = shadeHex(steel, -0.22);
    ctx.beginPath(); ctx.moveTo(0, -82); ctx.lineTo(10, -82); ctx.lineTo(8, -164); ctx.lineTo(0, -199); ctx.closePath(); ctx.fill();
  } else if (id === "throwaxe") {
    const haft = P1("#7a5230");
    const head = T1("#c5ccd2");
    ctx.beginPath(); ctx.rect(-9, -154, 18, 206); inkFill(ctx, haft, 5);
    ctx.beginPath();
    ctx.moveTo(8, -154); ctx.quadraticCurveTo(70, -170, 78, -114); ctx.quadraticCurveTo(50, -82, 8, -94);
    ctx.closePath();
    inkFill(ctx, head, 5);
    ctx.fillStyle = shadeHex(head, -0.24);
    ctx.beginPath(); ctx.moveTo(10, -148); ctx.lineTo(36, -140); ctx.lineTo(32, -98); ctx.lineTo(10, -98); ctx.closePath(); ctx.fill();
  } else if (id === "dagger") {
    const bladeCol = P1("#d5dbe0");
    const trimCol = T1("#c9a24a");
    ctx.beginPath();
    ctx.moveTo(-15, -18); ctx.lineTo(15, -18); ctx.lineTo(11, -158); ctx.lineTo(0, -210); ctx.lineTo(-11, -158);
    ctx.closePath();
    inkFill(ctx, bladeCol, 5);
    ctx.fillStyle = shadeHex(bladeCol, -0.22);
    ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(13, -20); ctx.lineTo(9, -156); ctx.lineTo(0, -204); ctx.closePath(); ctx.fill();
    // Swept crossguard
    ctx.beginPath();
    ctx.moveTo(-46, -14); ctx.quadraticCurveTo(0, -28, 46, -14);
    ctx.lineTo(42, -2); ctx.quadraticCurveTo(0, -12, -42, -2); ctx.closePath();
    inkFill(ctx, trimCol, 4.5);
    ctx.beginPath(); ctx.rect(-11, -6, 22, 62); inkFill(ctx, "#52321b", 4);
    ctx.beginPath(); ctx.arc(0, 62, 13, 0, Math.PI * 2); inkFill(ctx, trimCol, 4);
  } else if (id === "staff") {
    const wood = P1("#7a5230");
    const trimCol = T1("#c9a24a");
    ctx.beginPath(); ctx.rect(-11, -330, 22, 408); inkFill(ctx, wood, 5);
    ctx.fillStyle = shadeHex(wood, -0.24); ctx.fillRect(2, -326, 7, 400);
    ctx.beginPath(); ctx.rect(-16, -252, 32, 18); inkFill(ctx, trimCol, 4);
    ctx.beginPath(); ctx.arc(0, -348, 28, 0, Math.PI * 2); inkFill(ctx, trimCol, 5);
    ctx.fillStyle = shadeHex(trimCol, -0.24);
    ctx.beginPath(); ctx.arc(8, -342, 14, 0, Math.PI * 2); ctx.fill();
  } else {
    // Sword (and spellsword)
    const bladeCol = P1("#d5dbe0");
    const trimCol = T1("#c9a24a");
    ctx.beginPath();
    ctx.moveTo(-18, -22); ctx.lineTo(18, -22); ctx.lineTo(14, -256); ctx.lineTo(0, -304); ctx.lineTo(-14, -256);
    ctx.closePath();
    inkFill(ctx, bladeCol, 5);
    // Two-tone blade bevel + fuller
    ctx.fillStyle = shadeHex(bladeCol, -0.22);
    ctx.beginPath();
    ctx.moveTo(0, -24); ctx.lineTo(16, -24); ctx.lineTo(12, -254); ctx.lineTo(0, -298);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(0, -36); ctx.lineTo(0, -210); ctx.stroke();
    // Sculpted crossguard
    ctx.beginPath();
    ctx.moveTo(-58, -26); ctx.lineTo(58, -26); ctx.lineTo(50, -8); ctx.lineTo(-50, -8); ctx.closePath();
    inkFill(ctx, trimCol, 4.5);
    // Ribbed leather grip
    ctx.beginPath(); ctx.rect(-12, -8, 24, 68); inkFill(ctx, "#52321b", 4.5);
    // Faceted pommel
    ctx.beginPath();
    ctx.moveTo(0, 56); ctx.lineTo(16, 68); ctx.lineTo(0, 82); ctx.lineTo(-16, 68); ctx.closePath();
    inkFill(ctx, trimCol, 4);
  }
}

function drawBowWeapon(ctx, pull, parts = {}) {
  const cc = WC && WC.bow;
  const P1 = (d) => (cc && cc.primary) || d;
  const T1 = (d) => (cc && cc.trim) || d;
  const wood = P1("#8a5a30");
  const trimCol = T1("#5e3c22");

  // Bow limbs (recurve)
  ctx.strokeStyle = INK; ctx.lineWidth = 20; ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(-14, 0, 156, -1.16, 1.16); ctx.stroke();
  ctx.strokeStyle = wood; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.arc(-14, 0, 156, -1.16, 1.16); ctx.stroke();

  // Trim riser & horn tips
  ctx.strokeStyle = trimCol; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.arc(-14, 0, 156, -0.22, 0.22); ctx.stroke();
  for (const an of [-1.06, 1.06]) {
    ctx.beginPath(); ctx.arc(-14, 0, 156, an - 0.08, an + 0.08); ctx.stroke();
  }

  // Bowstring
  if (parts.string === false) return;
  const tipX = -14 + Math.cos(1.16) * 156;
  const topY = -Math.sin(1.16) * 156;
  ctx.strokeStyle = INK; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(tipX, topY); ctx.lineTo(tipX - pull, 0); ctx.lineTo(tipX, -topY); ctx.stroke();
  ctx.strokeStyle = "#efe6d2"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(tipX, topY); ctx.lineTo(tipX - pull, 0); ctx.lineTo(tipX, -topY); ctx.stroke();

  // Nocked arrow
  if (pull >= 4) {
    const ax0 = tipX - pull;
    const ax1 = ax0 + 148;
    ctx.strokeStyle = INK; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(ax0, 0); ctx.lineTo(ax1, 0); ctx.stroke();
    ctx.strokeStyle = "#b08a50"; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(ax0, 0); ctx.lineTo(ax1, 0); ctx.stroke();
    // Fletching
    ctx.beginPath();
    ctx.moveTo(ax0 + 4, 0); ctx.lineTo(ax0 - 12, -10); ctx.lineTo(ax0 + 18, -8); ctx.lineTo(ax0 + 24, 0);
    ctx.lineTo(ax0 + 18, 8); ctx.lineTo(ax0 - 12, 10); ctx.closePath();
    inkFill(ctx, "#c84032", 3);
    // Broadhead steel tip
    ctx.beginPath(); ctx.moveTo(ax1 + 12, 0); ctx.lineTo(ax1 - 12, -10); ctx.lineTo(ax1 - 6, 0); ctx.lineTo(ax1 - 12, 10); ctx.closePath();
    inkFill(ctx, "#d5dbe0", 3.5);
  }
}

function drawCrossbowWeapon(ctx, recoil, loaded) {
  const cc = WC && WC.crossbow;
  const P1 = (d) => (cc && cc.primary) || d;
  const T1 = (d) => (cc && cc.trim) || d;
  const stock = P1("#7a5230");
  const trimCol = T1("#5e3c22");

  ctx.save();
  ctx.translate(0, recoil);
  // Tiller stock
  ctx.beginPath(); ctx.rect(-18, -57, 36, 221); inkFill(ctx, stock, 5);
  ctx.fillStyle = shadeHex(stock, -0.24); ctx.fillRect(4, -53, 10, 213);
  // Trim bands
  ctx.fillStyle = trimCol;
  ctx.fillRect(-18, 16, 36, 12);
  ctx.fillRect(-18, 72, 36, 12);
  ctx.beginPath(); ctx.rect(-24, 124, 48, 74); inkFill(ctx, trimCol, 5);
  // Curved steel prod
  ctx.strokeStyle = INK; ctx.lineWidth = 20;
  ctx.beginPath(); ctx.moveTo(-130, -28); ctx.quadraticCurveTo(0, -86, 130, -28); ctx.stroke();
  ctx.strokeStyle = trimCol; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(-130, -28); ctx.quadraticCurveTo(0, -86, 130, -28); ctx.stroke();
  // String
  const strY = loaded ? 18 : -16;
  ctx.strokeStyle = "#efe6d2"; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(-124, -28); ctx.lineTo(0, strY); ctx.lineTo(124, -28); ctx.stroke();
  // Quarrel bolt
  if (loaded) {
    ctx.beginPath(); ctx.rect(-5, -82, 10, 102); inkFill(ctx, "#b08a50", 3.5);
    ctx.beginPath(); ctx.moveTo(0, -104); ctx.lineTo(11, -78); ctx.lineTo(-11, -78); ctx.closePath();
    inkFill(ctx, "#d5dbe0", 3.5);
  }
  ctx.restore();
}

// ---- SPELL COMIC FX (animate cleanly off the static hand signs) ----

function drawComicSigil(ctx, x, y, r, color, t) {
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
    const px = Math.cos(a) * r * 0.72, py = Math.sin(a) * r * 0.72;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawSpellFx(ctx, id, stage, t, anchors) {
  const active = stage >= 0;
  const wob = Math.sin(t * 28) * 7;

  if (id === "lightning") {
    const [ix, iy] = anchors.indexTip;
    const [px, py] = anchors.pinkyTip;
    const mx = (ix + px) / 2, my = (iy + py) / 2;
    // Always crackle between index & pinky horns!
    boltLine(ctx, [
      [ix, iy],
      [mx - 14, my - 10 + wob],
      [mx + 12, my + 6 - wob],
      [px, py],
    ], "#f6dc46", active ? 7 : 4.5);
    if (active) {
      // Jagged lightning blasts shooting out of both raised fingers
      const reach = stage === 0 ? 75 : stage === 1 ? 155 : 120;
      boltLine(ctx, [
        [ix, iy],
        [ix - 18, iy - reach * 0.35],
        [ix + 8, iy - reach * 0.62],
        [ix - 24, iy - reach],
      ], "#fff18a", stage === 1 ? 9 : 6);
      boltLine(ctx, [
        [px, py],
        [px + 22, py - reach * 0.38],
        [px - 6, py - reach * 0.66],
        [px + 28, py - reach],
      ], "#f6dc46", stage === 1 ? 9 : 6);
      if (stage >= 1) {
        boltLine(ctx, [
          [mx, my - 8],
          [mx + 16, my - 64],
          [mx - 12, my - 108],
          [mx + 14, my - 168],
        ], "#fff7b8", 8);
      }
    }
    return;
  }

  if (id === "fire") {
    const [cx, cy] = anchors.center;
    const r = !active ? 22 : stage === 0 ? 34 : stage === 1 ? 56 : 42;
    const launchY = stage === 2 ? -95 : stage === 1 ? -26 : 0;
    const fy = cy + launchY;
    // Outer cel flame
    ctx.beginPath();
    ctx.moveTo(cx - r, fy + r * 0.25);
    ctx.quadraticCurveTo(cx - r * 1.15, fy - r * 0.65, cx - r * 0.32, fy - r * 0.95);
    ctx.quadraticCurveTo(cx - r * 0.08, fy - r * 1.95 + wob * 0.5, cx + r * 0.18, fy - r * 2.15);
    ctx.quadraticCurveTo(cx + r * 0.56, fy - r * 1.05, cx + r * 0.95, fy - r * 0.55);
    ctx.quadraticCurveTo(cx + r * 1.1, fy + r * 0.4, cx, fy + r * 0.9);
    ctx.closePath();
    inkFill(ctx, "#d94e1f", 5);
    // Mid ochre flame
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.52, fy + r * 0.25);
    ctx.quadraticCurveTo(cx - r * 0.4, fy - r * 0.65, cx + r * 0.08, fy - r * 1.32);
    ctx.quadraticCurveTo(cx + r * 0.55, fy - r * 0.35, cx + r * 0.45, fy + r * 0.35);
    ctx.quadraticCurveTo(cx, fy + r * 0.6, cx - r * 0.52, fy + r * 0.25);
    ctx.closePath();
    ctx.fillStyle = "#f2b632";
    ctx.fill();
    // Matte cream hot core
    ctx.beginPath();
    ctx.arc(cx, fy + r * 0.1, r * 0.26, 0, Math.PI * 2);
    ctx.fillStyle = "#fbf0c4";
    ctx.fill();
    // Comic spark embers when casting
    if (active) {
      for (const [dx, dy, sr] of [[-46, -42, 7], [48, -58, 8], [-22, -108, 6], [30, -118, 7]]) {
        ctx.beginPath();
        ctx.arc(cx + dx, fy + dy + wob * 0.4, sr, 0, Math.PI * 2);
        inkFill(ctx, "#f2b632", 3);
      }
      if (stage === 2) {
        boltLine(ctx, [[cx - 14, fy + 48], [cx - 24, fy + 106]], "#d94e1f", 6);
        boltLine(ctx, [[cx + 14, fy + 46], [cx + 22, fy + 108]], "#f2b632", 5);
      }
    }
    return;
  }

  if (id === "poison") {
    const [rx, ry] = anchors.ringCenter;
    const rise = !active ? -18 : stage === 0 ? -36 : stage === 1 ? -74 : -118;
    const sc = !active ? 0.62 : stage === 0 ? 0.85 : 1.15;
    // Emerald matte venom cloud billowing through & out of the OK ring
    const puffs = [
      [-26 * sc, rise * 0.45, 22 * sc, "#4e9e35"],
      [18 * sc, rise * 0.6, 26 * sc, "#3b8228"],
      [-6 * sc, rise * 0.95, 30 * sc, "#61b840"],
      [26 * sc, rise * 1.15, 20 * sc, "#4e9e35"],
      [-30 * sc, rise * 1.05, 18 * sc, "#8ed64e"],
    ];
    for (const [dx, dy, pr, col] of puffs) {
      ctx.beginPath();
      ctx.arc(rx + dx, ry + dy + Math.sin(t * 6 + dx) * 3, pr, 0, Math.PI * 2);
      inkFill(ctx, col, 4.5);
    }
    // Dripping toxic droplets
    if (active) {
      for (const [dx, dy] of [[-46, 24], [38, 12], [-18, 48], [16, -98]]) {
        const px = rx + dx, py = ry + rise * 0.4 + dy;
        ctx.beginPath();
        ctx.moveTo(px, py - 14);
        ctx.quadraticCurveTo(px + 9, py + 4, px, py + 11);
        ctx.quadraticCurveTo(px - 9, py + 4, px, py - 14);
        inkFill(ctx, "#8ed64e", 3);
      }
    }
    return;
  }

  if (id === "ice") {
    const [cx, cy] = anchors.center;
    const spread = !active ? 44 : stage === 0 ? 64 : stage === 1 ? 92 : 106;
    const lift = stage === 2 ? -64 : stage === 1 ? -26 : -10;
    // Crisp matte comic frost mist puffs & icy wind streaks around fingertips
    const mistPuffs = active
      ? [[-68, -68, 18], [64, -64, 16], [-18, -112, 20], [30, -108, 17]]
      : [[-54, -60, 13], [52, -56, 12]];
    for (const [dx, dy, mr] of mistPuffs) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + lift + dy, mr, 0, Math.PI * 2);
      inkFill(ctx, "#e2f5fc", 3.5);
    }
    // Faceted comic frost shards radiating from the open palm
    const n = active ? 6 : 3;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * 0.85 + (i / Math.max(1, n - 1)) * Math.PI * 0.72 + Math.sin(t * 3 + i) * 0.06;
      const sx = cx + Math.cos(a) * spread;
      const sy = cy + lift + Math.sin(a) * spread * 0.82;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a + Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -28); ctx.lineTo(11, -4); ctx.lineTo(0, 16); ctx.lineTo(-11, -4);
      ctx.closePath();
      inkFill(ctx, i % 2 ? "#c8ecf7" : "#7ec4de", 3.8);
      ctx.restore();
    }
    return;
  }

  const [cx, cy] = anchors.center;
  const lift = stage === 2 ? -42 : stage === 1 ? -18 : 0;

  // Support spells (Heal, Shield, Tornado)
  if (id === "heal" || id === "shield" || id === "tornado") {
    const col = id === "heal" ? "#e4be52" : id === "shield" ? "#5a8fd4" : "#80b8b0";
    if (active) drawComicSigil(ctx, cx, cy + lift, stage === 0 ? 36 : 54, col, t);
    if (id === "heal") {
      ctx.beginPath();
      ctx.rect(cx - 9, cy + lift - 32, 18, 64);
      ctx.rect(cx - 32, cy + lift - 9, 64, 18);
      inkFill(ctx, "#f4e19c", 3.8);
    } else if (id === "shield") {
      ctx.beginPath();
      ctx.moveTo(cx - 28, cy + lift - 26); ctx.lineTo(cx + 28, cy + lift - 26);
      ctx.lineTo(cx + 22, cy + lift + 10); ctx.quadraticCurveTo(cx, cy + lift + 42, cx - 22, cy + lift + 10);
      ctx.closePath();
      inkFill(ctx, "#6f98cc", 4);
    } else {
      ctx.strokeStyle = INK; ctx.lineWidth = 6;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(cx, cy + lift - 28 + i * 16, 44 - i * 8, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = "#cbe8e2"; ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(cx, cy + lift - 28 + i * 16, 44 - i * 8, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    return;
  }

  // Bard songs (Battle Hymn, Charm Ballad, Ward Chant, Dirge of Ruin)
  if (id === "hymn" || id === "charm" || id === "ward" || id === "dirge") {
    const col = { hymn: "#e0b341", charm: "#d46a88", ward: "#5c8ed6", dirge: "#7d60a8" }[id];
    const notes = active ? [[-44, -22], [38, -36], [-8, -68], [52, -8]] : [[-24, -18], [26, -30]];
    for (let i = 0; i < notes.length; i++) {
      const nx = cx + notes[i][0];
      const ny = cy + lift + notes[i][1] + Math.sin(t * 5 + i) * 5;
      ctx.beginPath(); ctx.ellipse(nx, ny, 11, 8, -0.35, 0, Math.PI * 2);
      inkFill(ctx, col, 3.5);
      ctx.strokeStyle = INK; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(nx + 9, ny); ctx.lineTo(nx + 9, ny - 32); ctx.lineTo(nx + 24, ny - 24); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(nx + 9, ny); ctx.lineTo(nx + 9, ny - 32); ctx.lineTo(nx + 24, ny - 24); ctx.stroke();
    }
    if (active) drawComicSigil(ctx, cx, cy + lift - 10, 44, col, t);
    return;
  }

  // Necromancer summons (summon, bonearcher, wraith, boneknight)
  const necCol = { summon: "#dfd8c0", bonearcher: "#c9a24a", wraith: "#82c8da", boneknight: "#b4bcc4" }[id] || "#dfd8c0";
  drawComicSigil(ctx, cx, cy + lift - 16, active ? 52 : 34, necCol, t);
  if (active) {
    // Rising matte spectral shards (no eyes!)
    for (const [dx, h] of [[-32, 48], [0, 66], [34, 46]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx, cy + lift - 12 - h);
      ctx.lineTo(cx + dx + 10, cy + lift - 12);
      ctx.lineTo(cx + dx - 10, cy + lift - 12);
      ctx.closePath();
      inkFill(ctx, necCol, 3.5);
    }
  }
}

export function getSpellSign(id) {
  if (id === "lightning") return "horns";
  if (id === "fire") return "l-sign";
  if (id === "poison") return "ok-sign";
  if (id === "ice") return "open-palm";
  if (id === "heal" || id === "shield" || id === "tornado") return "blessing";
  if (id === "hymn" || id === "charm" || id === "ward" || id === "dirge") return "bard";
  if (id === "summon" || id === "bonearcher" || id === "wraith" || id === "boneknight") return "claw";
  return "open-palm";
}

function drawStaticSpellHand(ctx, id, skin, sleeve, stage, t, x, y, scale = 1, mirror = 1) {
  const sign = getSpellSign(id);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * mirror, scale);
  drawFpForearm(ctx, skin, sleeve, armor);
  let anchors;
  if (sign === "horns") anchors = drawHandHorns(ctx, skin);
  else if (sign === "l-sign") anchors = drawHandLSign(ctx, skin);
  else if (sign === "ok-sign") anchors = drawHandOkSign(ctx, skin);
  else if (sign === "open-palm") anchors = drawHandOpenPalm(ctx, skin);
  else if (sign === "blessing") anchors = drawHandBlessing(ctx, skin);
  else if (sign === "bard") anchors = drawHandBard(ctx, skin);
  else anchors = drawHandClaw(ctx, skin);
  drawSpellFx(ctx, id, stage, t, anchors);
  ctx.restore();
}

function drawMeleeSlashFx(ctx, dir, dirSign) {
  ctx.save();
  ctx.lineCap = "round";
  if (dir === "overhead") {
    // Vertical top-to-bottom comic cleave arc
    ctx.strokeStyle = INK; ctx.lineWidth = 18;
    ctx.beginPath(); ctx.moveTo(270, 56); ctx.quadraticCurveTo(246, 200, 260, 355); ctx.stroke();
    ctx.strokeStyle = "#f4ecd8"; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(270, 56); ctx.quadraticCurveTo(246, 200, 260, 355); ctx.stroke();
  } else if (dir === "stab") {
    // Forward comic thrust speed-lines + impact starburst
    const cx = 250, cy = 228;
    const rays = [[-95, -52], [95, -56], [-108, 12], [108, 16], [-72, 68], [76, 62]];
    for (const [dx, dy] of rays) {
      boltLine(ctx, [[cx + dx * 0.35, cy + dy * 0.35], [cx + dx, cy + dy]], "#f4ecd8", 5);
    }
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = i % 2 === 0 ? 44 : 18;
      const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath();
    inkFill(ctx, "#f4ecd8", 4);
  } else if (dir === "horizontal") {
    // Wide horizontal side-to-side comic slash
    ctx.strokeStyle = INK; ctx.lineWidth = 18;
    ctx.beginPath(); ctx.moveTo(58, 258); ctx.quadraticCurveTo(256, 212, 454, 262); ctx.stroke();
    ctx.strokeStyle = "#f4ecd8"; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(58, 258); ctx.quadraticCurveTo(256, 212, 454, 262); ctx.stroke();
  } else {
    // Diagonal 45-degree comic slash
    const x0 = dirSign < 0 ? 92 : 420;
    const x1 = dirSign < 0 ? 420 : 92;
    ctx.strokeStyle = INK; ctx.lineWidth = 18;
    ctx.beginPath(); ctx.moveTo(x0, 96); ctx.quadraticCurveTo(256, 216, x1, 368); ctx.stroke();
    ctx.strokeStyle = "#f4ecd8"; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(x0, 96); ctx.quadraticCurveTo(256, 216, x1, 368); ctx.stroke();
  }
  ctx.restore();
}

function getMeleePose(dir, stage, dirSign) {
  // Idle pose (stage = -1)
  if (stage < 0) return { x: 356, y: 392, ang: -0.34, armAng: 0.14, scale: 1 };

  if (dir === "overhead") {
    if (stage === 0) return { x: 332, y: 238, ang: -0.18, armAng: -0.12, scale: 0.96 };
    if (stage === 1) return { x: 262, y: 356, ang: -0.02, armAng: 0.04, scale: 1.12 };
    return { x: 254, y: 428, ang: 0.18, armAng: 0.18, scale: 1.04 };
  }
  if (dir === "stab") {
    if (stage === 0) return { x: 392, y: 424, ang: -0.28, armAng: 0.24, scale: 0.9 };
    if (stage === 1) return { x: 268, y: 356, ang: -0.22, armAng: -0.12, scale: 1.18 };
    return { x: 336, y: 386, ang: -0.3, armAng: 0.08, scale: 1.04 };
  }
  if (dir === "horizontal") {
    const s = dirSign < 0 ? -1 : 1;
    if (s > 0) {
      if (stage === 0) return { x: 424, y: 350, ang: 0.86, armAng: 0.42, scale: 0.98 };
      if (stage === 1) return { x: 198, y: 332, ang: -1.42, armAng: -0.42, scale: 1.08 };
      return { x: 146, y: 376, ang: -1.78, armAng: -0.58, scale: 1 };
    } else {
      if (stage === 0) return { x: 112, y: 350, ang: -0.96, armAng: -0.46, scale: 0.98 };
      if (stage === 1) return { x: 326, y: 332, ang: 1.36, armAng: 0.42, scale: 1.08 };
      return { x: 386, y: 376, ang: 1.72, armAng: 0.56, scale: 1 };
    }
  }
  // diagonal
  const s = dirSign < 0 ? -1 : 1;
  if (s > 0) {
    if (stage === 0) return { x: 416, y: 248, ang: 0.62, armAng: 0.3, scale: 0.98 };
    if (stage === 1) return { x: 212, y: 344, ang: -0.96, armAng: -0.34, scale: 1.1 };
    return { x: 158, y: 418, ang: -1.32, armAng: -0.48, scale: 1 };
  } else {
    if (stage === 0) return { x: 120, y: 248, ang: -0.68, armAng: -0.32, scale: 0.98 };
    if (stage === 1) return { x: 312, y: 344, ang: 0.92, armAng: 0.32, scale: 1.1 };
    return { x: 368, y: 418, ang: 1.28, armAng: 0.46, scale: 1 };
  }
}

/**
 * Draw the illustrated first-person foreground.
 * opts: { stance, id, magicId, t, attack (0..1 or null), walking, skin, sleeve, colors, dir, dirSign }
 */
// ---- Two-handed first-person casting, seen from behind ----
function forwardBolt(ctx, a, b, width, seed, alpha = 1) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const n = Math.max(3, Math.min(9, Math.round(len / 30)));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const off = i === 0 || i === n ? 0 : (i % 2 ? 1 : -1) * Math.min(13, len * 0.09) * (0.65 + 0.35 * Math.sin(seed + i * 2.3) ** 2);
    pts.push([a[0] + dx * f + nx * off, a[1] + dy * f + ny * off]);
  }
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  for (const [col, lw] of [[INK, width + 4], ["#e8cf65", width], ["#fffdf0", Math.max(1.3, width * 0.4)]]) {
    ctx.strokeStyle = col; ctx.lineWidth = lw;
    ctx.beginPath();
    pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
    ctx.stroke();
  }
  ctx.restore();
  return pts;
}

function drawForwardSpell(ctx, id, stage, t, hands, target) {
  const active = stage >= 0;
  const u = stage < 0 ? 0 : stage === 0 ? 0.12 : stage === 1 ? 0.55 : 0.9;
  const lerp = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  const origins = hands.map(h => h.center);
  const mid = origins.length > 1 ? lerp(origins[0], origins[1], 0.5) : origins[0];
  const start = [mid[0], mid[1] - 12];
  const pos = lerp(start, target, active ? 0.35 + u * 0.55 : 0.15);
  const sc = active ? (stage === 0 ? 0.68 : stage === 1 ? 0.59 : 0.4) : 0.42;
  const seed = Math.floor(t * 14);

  ctx.save();
  if (stage === 2) ctx.globalAlpha *= 0.78;

  if (id === "lightning") {
    for (const h of hands) {
      forwardBolt(ctx, h.index, h.pinky, active ? 3.2 : 2.2, seed);
      if (active) {
        const end = lerp(h.index, target, 0.72 + u * 0.28);
        const pts = forwardBolt(ctx, h.index, end, stage === 1 ? 3.2 : 2.5, seed + 3);
        const f = pts[Math.floor(pts.length * 0.45)];
        forwardBolt(ctx, f, [f[0] + (h.side || 1) * 28, f[1] - 32], 2.2, seed + 7);
      }
    }
    ctx.restore();
    return;
  }

  if (active) {
    // Short tapering streaks travel from each hand toward the shared forward point.
    const col = {
      fire:"#d98232", poison:"#5fae48", ice:"#a9d5e3", heal:"#e0c36e", shield:"#7199ca",
      tornado:"#91b9ae", hymn:"#d8b451", charm:"#c77d91", ward:"#6b91c5", dirge:"#8c75ad",
      summon:"#d8d0b5", bonearcher:"#c9a24a", wraith:"#86bdc9", boneknight:"#b4bcc4"
    }[id] || "#d8c28a";
    for (const h of hands) {
      for (let j = 0; j < 2; j++) {
        const from = h.tips[j % Math.max(1, h.tips.length)] || h.center;
        const f0 = 0.18 + ((t * 1.8 + j * 0.37) % 0.45);
        const a = lerp(from, pos, f0), b = lerp(from, pos, Math.min(0.92, f0 + 0.16));
        boltLine(ctx, [a, b], col, 3);
      }
    }
  }

  ctx.translate(pos[0], pos[1]);
  ctx.scale(sc, sc);
  const local = {
    center:[0, 0], ringCenter:[0, 0], indexTip:[-30, -20], pinkyTip:[30, -20],
    thumbTip:[-40, 10], tips:[[0, 0]],
  };
  if (id === "poison") {
    drawSpellFx(ctx, id, stage, t, { ...local, ringCenter:[0, active ? (stage === 0 ? 36 : stage === 1 ? 74 : 118) : 18] });
  } else {
    drawSpellFx(ctx, id, stage, t, local);
  }
  ctx.restore();
}

function renderDorsalHand(ctx, id, skin, sleeve, x, y, scale, side, bottomY, push = 0, armor = "leather") {
  const angle = -side * 0.40;
  const px = x - side * push * 10;
  const py = y - push * 12;
  const s = scale * (1 - push * 0.06);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(angle);
  ctx.scale(s * side, s);
  const length = Math.max(320, (bottomY - py + 220) / (s * Math.cos(angle)));
  const a = drawDorsalHand(ctx, getSpellSign(id), skin, sleeve, length, armor);
  ctx.restore();
  const tf = ([lx, ly]) => {
    const X = lx * s * side, Y = ly * s;
    return [px + X * Math.cos(angle) - Y * Math.sin(angle), py + X * Math.sin(angle) + Y * Math.cos(angle)];
  };
  return {
    side, tips:a.tips.map(tf), index:tf(a.index), pinky:tf(a.pinky),
    thumb:tf(a.thumb), center:tf(a.ring || a.center),
  };
}

function prepareFirstPersonCanvas(ctx, stance, id) {
  const c = ctx.canvas;
  if (c.id !== "fp-canvas") return false;
  const full = stance === "magic" || stance === "support" || stance === "heal" || stance === "spellsword" || (stance === "ranged" && id === "bow");
  const layer = c.parentElement;
  if (layer) layer.classList.toggle("fp-full", full);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const w = full ? Math.round(window.innerWidth * dpr) : 512;
  const h = full ? Math.round(window.innerHeight * dpr) : 512;
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  return full;
}

function drawCastingHands(ctx, id, skin, sleeve, stage, t, full, leftOnly = false, armor = "leather") {
  const c = ctx.canvas;
  const W = full ? window.innerWidth : c.width;
  const H = full ? window.innerHeight : c.height;
  const push = stage === 1 ? 1 : stage === 0 ? 0.25 : stage === 2 ? 0.45 : 0;
  ctx.save();
  if (full) ctx.scale(c.width / W, c.height / H);
  let scale, y, lx, rx;
  if (full) {
    const mobile = W <= 600;
    scale = mobile ? Math.min(W / 412, 1.2) * 0.67 : Math.min(0.92, H / 800 * 0.88);
    y = mobile ? H - 225 : H - 155 * Math.min(1.15, Math.max(0.8, H / 800));
    lx = mobile ? W * 0.25 : Math.max(W * 0.23, 190);
    rx = W - lx;
  } else {
    scale = 0.72;
    y = 365;
    lx = 143;
    rx = 369;
  }
  const hands = [];
  hands.push(renderDorsalHand(ctx, id, skin, sleeve, lx, y, scale, -1, H, push, armor));
  if (!leftOnly) hands.push(renderDorsalHand(ctx, id, skin, sleeve, rx, y, scale, 1, H, push, armor));

  // Draw the shared effect in a normalized coordinate system so its size follows the hands.
  const target = leftOnly
    ? [lx + (W * 0.5 - lx) * 0.65, y - 300 * scale]
    : [W * 0.5, y - 310 * scale];
  const k = Math.max(0.5, scale / 0.85);
  const norm = h => ({
    side:h.side,
    tips:h.tips.map(p => [p[0] / k, p[1] / k]),
    index:h.index.map(v => v / k), pinky:h.pinky.map(v => v / k),
    thumb:h.thumb.map(v => v / k), center:h.center.map(v => v / k),
  });
  ctx.save();
  ctx.scale(k, k);
  drawForwardSpell(ctx, id, stage, t, hands.map(norm), [target[0] / k, target[1] / k]);
  ctx.restore();
  ctx.restore();
}

export function drawFirstPerson(ctx, opts) {
  const full = prepareFirstPersonCanvas(ctx, opts.stance || "sword", opts.id);
  const W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.clearRect(0, 0, W, H);
  const t = opts.t || 0;
  WC = opts.colors || null;
  const stance = opts.stance || "sword";
  const id = opts.id || "sword";
  const skin = opts.skin || "#e6b087";
  const sleeve = opts.sleeve || "#3e6b45";
  const armor = opts.armor || "leather";
  const attack = opts.attack;
  const stage = attack == null ? -1 : attack < 0.34 ? 0 : attack < 0.68 ? 1 : 2;
  const dir = opts.dir || "overhead";
  const dirSign = opts.dirSign == null ? 1 : opts.dirSign;

  // Static spell hand signs: minimal sway/bob so the sign stays rock-steady and readable.
  const isSpell = stance === "magic" || stance === "support" || stance === "heal";
  const sway = isSpell ? Math.sin(t * 1.4) * 2.5 : Math.sin(t * 1.7) * 5;
  const bob = isSpell
    ? (opts.walking ? Math.sin(t * 8) * 4 : Math.sin(t * 1.9) * 1.5)
    : (opts.walking ? Math.sin(t * 9) * 9 : Math.sin(t * 2.1) * 3);

  ctx.save();
  ctx.translate(sway, bob);

  // ---- STATIC SPELL HAND SIGNS ----
  if (isSpell) {
    ctx.restore();
    drawCastingHands(ctx, id, skin, sleeve, stage, t, full, false, armor);
    return;
  }

  // ---- RANGED: BOW ----
  // Left hand holds the riser; the bow bends forward toward the target.
  // Right hand draws the string back toward the cheek. The arrow is nocked on the string.
  if (stance === "ranged" && id === "bow") {
    if (full) {
      const vw = window.innerWidth, vh = window.innerHeight;
      const mobile = vw <= 600;
      const sc = mobile ? Math.min(vw / 512, 1) * 0.92 : Math.min(1.05, vh / 800 * 1.0);
      ctx.scale(W / vw, H / vh);
      const bottom = mobile ? 120 : 18;
      ctx.translate((vw - 512 * sc) / 2 + (mobile ? 0 : vw * 0.06), vh - bottom - 512 * sc);
      ctx.scale(sc, sc);
    }
    const drawn = stage < 0 ? 0.45 : stage === 0 ? 1 : 0;
    const released = stage === 1 || stage === 2;
    const gx = 190, gy = 278;
    const top = [gx + 66, gy - 190];
    const bot = [gx + 66, gy + 150];
    const nockX = released ? (stage === 1 ? top[0] - 8 : top[0]) : top[0] + 30 + drawn * 112;
    const nockY = released ? gy - 68 : gy - 68 + drawn * 26;

    const cc = WC && WC.bow;
    const wood = (cc && cc.primary) || "#8a5a30";
    const trim = (cc && cc.trim) || "#4f301c";
    const LX = gx + 23, LY = gy + 22;

    // Left arm rises from the lower left; the hand closes directly beneath the arrow.
    ctx.save();
    ctx.translate(LX, LY);
    ctx.rotate(0.48);
    drawFpForearm(ctx, skin, sleeve, armor, 900);
    ctx.restore();
    const limb = () => {
      ctx.beginPath();
      ctx.moveTo(top[0] + 6, top[1] - 3);
      ctx.bezierCurveTo(top[0] - 4, top[1] + 24, gx + 35, gy - 122, gx + 8, gy - 65);
      ctx.quadraticCurveTo(gx - 8, gy, gx + 1, gy + 40);
      ctx.bezierCurveTo(gx + 17, gy + 92, bot[0] - 28, bot[1] - 34, bot[0] + 6, bot[1] + 3);
    };
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    limb(); ctx.strokeStyle = INK; ctx.lineWidth = 21; ctx.stroke();
    limb(); ctx.strokeStyle = wood; ctx.lineWidth = 13; ctx.stroke();
    // Wrapped riser.
    ctx.beginPath(); ctx.moveTo(gx + 1, gy - 55); ctx.quadraticCurveTo(gx - 6, gy, gx + 1, gy + 42);
    ctx.strokeStyle = trim; ctx.lineWidth = 14; ctx.stroke();

    ctx.save();
    ctx.translate(LX, LY);
    ctx.scale(0.86, 0.86);
    drawDorsalGrip(ctx, skin, armor, sleeve, { mirror: true });
    ctx.restore();

    // String joined to both limb tips.
    ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.lineTo(nockX, nockY); ctx.lineTo(bot[0], bot[1]);
    ctx.strokeStyle = INK; ctx.lineWidth = 5.5; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.lineTo(nockX, nockY); ctx.lineTo(bot[0], bot[1]);
    ctx.strokeStyle = "#efe6d2"; ctx.lineWidth = 2.8; ctx.stroke();

    if (!released) {
      // The arrow rests just above the left hand, beside the riser, and points forward.
      const rest = [gx - 4, gy - 54];
      const dx = rest[0] - nockX, dy = rest[1] - nockY;
      const len = Math.hypot(dx, dy);
      const ux = dx / len, uy = dy / len;
      const end = [rest[0] + ux * 65, rest[1] + uy * 65];
      const ang = Math.atan2(uy, ux);
      ctx.beginPath(); ctx.moveTo(nockX, nockY); ctx.lineTo(end[0], end[1]);
      ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(nockX, nockY); ctx.lineTo(end[0], end[1]);
      ctx.strokeStyle = "#c09b60"; ctx.lineWidth = 4; ctx.stroke();
      ctx.save(); ctx.translate(nockX, nockY); ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(3, 0); ctx.lineTo(-5, -11); ctx.lineTo(19, -8); ctx.lineTo(34, 0);
      ctx.lineTo(19, 8); ctx.lineTo(-5, 11); ctx.closePath();
      inkFill(ctx, "#a94436", 2.8);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(35, 0); ctx.strokeStyle = "#c09b60"; ctx.lineWidth = 3; ctx.stroke();
      ctx.restore();
      ctx.save(); ctx.translate(end[0], end[1]); ctx.rotate(ang);
      ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-7, -8); ctx.lineTo(-2, 0); ctx.lineTo(-7, 8); ctx.closePath();
      inkFill(ctx, "#c5ccd1", 3);
      ctx.restore();
    }

    // Right hand: anchor at the nock while drawing, then relax back and open after release.
    const hx = released ? top[0] + 150 : nockX;
    const hy = released ? gy - 25 : nockY;
    const rx = hx + 34, ry = hy + 43;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(-0.48);
    drawFpForearm(ctx, skin, sleeve, armor, 900);
    ctx.restore();
    ctx.save();
    ctx.translate(rx, ry);
    ctx.scale(0.86, 0.86);
    if (released) drawDorsalOpen(ctx, skin, armor, sleeve);
    else drawDorsalDrawHand(ctx, skin, armor, sleeve);
    ctx.restore();
    ctx.restore();
    return;
  }

  // ---- RANGED: CROSSBOW ----
  if (stance === "ranged" && id === "crossbow") {
    const recoil = stage === 1 ? 22 : stage === 2 ? 8 : 0;
    const loaded = stage !== 1 && stage !== 2;
    ctx.save();
    ctx.translate(264, 205);
    drawCrossbowWeapon(ctx, recoil, loaded);
    ctx.restore();
    // Left hand supports the fore-stock; right hand holds the rear grip.
    ctx.save();
    ctx.translate(264, 320 + recoil);
    ctx.rotate(0.62);
    drawFpForearm(ctx, skin, sleeve, armor);
    ctx.restore();
    ctx.save();
    ctx.translate(264, 410 + recoil);
    ctx.rotate(-0.48);
    drawFpForearm(ctx, skin, sleeve, armor);
    ctx.restore();

    ctx.save();
    ctx.translate(264, 320 + recoil);
    ctx.scale(0.78, 0.78);
    drawDorsalGrip(ctx, skin, armor, sleeve, { mirror: true });
    ctx.restore();

    ctx.save();
    ctx.translate(264, 410 + recoil);
    ctx.rotate(0.08);
    ctx.scale(0.78, 0.78);
    drawDorsalGrip(ctx, skin, armor, sleeve);
    ctx.restore();
    ctx.restore();
    return;
  }

  // ---- RANGED: THROWING KNIVES & THROWING AXES (3-frame boom-boom throw) ----
  if (stance === "ranged") {
    const weaponId = id === "throwaxe" ? "throwaxe" : "knives";
    const pose = stage < 0
      ? { x: 356, y: 396, ang: -0.22, armAng: 0.16, flyY: 0 }
      : stage === 0
      ? { x: 350, y: 350, ang: 0.48, armAng: 0.38, flyY: 0 }
      : stage === 1
      ? { x: 294, y: 306, ang: -0.82, armAng: -0.24, flyY: -72 }
      : { x: 266, y: 382, ang: -1.1, armAng: -0.36, flyY: -190 };

    if (stage < 2) {
      ctx.save();
      ctx.translate(pose.x - (stage === 1 ? 135 : 0), pose.y + pose.flyY - (stage === 1 ? 5 : 0));
      ctx.rotate(pose.ang);
      drawBladeWeapon(ctx, weaponId);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(pose.x, pose.y);
    ctx.rotate(pose.armAng);
    drawFpForearm(ctx, skin, sleeve, armor);
    ctx.rotate(stage <= 0 ? pose.ang - pose.armAng : 0);
    if (stage <= 0) drawDorsalGrip(ctx, skin, armor, sleeve);
    else drawDorsalOpen(ctx, skin, armor, sleeve); // open release hand, seen from behind
    ctx.restore();
    if (stage === 1) {
      boltLine(ctx, [[255, 240], [285, 310]], "#f4ecd8", 5);
      boltLine(ctx, [[282, 222], [308, 280]], "#f4ecd8", 4);
    }
    ctx.restore();
    return;
  }

  // ---- SPELLSWORD: Left hand flashes elemental spell sign + Right hand swings sword ----
  if (stance === "spellsword") {
    const magicId = opts.magicId || "fire";
    drawCastingHands(ctx, magicId, skin, sleeve, stage, t, full, true, armor);
    if (full) {
      const vw = window.innerWidth, vh = window.innerHeight;
      const mobile = vw <= 600;
      const size = mobile ? 250 : 460;
      const right = mobile ? 0 : vw * 0.08;
      const bottom = mobile ? 96 : 8;
      ctx.scale(W / vw, H / vh);
      ctx.translate(vw - right - size, vh - bottom - size);
      ctx.scale(size / 512, size / 512);
    }
  }

  // ---- MELEE (Sword, Axe, Mace, Halberd, Dagger, Spellsword, Staff preview) ----
  const meleeId = stance === "spellsword" ? (opts.meleeId || "sword") : id;
  const basePose = getMeleePose(dir, stage, dirSign);
  // Keep long weapon heads inside the frame during the wind-up and strike.
  const reach = { halberd: 408, sword: 382, axe: 304, mace: 306, dagger: 286 }[meleeId] || 320;
  const pose = { ...basePose };
  if (meleeId === "halberd") pose.scale *= 0.82;
  if (stage >= 0 && Math.cos(pose.ang) > 0) {
    const tipY = pose.y - Math.cos(pose.ang) * reach * pose.scale;
    if (tipY < 14) pose.y += 14 - tipY;
  }

  // Forearm behind weapon
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.scale(pose.scale, pose.scale);

  // The halberd's left hand comes from the lower left and stays behind the right arm.
  if (meleeId === "halberd") {
    ctx.save();
    ctx.rotate(pose.ang);
    ctx.translate(0, -120);
    ctx.save();
    ctx.rotate(0.65 - pose.ang);
    drawFpForearm(ctx, skin, sleeve, armor, 900);
    ctx.restore();
    ctx.scale(0.78, 0.78);
    drawDorsalGrip(ctx, skin, armor, sleeve, { mirror: true });
    ctx.restore();
  }

  ctx.save();
  ctx.rotate(pose.armAng);
  drawFpForearm(ctx, skin, sleeve, armor);
  ctx.restore();

  // Weapon held in fist
  ctx.save();
  ctx.rotate(pose.ang);
  drawBladeWeapon(ctx, meleeId);
  ctx.restore();

  if (meleeId === "halberd") {
    ctx.save();
    ctx.rotate(pose.ang);
    ctx.translate(0, -120);
    ctx.scale(0.78, 0.78);
    drawDorsalGrip(ctx, skin, armor, sleeve, { mirror: true });
    ctx.restore();
  }

  // Wrapped fingers gripping the weapon handle
  ctx.save();
  ctx.rotate(pose.ang);
  drawDorsalGrip(ctx, skin, armor, sleeve);
  ctx.restore();
  ctx.restore();

  // Directional comic slash / thrust smear on strike frame (stage === 1)
  if (stage === 1) {
    drawMeleeSlashFx(ctx, dir, dirSign);
  }

  ctx.restore();
}
