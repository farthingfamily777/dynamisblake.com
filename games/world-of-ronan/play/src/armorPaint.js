// A World of Ronan — 90s animated-series hero outfits & classic starter armors.
// Crisp black ink outlines, flat two-tone cel shading, cloth folds, matte finish.

const INK = "#14100c";

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(hex, target, t) {
  const c = rgb(hex).map((v, i) => Math.round(v + (target[i] - v) * t));
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("").replace(/6{3}/g, "656");
}
const dk = (hex, t = 0.25) => mix(hex, [20, 16, 12], t);
const lt = (hex, t = 0.2) => mix(hex, [255, 246, 226], t);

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

function celShadow(ctx, pathFn, color, xFrom) {
  ctx.save();
  ctx.beginPath();
  pathFn(ctx);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = dk(color, 0.28);
  ctx.fillRect(xFrom, -50, 300, 400);
  ctx.restore();
}

function capsule(ctx, x0, y0, x1, y1, r0, r1, fill, lw = 1.9) {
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
  ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.lineJoin = "round"; ctx.stroke();
}

function stitchLine(ctx, x0, y0, x1, y1, color, step = 3.2) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(1, Math.floor(len / step));
  ctx.strokeStyle = color; ctx.lineWidth = 1.1;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    ctx.beginPath(); ctx.moveTo(x - 0.9, y - 0.9); ctx.lineTo(x + 0.9, y + 0.9); ctx.stroke();
  }
}

function mailRings(ctx, clipPath, x0, y0, x1, y1, color) {
  ctx.save();
  ctx.beginPath(); clipPath(ctx); ctx.closePath(); ctx.clip();
  ctx.strokeStyle = color; ctx.lineWidth = 0.9;
  let row = 0;
  for (let y = y0; y < y1; y += 3.1) {
    const off = (row++ % 2) * 1.7;
    for (let x = x0 + off; x < x1; x += 3.4) {
      ctx.beginPath(); ctx.arc(x, y, 1.35, 0.3, Math.PI * 1.25); ctx.stroke();
    }
  }
  ctx.restore();
}

function fillTorso(ctx, G, base, shadow) {
  ctx.save();
  ctx.beginPath(); G.torsoPath(ctx); ctx.closePath(); ctx.clip();
  ctx.fillStyle = base; ctx.fillRect(G.CX - 60, G.shoulderY - 10, 120, G.torsoBot - G.shoulderY + 20);
  ctx.fillStyle = shadow; ctx.fillRect(G.CX + G.L.ch * 0.32, G.shoulderY - 10, 60, G.torsoBot - G.shoulderY + 20);
  ctx.restore();
}
function restrokeTorso(ctx, G, lw = 2.6) {
  ctx.beginPath(); G.torsoPath(ctx); ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke();
}
function band(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.25; ctx.strokeRect(x, y, w, h);
}

export function paintArmorBody(ctx, cfg, L, O, G) {
  const a = O.armor;
  if (!a) return;
  G.L = L;
  const { CX, back, shoulderY, torsoBot, waistY, beltY, hipY, belly, groundY } = G;
  const sway = G.sway || 0;
  const tunic = cfg.tunic;
  const beltHalf = L.wa + belly * 0.8 + 1;
  ctx.save();
  ctx.lineJoin = "round"; ctx.lineCap = "round";

  // ------------------------------------------------------------------ 1. LEATHER JERKIN
  if (a === "leather") {
    const lea = mix(tunic, [124, 80, 44], 0.64);
    const leaD = dk(lea, 0.3);
    fillTorso(ctx, G, lea, dk(lea, 0.28));
    ctx.save();
    ctx.beginPath(); G.torsoPath(ctx); ctx.closePath(); ctx.clip();
    ctx.strokeStyle = leaD; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(CX - L.wa * 0.65, shoulderY + 4); ctx.quadraticCurveTo(CX - L.wa * 0.82, waistY, CX - L.hp * 0.72, torsoBot); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(CX + L.wa * 0.65, shoulderY + 4); ctx.quadraticCurveTo(CX + L.wa * 0.82, waistY, CX + L.hp * 0.72, torsoBot); ctx.stroke();
    ctx.restore();
    restrokeTorso(ctx, G);
    stitchLine(ctx, CX - L.sh + 5, shoulderY + 4, CX - L.ch + 1, shoulderY + 13, lt(lea, 0.45));
    stitchLine(ctx, CX + L.sh - 5, shoulderY + 4, CX + L.ch - 1, shoulderY + 13, lt(lea, 0.45));
    if (!back) {
      ctx.strokeStyle = dk(lea, 0.45); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(CX, shoulderY + 9); ctx.lineTo(CX, beltY - 1); ctx.stroke();
      for (let y = shoulderY + 11; y < beltY - 2; y += 3.6) {
        ctx.beginPath(); ctx.moveTo(CX - 2.6, y); ctx.lineTo(CX + 2.6, y + 1.8); ctx.moveTo(CX + 2.6, y); ctx.lineTo(CX - 2.6, y + 1.8); ctx.stroke();
      }
    } else {
      stitchLine(ctx, CX, shoulderY + 5, CX, torsoBot - 3, lt(lea, 0.4));
    }
    for (const side of [-1, 1]) {
      const sx = CX + side * (L.sh - 1);
      outlined(ctx, (c) => {
        c.moveTo(sx - side * 7, shoulderY - 1);
        c.quadraticCurveTo(sx + side * 4, shoulderY - 5, sx + side * 8, shoulderY + 3);
        c.quadraticCurveTo(sx + side * 8, shoulderY + 10, sx + side * 3, shoulderY + 11);
        c.quadraticCurveTo(sx - side * 5, shoulderY + 10, sx - side * 7, shoulderY + 6);
      }, side < 0 ? lt(lea, 0.08) : dk(lea, 0.12), 1.9);
      stitchLine(ctx, sx - side * 5, shoulderY + 7.5, sx + side * 5.5, shoulderY + 8.5, lt(lea, 0.45), 2.6);
    }
    band(ctx, CX - beltHalf - 1, beltY - 1.5, beltHalf * 2 + 2, 7, "#4e3119");
    stitchLine(ctx, CX - beltHalf, beltY - 0.2, CX + beltHalf, beltY - 0.2, "#a8824e", 3);
    if (!back) {
      band(ctx, CX - 3.5, beltY - 2.5, 7, 9, "#c9a043");
      ctx.fillStyle = "#4e3119"; ctx.fillRect(CX - 1.2, beltY - 0.5, 2.4, 5);
      outlined(ctx, (c) => { c.rect(CX + beltHalf - 7, beltY + 4, 6.5, 7.5); }, "#6b4526", 1.4);
      ctx.fillStyle = "#8a5a34"; ctx.fillRect(CX + beltHalf - 6.5, beltY + 4.5, 5.5, 2.5);
    }
  }

  // ------------------------------------------------------------------ 2. CHAINMAIL
  if (a === "chain") {
    const mail = "#8d949c", mailD = "#5d646c", mailL = "#b9c0c6";
    fillTorso(ctx, G, mail, mailD);
    mailRings(ctx, G.torsoPath, CX - 50, shoulderY - 4, CX + 50, torsoBot + 2, "#3e444b");
    restrokeTorso(ctx, G);
    outlined(ctx, (c) => { c.moveTo(CX - 8, shoulderY - 1); c.quadraticCurveTo(CX, shoulderY + 6, CX + 8, shoulderY - 1); c.lineTo(CX + 9, shoulderY + 3); c.quadraticCurveTo(CX, shoulderY + 10, CX - 9, shoulderY + 3); }, mailL, 1.6);
    if (!back) band(ctx, CX - 4.5, shoulderY + 8, 9, beltY - shoulderY - 8, tunic);
    const skirt = (c) => {
      c.moveTo(CX - beltHalf, beltY + 3); c.lineTo(CX + beltHalf, beltY + 3);
      c.lineTo(CX + L.hp + 2, hipY + 9); c.lineTo(CX - L.hp - 2, hipY + 9);
    };
    outlined(ctx, skirt, mail, 1.9);
    mailRings(ctx, skirt, CX - 40, beltY + 3, CX + 40, hipY + 9, "#3e444b");
    ctx.beginPath(); skirt(ctx); ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = 1.9; ctx.stroke();
    band(ctx, CX - beltHalf - 1, beltY - 1, beltHalf * 2 + 2, 5.5, "#5a3a22");
    if (!back) band(ctx, CX - 3, beltY - 1.8, 6, 7, "#b9c0c6");
  }

  // ------------------------------------------------------------------ 3. STEEL PLATE
  if (a === "plate") {
    const st = "#a3abb3", stD = "#6c747c", stL = "#d3d9dd";
    fillTorso(ctx, G, st, stD);
    ctx.save();
    ctx.beginPath(); G.torsoPath(ctx); ctx.closePath(); ctx.clip();
    if (!back) {
      ctx.strokeStyle = stL; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(CX, shoulderY + 4); ctx.lineTo(CX, beltY); ctx.stroke();
      // Heroic V-chest plate seam
      ctx.strokeStyle = stD; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(CX - L.ch * 0.78, shoulderY + 12); ctx.lineTo(CX, shoulderY + 18); ctx.lineTo(CX + L.ch * 0.78, shoulderY + 12); ctx.stroke();
    }
    ctx.strokeStyle = INK; ctx.lineWidth = 1.1;
    for (const y of [beltY + 6, beltY + 11]) { ctx.beginPath(); ctx.moveTo(CX - 40, y); ctx.lineTo(CX + 40, y); ctx.stroke(); }
    ctx.fillStyle = "#3e444b";
    for (const [dx, dy] of [[-0.7, 6], [0.7, 6], [-0.75, 16], [0.75, 16]]) {
      ctx.beginPath(); ctx.arc(CX + dx * L.ch, shoulderY + dy, 1.1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    restrokeTorso(ctx, G);
    outlined(ctx, (c) => { c.moveTo(CX - 8, shoulderY - 2); c.lineTo(CX + 8, shoulderY - 2); c.lineTo(CX + 6, shoulderY + 4); c.lineTo(CX - 6, shoulderY + 4); }, stL, 1.5);
    for (const side of [-1, 1]) {
      const sx = CX + side * (L.sh - 1);
      outlined(ctx, (c) => {
        c.moveTo(sx - side * 7, shoulderY - 2);
        c.quadraticCurveTo(sx + side * 5, shoulderY - 8, sx + side * 10, shoulderY + 2);
        c.lineTo(sx + side * 8, shoulderY + 9);
        c.quadraticCurveTo(sx, shoulderY + 12, sx - side * 7, shoulderY + 7);
      }, side < 0 ? st : stD, 2.0);
      ctx.strokeStyle = stL; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(sx - side * 4, shoulderY + 1); ctx.quadraticCurveTo(sx + side * 3, shoulderY - 3, sx + side * 7, shoulderY + 2); ctx.stroke();
    }
    band(ctx, CX - beltHalf - 1, beltY - 1, beltHalf * 2 + 2, 5, "#4a3020");
    if (!back) {
      const th = Math.max(4, hipY + 12 - beltY - 4);
      band(ctx, CX - 5, beltY + 4, 10, th, tunic);
      band(ctx, CX - 3, beltY - 2, 6, 7, "#c9a043");
    }
  }

  // ------------------------------------------------------------------ 4. MAGE ROBES
  if (a === "robes") {
    const rb = tunic, rbD = dk(tunic, 0.28), rbL = lt(tunic, 0.2);
    const hem = groundY - 9;
    const skirt = (c) => {
      c.moveTo(CX - L.wa - 1, waistY - 2);
      c.lineTo(CX + L.wa + 1, waistY - 2);
      c.lineTo(CX + L.hp + 8 + sway * 0.6, hem);
      c.quadraticCurveTo(CX + sway * 0.5, hem + 3, CX - L.hp - 8 + sway * 0.6, hem);
    };
    outlined(ctx, skirt, rb, 2.4);
    celShadow(ctx, skirt, rb, CX + L.wa * 0.3);
    ctx.beginPath(); skirt(ctx); ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.strokeStyle = rbD; ctx.lineWidth = 1.3;
    for (const dx of [-0.5, 0.1, 0.55]) {
      ctx.beginPath(); ctx.moveTo(CX + dx * L.wa, waistY + 6); ctx.quadraticCurveTo(CX + dx * L.hp * 1.3, (waistY + hem) / 2, CX + dx * (L.hp + 6) + sway * 0.5, hem - 1); ctx.stroke();
    }
    ctx.strokeStyle = "#c9a043"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(CX - L.hp - 7 + sway * 0.6, hem - 3); ctx.quadraticCurveTo(CX + sway * 0.5, hem, CX + L.hp + 7 + sway * 0.6, hem - 3); ctx.stroke();
    fillTorso(ctx, G, rb, rbD);
    restrokeTorso(ctx, G);
    if (!back) {
      outlined(ctx, (c) => { c.moveTo(CX - 7, shoulderY - 1); c.lineTo(CX, shoulderY + 13); c.lineTo(CX + 7, shoulderY - 1); }, rbL, 1.5);
      ctx.strokeStyle = "#c9a043"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(CX - 7, shoulderY); ctx.lineTo(CX, shoulderY + 13); ctx.lineTo(CX + 7, shoulderY); ctx.stroke();
    } else {
      ctx.strokeStyle = rbD; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(CX, shoulderY + 4); ctx.lineTo(CX, waistY); ctx.stroke();
    }
    band(ctx, CX - beltHalf - 1, beltY - 1, beltHalf * 2 + 2, 5.5, "#c9a043");
    if (!back) band(ctx, CX + 2, beltY + 4, 3.5, 14, dk("#c9a043", 0.2));
  }

  // ------------------------------------------------------------------ 5. ROGUE HOOD & CLOAK
  if (a === "rogue") {
    const cl = dk(tunic, 0.3), clD = dk(tunic, 0.48);
    if (back) {
      const hem = groundY - 16;
      const cloak = (c) => {
        c.moveTo(CX - L.sh - 1, shoulderY + 1);
        c.quadraticCurveTo(CX - L.sh - 6 + sway * 0.6, (shoulderY + hem) / 2, CX - L.hp - 8 + sway, hem);
        c.quadraticCurveTo(CX + sway, hem + 4, CX + L.hp + 8 + sway, hem);
        c.quadraticCurveTo(CX + L.sh + 6 + sway * 0.6, (shoulderY + hem) / 2, CX + L.sh + 1, shoulderY + 1);
        c.quadraticCurveTo(CX, shoulderY - 3, CX - L.sh - 1, shoulderY + 1);
      };
      outlined(ctx, cloak, cl, 2.4);
      celShadow(ctx, cloak, cl, CX + L.sh * 0.3);
      ctx.beginPath(); cloak(ctx); ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.strokeStyle = clD; ctx.lineWidth = 1.4;
      for (const dx of [-0.45, 0.05, 0.5]) {
        ctx.beginPath(); ctx.moveTo(CX + dx * L.sh, shoulderY + 8); ctx.quadraticCurveTo(CX + dx * L.sh * 1.3 + sway * 0.5, (shoulderY + hem) / 2, CX + dx * (L.hp + 6) + sway, hem - 1); ctx.stroke();
      }
    } else {
      const vest = "#4a3326";
      ctx.save();
      ctx.beginPath(); G.torsoPath(ctx); ctx.closePath(); ctx.clip();
      ctx.fillStyle = "#2f2a2c"; ctx.fillRect(CX - 60, shoulderY - 10, 120, torsoBot - shoulderY + 20);
      ctx.fillStyle = vest; ctx.fillRect(CX - 60, shoulderY + 3, 120, torsoBot - shoulderY + 10);
      ctx.fillStyle = dk(vest, 0.3); ctx.fillRect(CX + L.ch * 0.35, shoulderY + 3, 60, torsoBot - shoulderY + 10);
      ctx.fillStyle = cl;
      ctx.fillRect(CX - 60, shoulderY - 10, 60 - L.ch * 0.62, torsoBot - shoulderY + 20);
      ctx.fillRect(CX + L.ch * 0.62, shoulderY - 10, 60, torsoBot - shoulderY + 20);
      ctx.restore();
      restrokeTorso(ctx, G);
      ctx.strokeStyle = "#2a1c12"; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(CX - L.ch * 0.55, shoulderY + 4); ctx.lineTo(CX + L.wa * 0.5, beltY); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(CX + L.ch * 0.55, shoulderY + 4); ctx.lineTo(CX - L.wa * 0.5, beltY); ctx.stroke();
      band(ctx, CX - beltHalf - 1, beltY - 1, beltHalf * 2 + 2, 5.5, "#3a2719");
      band(ctx, CX - 2.5, beltY - 1.6, 5, 6.6, "#b9a06a");
    }
  }

  // ------------------------------------------------------------------ 6. GENTLEMAN REPORTER (Clark Kent TAS)
  if (a === "reporter") {
    const suit = "#2e3c54", suitD = "#1d2738", suitL = "#4a5f82";
    const vestCol = "#253145", tieCol = tunic;
    fillTorso(ctx, G, suit, suitD);
    if (!back) {
      // Crisp tailored three-piece suit front: waistcoat, white shirt V, loosened tie, sharp notched lapels
      ctx.save();
      ctx.beginPath(); G.torsoPath(ctx); ctx.closePath(); ctx.clip();
      // Waistcoat V
      ctx.fillStyle = vestCol;
      ctx.beginPath();
      ctx.moveTo(CX - 8.5, shoulderY + 2);
      ctx.lineTo(CX + 8.5, shoulderY + 2);
      ctx.lineTo(CX + 5.5, torsoBot);
      ctx.lineTo(CX - 5.5, torsoBot);
      ctx.closePath();
      ctx.fill();
      // Crisp white dress shirt V
      ctx.fillStyle = "#f4f2ec";
      ctx.beginPath();
      ctx.moveTo(CX - 6.8, shoulderY - 1);
      ctx.lineTo(CX + 6.8, shoulderY - 1);
      ctx.lineTo(CX, shoulderY + 17);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      restrokeTorso(ctx, G);
      // Loosened tie in cfg.tunic
      outlined(ctx, (c) => {
        c.moveTo(CX - 1.9, shoulderY + 2);
        c.lineTo(CX + 1.9, shoulderY + 2);
        c.lineTo(CX + 1.4, shoulderY + 5.5);
        c.lineTo(CX - 1.4, shoulderY + 5.5);
      }, tieCol, 1.15);
      outlined(ctx, (c) => {
        c.moveTo(CX - 1.3, shoulderY + 5.5);
        c.lineTo(CX + 1.3, shoulderY + 5.5);
        c.lineTo(CX + 2.4, waistY - 1);
        c.lineTo(CX + 0.3, waistY + 3.5);
        c.lineTo(CX - 2.1, waistY - 1);
      }, tieCol, 1.25);
      // Sharp Bruce Timm notched suit lapels
      for (const side of [-1, 1]) {
        outlined(ctx, (c) => {
          c.moveTo(CX + side * 6.5, shoulderY - 1);
          c.lineTo(CX + side * (L.ch * 0.62), shoulderY + 6);
          c.lineTo(CX + side * (L.ch * 0.44), shoulderY + 10);
          c.lineTo(CX + side * (L.ch * 0.56), shoulderY + 12.5);
          c.lineTo(CX + side * 4.5, waistY + 4);
          c.lineTo(CX + side * 2.5, waistY + 2);
        }, side < 0 ? suitL : suit, 1.55);
      }
      // Tailored suit jacket hem + crisp pocket square
      outlined(ctx, (c) => {
        c.moveTo(CX - L.hp - 1, torsoBot - 1);
        c.lineTo(CX - 2, torsoBot - 1);
        c.lineTo(CX - 3, hipY + 9);
        c.lineTo(CX - L.hp - 2, hipY + 8);
      }, suit, 1.9);
      outlined(ctx, (c) => {
        c.moveTo(CX + 2, torsoBot - 1);
        c.lineTo(CX + L.hp + 1, torsoBot - 1);
        c.lineTo(CX + L.hp + 2, hipY + 8);
        c.lineTo(CX + 3, hipY + 9);
      }, suitD, 1.9);
      // Pocket square & brass waistcoat buttons
      ctx.fillStyle = "#f4f2ec";
      ctx.fillRect(CX + L.ch * 0.44, shoulderY + 14.5, 4.5, 2.2);
      ctx.fillStyle = "#d4af4c";
      for (const by of [waistY + 1, waistY + 6, waistY + 11]) {
        ctx.beginPath(); ctx.arc(CX, by, 1.15, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      restrokeTorso(ctx, G);
      // Tailored jacket back skirt + center vent seam + shoulder yoke
      outlined(ctx, (c) => {
        c.moveTo(CX - L.hp - 1, torsoBot - 2);
        c.lineTo(CX + L.hp + 1, torsoBot - 2);
        c.lineTo(CX + L.hp + 2, hipY + 9);
        c.lineTo(CX - L.hp - 2, hipY + 9);
      }, suit, 2.0);
      celShadow(ctx, (c) => {
        c.moveTo(CX - L.hp - 1, torsoBot - 2);
        c.lineTo(CX + L.hp + 1, torsoBot - 2);
        c.lineTo(CX + L.hp + 2, hipY + 9);
        c.lineTo(CX - L.hp - 2, hipY + 9);
      }, suit, CX + L.hp * 0.3);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(CX, shoulderY + 3); ctx.lineTo(CX, hipY + 9); ctx.stroke();
      ctx.strokeStyle = suitL; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(CX - L.sh + 4, shoulderY + 2); ctx.lineTo(CX - 2, shoulderY + 1); ctx.stroke();
    }
  }

  // ------------------------------------------------------------------ 7. NOBLE BILLIONAIRE (Bruce Wayne TAS)
  if (a === "billionaire") {
    const ct = "#21232d", ctD = "#14161e", ctL = "#3b4052";
    const hem = groundY - 22;
    if (back) {
      // Dramatic full tailored long coat sweeping past the knees with swaying vent
      const backCoat = (c) => {
        c.moveTo(CX - L.sh + 1, shoulderY);
        c.quadraticCurveTo(CX, shoulderY - 3, CX + L.sh - 1, shoulderY);
        c.lineTo(CX + L.wa + 3, waistY);
        c.quadraticCurveTo(CX + L.hp + 8 + sway * 0.5, (waistY + hem) * 0.55, CX + L.hp + 9 + sway, hem);
        c.lineTo(CX + 2 + sway, hem);
        c.lineTo(CX + sway * 0.3, hipY + 6);
        c.lineTo(CX - 2 + sway, hem);
        c.lineTo(CX - L.hp - 9 + sway, hem);
        c.quadraticCurveTo(CX - L.hp - 8 + sway * 0.5, (waistY + hem) * 0.55, CX - L.wa - 3, waistY);
      };
      outlined(ctx, backCoat, ct, 2.5);
      celShadow(ctx, backCoat, ct, CX + L.ch * 0.28);
      ctx.beginPath(); backCoat(ctx); ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
      // High upturned collar from behind
      outlined(ctx, (c) => {
        c.moveTo(CX - 10, shoulderY + 2);
        c.lineTo(CX - 12, shoulderY - 7);
        c.quadraticCurveTo(CX, shoulderY - 9, CX + 12, shoulderY - 7);
        c.lineTo(CX + 10, shoulderY + 2);
      }, ctL, 1.9);
      // Back belt strap & cloth fold lines
      band(ctx, CX - L.wa - 1, waistY + 2, (L.wa + 1) * 2, 4.2, ctL);
      ctx.strokeStyle = ctD; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(CX - L.hp * 0.5, waistY + 9); ctx.lineTo(CX - L.hp - 4 + sway, hem - 3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(CX + L.hp * 0.5, waistY + 9); ctx.lineTo(CX + L.hp + 4 + sway, hem - 3); ctx.stroke();
    } else {
      // Front: dramatic upturned high collar, crisp double-breasted long coat, subtle tunic/gold pocket square
      fillTorso(ctx, G, ct, ctD);
      restrokeTorso(ctx, G);
      // Flowing split coat panels framing the legs
      for (const side of [-1, 1]) {
        const panel = (c) => {
          c.moveTo(CX + side * 3.5, waistY + 3);
          c.lineTo(CX + side * (L.hp + 2), torsoBot - 2);
          c.quadraticCurveTo(CX + side * (L.hp + 7) + sway * 0.5, (torsoBot + hem) * 0.55, CX + side * (L.hp + 8) + sway, hem);
          c.lineTo(CX + side * 5 + sway, hem - 2);
          c.quadraticCurveTo(CX + side * 4 + sway * 0.4, (waistY + hem) * 0.55, CX + side * 3.5, waistY + 3);
        };
        outlined(ctx, panel, side < 0 ? ct : ctD, 2.2);
      }
      // Crisp shirt & dark cravat/tie peek at collar
      outlined(ctx, (c) => {
        c.moveTo(CX - 5.5, shoulderY - 1);
        c.lineTo(CX + 5.5, shoulderY - 1);
        c.lineTo(CX, shoulderY + 13);
      }, "#dce0e8", 1.3);
      outlined(ctx, (c) => {
        c.moveTo(CX - 1.5, shoulderY + 1);
        c.lineTo(CX + 1.5, shoulderY + 1);
        c.lineTo(CX + 1.8, shoulderY + 10);
        c.lineTo(CX, shoulderY + 12.5);
        c.lineTo(CX - 1.8, shoulderY + 10);
      }, tunic, 1.1);
      // Dramatic Batman-TAS high upturned collar + wide lapels
      for (const side of [-1, 1]) {
        outlined(ctx, (c) => {
          c.moveTo(CX + side * 5.5, shoulderY - 1);
          c.lineTo(CX + side * 12, shoulderY - 7.5);
          c.lineTo(CX + side * (L.ch * 0.66), shoulderY + 7);
          c.lineTo(CX + side * 4.2, waistY + 4);
        }, side < 0 ? ctL : ct, 1.75);
      }
      // Double-breasted gold-trimmed buttons + pocket square
      ctx.fillStyle = "#c9a854";
      for (const by of [shoulderY + 16, waistY - 1, waistY + 5]) {
        ctx.beginPath(); ctx.arc(CX - 4.2, by, 1.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(CX + 4.2, by, 1.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = tunic;
      ctx.fillRect(CX + L.ch * 0.45, shoulderY + 13, 4.5, 2.2);
    }
  }

  // ------------------------------------------------------------------ 8. CAJUN-ROGUE DUSTER (Gambit TAS)
  if (a === "duster") {
    const coat = "#7b5336", coatD = "#4f3421", coatL = "#a1724e";
    const armCol = tunic, armD = dk(tunic, 0.28);
    const hem = groundY - 15;
    if (back) {
      // Full flowing trench duster from behind with shoulder storm-flap & deep swaying vent
      const backDuster = (c) => {
        c.moveTo(CX - L.sh + 1, shoulderY);
        c.quadraticCurveTo(CX, shoulderY - 3, CX + L.sh - 1, shoulderY);
        c.lineTo(CX + L.wa + 4, waistY);
        c.quadraticCurveTo(CX + L.hp + 11 + sway * 0.6, (waistY + hem) * 0.55, CX + L.hp + 12 + sway, hem);
        c.lineTo(CX + 3 + sway, hem);
        c.lineTo(CX + sway * 0.3, hipY + 8);
        c.lineTo(CX - 3 + sway, hem);
        c.lineTo(CX - L.hp - 12 + sway, hem);
        c.quadraticCurveTo(CX - L.hp - 11 + sway * 0.6, (waistY + hem) * 0.55, CX - L.wa - 4, waistY);
      };
      outlined(ctx, backDuster, coat, 2.5);
      celShadow(ctx, backDuster, coat, CX + L.ch * 0.28);
      ctx.beginPath(); backDuster(ctx); ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
      // Trench storm-flap yoke across upper back
      outlined(ctx, (c) => {
        c.moveTo(CX - L.sh + 2, shoulderY + 1);
        c.lineTo(CX + L.sh - 2, shoulderY + 1);
        c.lineTo(CX + L.ch - 1, shoulderY + 14);
        c.quadraticCurveTo(CX, shoulderY + 17, CX - L.ch + 1, shoulderY + 14);
      }, coatL, 1.8);
      band(ctx, CX - L.wa - 2, waistY + 2, (L.wa + 2) * 2, 4.5, "#422b1b");
    } else {
      // Front: sleek segmented light armor (tunic) under an open flowing duster trench coat!
      fillTorso(ctx, G, armCol, armD);
      ctx.save();
      ctx.beginPath(); G.torsoPath(ctx); ctx.closePath(); ctx.clip();
      // Segmented chest armor ribs (Gambit-vibe)
      ctx.strokeStyle = dk(armCol, 0.45); ctx.lineWidth = 1.4;
      for (const dy of [10, 17, 24]) {
        ctx.beginPath(); ctx.moveTo(CX - L.ch * 0.52, shoulderY + dy); ctx.lineTo(CX + L.ch * 0.52, shoulderY + dy); ctx.stroke();
      }
      ctx.restore();
      restrokeTorso(ctx, G);
      // Open flowing duster panels on left & right sides
      for (const side of [-1, 1]) {
        const lapelPanel = (c) => {
          c.moveTo(CX + side * (L.ch * 0.44), shoulderY - 1);
          c.lineTo(CX + side * (L.sh + 1), shoulderY + 1);
          c.lineTo(CX + side * (L.wa + 3), waistY + 2);
          c.quadraticCurveTo(CX + side * (L.hp + 10) + sway * 0.5, (waistY + hem) * 0.55, CX + side * (L.hp + 12) + sway, hem);
          c.lineTo(CX + side * (L.hp * 0.55) + sway, hem - 3);
          c.quadraticCurveTo(CX + side * (L.wa * 0.72) + sway * 0.3, (waistY + hem) * 0.55, CX + side * (L.wa * 0.58), waistY + 2);
          c.lineTo(CX + side * (L.ch * 0.42), shoulderY + 12);
        };
        outlined(ctx, lapelPanel, side < 0 ? coat : coatD, 2.2);
        // Popped trench collar
        outlined(ctx, (c) => {
          c.moveTo(CX + side * (L.ch * 0.42), shoulderY);
          c.lineTo(CX + side * 12, shoulderY - 6);
          c.lineTo(CX + side * (L.ch * 0.78), shoulderY + 9);
          c.lineTo(CX + side * (L.ch * 0.42), shoulderY + 13);
        }, side < 0 ? coatL : coat, 1.6);
      }
      band(ctx, CX - beltHalf - 1, beltY - 1, beltHalf * 2 + 2, 5.5, "#3d2a1c");
      band(ctx, CX - 3.5, beltY - 1.8, 7, 7, "#c99b44");
    }
  }

  // ------------------------------------------------------------------ 9. VISOR CAPTAIN (Cyclops TAS)
  if (a === "visor") {
    const suit = "#1f3a6d", suitD = "#14274c", gold = "#d4a638", accent = tunic;
    fillTorso(ctx, G, suit, suitD);
    ctx.save();
    ctx.beginPath(); G.torsoPath(ctx); ctx.closePath(); ctx.clip();
    // Bold 90s color-block chest panel in cfg.tunic
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(CX - L.sh, shoulderY + 3);
    ctx.lineTo(CX + L.sh, shoulderY + 3);
    ctx.lineTo(CX + L.ch * 0.65, shoulderY + 17);
    ctx.lineTo(CX, shoulderY + 21);
    ctx.lineTo(CX - L.ch * 0.65, shoulderY + 17);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = dk(accent, 0.28);
    ctx.fillRect(CX + L.ch * 0.32, shoulderY + 3, 60, 20);
    ctx.restore();
    restrokeTorso(ctx, G);
    // Athletic tactical shoulder-to-waist harness strap + utility belt
    outlined(ctx, (c) => {
      c.moveTo(CX - L.sh + 5, shoulderY + 1);
      c.lineTo(CX - L.sh + 10, shoulderY + 1);
      c.lineTo(CX + L.wa * 0.72, beltY + 1);
      c.lineTo(CX + L.wa * 0.36, beltY + 1);
    }, gold, 1.5);
    band(ctx, CX - beltHalf - 1, beltY - 1.5, beltHalf * 2 + 2, 6, gold);
    if (!back) {
      band(ctx, CX - 4, beltY - 2.4, 8, 7.8, "#b5222a");
      // Chest harness pouch
      band(ctx, CX - L.ch * 0.32, shoulderY + 12, 5.5, 4.5, "#8f6a1c");
    }
  }

  // ------------------------------------------------------------------ 10. SCHOLAR CASUAL (Peter Parker TAS)
  if (a === "scholar") {
    const vest = tunic, vestD = dk(tunic, 0.28), shirt = "#f0e8d4";
    fillTorso(ctx, G, vest, vestD);
    if (!back) {
      // Crisp collared shirt V-neck peeking out of knit vest
      outlined(ctx, (c) => {
        c.moveTo(CX - 7.5, shoulderY - 1);
        c.lineTo(CX + 7.5, shoulderY - 1);
        c.lineTo(CX, shoulderY + 14);
      }, shirt, 1.6);
      // Shirt collar points
      for (const side of [-1, 1]) {
        outlined(ctx, (c) => {
          c.moveTo(CX + side * 4.5, shoulderY - 1);
          c.lineTo(CX + side * 9, shoulderY + 2);
          c.lineTo(CX + side * 5.2, shoulderY + 7);
        }, shirt, 1.3);
      }
      restrokeTorso(ctx, G);
      // Ribbed vest hem + leather satchel crossbody strap
      band(ctx, CX - beltHalf, torsoBot - 4, beltHalf * 2, 4, vestD);
      outlined(ctx, (c) => {
        c.moveTo(CX + L.sh - 9, shoulderY + 1);
        c.lineTo(CX + L.sh - 5, shoulderY + 1);
        c.lineTo(CX - L.hp + 5, torsoBot + 1);
        c.lineTo(CX - L.hp + 1, torsoBot + 1);
      }, "#6b4223", 1.4);
    } else {
      restrokeTorso(ctx, G);
      // Crossbody leather satchel on back
      outlined(ctx, (c) => {
        c.moveTo(CX - L.sh + 5, shoulderY + 1);
        c.lineTo(CX - L.sh + 9, shoulderY + 1);
        c.lineTo(CX + L.hp - 3, torsoBot);
        c.lineTo(CX + L.hp - 7, torsoBot);
      }, "#6b4223", 1.4);
      const sw = Math.min(20, L.ch * 1.15);
      outlined(ctx, (c) => { c.rect(CX - sw / 2 + 2, waistY - 2, sw, 17); }, "#7c4d29", 1.9);
      ctx.fillStyle = "#9c6638"; ctx.fillRect(CX - sw / 2 + 3, waistY - 1, sw - 2, 6.5);
      ctx.fillStyle = "#c8a258"; ctx.fillRect(CX + 0.5, waistY + 4, 3, 3.5);
    }
    band(ctx, CX - beltHalf - 1, beltY - 1, beltHalf * 2 + 2, 4.8, "#4a2e1b");
    if (!back) band(ctx, CX - 2.6, beltY - 1.4, 5.2, 5.8, "#c8a258");
  }

  // ------------------------------------------------------------------ 12. DENIM WANDERER (open light denim shirt over navy tee, cord necklace)
  if (a === "denim") {
    const denim = "#9dbad6", denimD = "#7a9cbd", denimL = "#c3d7ea", seam = "#e8eef4";
    const tee = "#2b3766", teeD = "#1f294d";
    fillTorso(ctx, G, denim, denimD);
    if (!back) {
      // Navy crew-neck tee visible in the open shirt
      const openTop = 6.2, openBot = 4.4;
      ctx.save();
      ctx.beginPath(); G.torsoPath(ctx); ctx.closePath(); ctx.clip();
      ctx.fillStyle = tee;
      ctx.beginPath();
      ctx.moveTo(CX - openTop, shoulderY - 2);
      ctx.lineTo(CX + openTop, shoulderY - 2);
      ctx.lineTo(CX + openBot, torsoBot + 2);
      ctx.lineTo(CX - openBot, torsoBot + 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = teeD; ctx.fillRect(CX + 1.5, shoulderY - 2, 8, torsoBot - shoulderY + 6);
      // tee crew collar
      ctx.strokeStyle = "#3d4a80"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(CX - 4.2, shoulderY + 0.5); ctx.quadraticCurveTo(CX, shoulderY + 4.2, CX + 4.2, shoulderY + 0.5); ctx.stroke();
      ctx.restore();
      // Dark cord necklace with a small pendant
      ctx.strokeStyle = "#2a211c"; ctx.lineWidth = 1.0;
      ctx.beginPath(); ctx.moveTo(CX - 4.4, shoulderY - 0.5); ctx.quadraticCurveTo(CX - 3.2, shoulderY + 9, CX, shoulderY + 11.5); ctx.quadraticCurveTo(CX + 3.2, shoulderY + 9, CX + 4.4, shoulderY - 0.5); ctx.stroke();
      ctx.fillStyle = "#b5433a"; ctx.beginPath(); ctx.ellipse(CX, shoulderY + 13, 1.2, 1.7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 0.6; ctx.stroke();
      ctx.fillStyle = "#3f7f8c"; ctx.beginPath(); ctx.arc(CX + 1.8, shoulderY + 11.6, 0.9, 0, Math.PI * 2); ctx.fill();
      // Shirt fronts: collar points and placket edges with buttons
      for (const side of [-1, 1]) {
        outlined(ctx, (c) => {
          c.moveTo(CX + side * 4.2, shoulderY - 1.2);
          c.lineTo(CX + side * 10.5, shoulderY + 1.2);
          c.lineTo(CX + side * 6.4, shoulderY + 7.2);
        }, denimL, 1.2);
        ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(CX + side * 6.4, shoulderY + 7.2);
        ctx.lineTo(CX + side * openBot, torsoBot + 1);
        ctx.stroke();
        ctx.strokeStyle = seam; ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(CX + side * 7.6, shoulderY + 8.5);
        ctx.lineTo(CX + side * (openBot + 1.2), torsoBot);
        ctx.stroke();
      }
      // Chest pockets with flaps
      for (const side of [-1, 1]) {
        const px = CX + side * (L.ch * 0.62) - 3.4;
        const py = shoulderY + 12;
        ctx.fillStyle = side < 0 ? denim : denimD; ctx.fillRect(px, py, 6.8, 7);
        ctx.strokeStyle = INK; ctx.lineWidth = 0.9; ctx.strokeRect(px, py, 6.8, 7);
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 3.4, py + 2.4); ctx.lineTo(px + 6.8, py); ctx.stroke();
      }
      // Buttons on the wearer's left placket
      ctx.fillStyle = "#f1eee6";
      for (let i = 0; i < 3; i++) {
        const t = i / 3;
        ctx.beginPath(); ctx.arc(CX - 6.2 + t * 1.6, shoulderY + 12 + i * 8, 0.8, 0, Math.PI * 2); ctx.fill();
      }
      restrokeTorso(ctx, G);
    } else {
      // Back: denim yoke seam and center pleat
      ctx.save();
      ctx.beginPath(); G.torsoPath(ctx); ctx.closePath(); ctx.clip();
      ctx.strokeStyle = seam; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(CX - L.sh + 2, shoulderY + 8); ctx.quadraticCurveTo(CX, shoulderY + 11, CX + L.sh - 2, shoulderY + 8); ctx.stroke();
      ctx.strokeStyle = denimD; ctx.lineWidth = 1.0;
      ctx.beginPath(); ctx.moveTo(CX, shoulderY + 9.5); ctx.lineTo(CX, torsoBot); ctx.stroke();
      ctx.strokeStyle = "#2a211c"; ctx.lineWidth = 1.0;
      ctx.beginPath(); ctx.moveTo(CX - 4.4, shoulderY - 0.5); ctx.quadraticCurveTo(CX, shoulderY + 2.2, CX + 4.4, shoulderY - 0.5); ctx.stroke();
      ctx.restore();
      restrokeTorso(ctx, G);
      // back collar
      outlined(ctx, (c) => {
        c.moveTo(CX - 7, shoulderY - 1.5);
        c.lineTo(CX + 7, shoulderY - 1.5);
        c.lineTo(CX + 5.5, shoulderY + 3.2);
        c.lineTo(CX - 5.5, shoulderY + 3.2);
      }, denimL, 1.2);
    }
    band(ctx, CX - beltHalf - 1, beltY - 1, beltHalf * 2 + 2, 4.4, "#4a3222");
    if (!back) band(ctx, CX - 2.4, beltY - 1.2, 4.8, 4.8, "#b9b2a4");
  }

  // ------------------------------------------------------------------ 11. CAPED PALADIN (Heroic original, no emblem)
  if (a === "paladin") {
    const suit = tunic, suitD = dk(tunic, 0.28), suitL = lt(tunic, 0.22);
    fillTorso(ctx, G, suit, suitD);
    ctx.save();
    ctx.beginPath(); G.torsoPath(ctx); ctx.closePath(); ctx.clip();
    if (!back) {
      // Clean heroic pectoral cel-line & shoulder trim (no emblem/logo)
      ctx.strokeStyle = suitL; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(CX - L.ch * 0.72, shoulderY + 12); ctx.quadraticCurveTo(CX, shoulderY + 17, CX + L.ch * 0.72, shoulderY + 12); ctx.stroke();
    }
    ctx.restore();
    restrokeTorso(ctx, G);
    // Gold cape clasps at shoulders + crimson cape mantle band
    for (const side of [-1, 1]) {
      outlined(ctx, (c) => { c.arc(CX + side * (L.sh - 7), shoulderY + 3, 3.3, 0, Math.PI * 2); }, "#e6bd4e", 1.5);
    }
    band(ctx, CX - beltHalf - 1, beltY - 1.5, beltHalf * 2 + 2, 6, "#d9a932");
    if (!back) band(ctx, CX - 4, beltY - 2.2, 8, 7.5, "#e6bd4e");
  }

  ctx.restore();
}

export function paintArmorArms(ctx, O, arms, armR) {
  const a = O.armor;
  if (!a) return;
  for (const m of arms) {
    const { ex, ey, hx, hy, sx, sy } = m;
    if (a === "chain" || a === "plate") {
      const col = a === "chain" ? "#8d949c" : "#a3abb3";
      capsule(ctx, sx, sy, sx + (ex - sx) * 0.55, sy + (ey - sy) * 0.55, armR * 1.2, armR * 1.05, col);
      capsule(ctx, ex + (hx - ex) * 0.1, ey + (hy - ey) * 0.1, ex + (hx - ex) * 0.7, ey + (hy - ey) * 0.7, armR * 0.95, armR * 0.85, a === "chain" ? "#7d848c" : "#8f979f");
    } else if (a === "robes") {
      capsule(ctx, ex, ey, hx - (hx - ex) * 0.25, hy - (hy - ey) * 0.25, armR * 1.25, armR * 1.45, O.jacket);
    } else if (a === "rogue") {
      capsule(ctx, ex + (hx - ex) * 0.1, ey + (hy - ey) * 0.1, ex + (hx - ex) * 0.62, ey + (hy - ey) * 0.62, armR * 0.95, armR * 0.85, "#4a3326");
    } else if (a === "leather") {
      capsule(ctx, ex + (hx - ex) * 0.12, ey + (hy - ey) * 0.12, ex + (hx - ex) * 0.6, ey + (hy - ey) * 0.6, armR * 0.95, armR * 0.85, "#6b4526");
    } else if (a === "scholar") {
      // Crisp rolled-up shirt cuff at the elbow
      capsule(ctx, sx + (ex - sx) * 0.72, sy + (ey - sy) * 0.72, ex + (hx - ex) * 0.14, ey + (hy - ey) * 0.14, armR * 1.06, armR * 1.02, "#f0e8d4", 1.6);
    } else if (a === "visor") {
      // Gold cuffed tactical gauntlet
      capsule(ctx, ex + (hx - ex) * 0.42, ey + (hy - ey) * 0.42, hx - (hx - ex) * 0.1, hy - (hy - ey) * 0.1, armR * 0.96, armR * 0.84, "#c99a2e", 1.7);
    } else if (a === "paladin") {
      // Crimson cuffed hero gauntlet
      capsule(ctx, ex + (hx - ex) * 0.45, ey + (hy - ey) * 0.45, hx - (hx - ex) * 0.1, hy - (hy - ey) * 0.1, armR * 0.95, armR * 0.84, "#9f2828", 1.7);
    } else if (a === "reporter" || a === "billionaire") {
      // Crisp white dress shirt cuff peeking at wrist
      capsule(ctx, ex + (hx - ex) * 0.78, ey + (hy - ey) * 0.78, hx - (hx - ex) * 0.08, hy - (hy - ey) * 0.08, armR * 0.84, armR * 0.8, "#f4f2ec", 1.4);
    } else if (a === "denim") {
      // Rolled denim cuff at the forearm
      capsule(ctx, ex + (hx - ex) * 0.55, ey + (hy - ey) * 0.55, ex + (hx - ex) * 0.78, ey + (hy - ey) * 0.78, armR * 1.0, armR * 0.96, "#c3d7ea", 1.4);
    } else if (a === "duster") {
      // Cuffed trench sleeve strap
      capsule(ctx, ex + (hx - ex) * 0.65, ey + (hy - ey) * 0.65, hx - (hx - ex) * 0.12, hy - (hy - ey) * 0.12, armR * 0.92, armR * 0.86, "#523522", 1.5);
    }
  }
}
