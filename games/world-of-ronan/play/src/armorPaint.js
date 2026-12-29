// A World of Ronan — starter armor looks for the hero: leather jerkin, chainmail, steel plate,
// mage robes, and rogue hood & cloak. Matte, inked 90s cel style.

const INK = "#16110d";

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(hex, target, t) {
  const c = rgb(hex).map((v, i) => Math.round(v + (target[i] - v) * t));
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("").replace(/6{3}/g, "656");
}
const dk = (hex, t = 0.25) => mix(hex, [22, 17, 13], t);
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
  ctx.fillStyle = dk(color, 0.26);
  ctx.fillRect(xFrom, -50, 300, 400);
  ctx.restore();
}

function capsule(ctx, x0, y0, x1, y1, r0, r1, fill) {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  ctx.beginPath();
  ctx.moveTo(x0 + nx * r0, y0 + ny * r0);
  ctx.lineTo(x1 + nx * r1, y1 + ny * r1);
  ctx.arc(x1, y1, r1, Math.atan2(ny, nx), Math.atan2(-ny, -nx));
  ctx.lineTo(x0 - nx * r0, y0 - ny * r0);
  ctx.arc(x0, y0, r0, Math.atan2(-ny, -nx), Math.atan2(ny, nx));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.lineJoin = "round"; ctx.stroke();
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
  ctx.fillStyle = shadow; ctx.fillRect(G.CX + G.L.ch * 0.35, G.shoulderY - 10, 60, G.torsoBot - G.shoulderY + 20);
  ctx.restore();
}
function restrokeTorso(ctx, G) {
  ctx.beginPath(); G.torsoPath(ctx); ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
}
function band(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.strokeRect(x, y, w, h);
}

export function paintArmorBody(ctx, cfg, L, O, G) {
  const a = O.armor;
  if (!a) return;
  G.L = L;
  const { CX, back, shoulderY, torsoBot, waistY, beltY, hipY, belly } = G;
  const tunic = cfg.tunic;
  const beltHalf = L.wa + belly * 0.8 + 1;
  ctx.save();
  ctx.lineJoin = "round"; ctx.lineCap = "round";

  if (a === "leather") {
    const lea = mix(tunic, [124, 80, 44], 0.64);
    const leaD = dk(lea, 0.3);
    fillTorso(ctx, G, lea, dk(lea, 0.26));
    ctx.save();
    ctx.beginPath(); G.torsoPath(ctx); ctx.closePath(); ctx.clip();
    ctx.strokeStyle = leaD; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(CX - L.wa * 0.62, shoulderY + 4); ctx.quadraticCurveTo(CX - L.wa * 0.8, waistY, CX - L.hp * 0.7, torsoBot); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(CX + L.wa * 0.62, shoulderY + 4); ctx.quadraticCurveTo(CX + L.wa * 0.8, waistY, CX + L.hp * 0.7, torsoBot); ctx.stroke();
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
      }, side < 0 ? lt(lea, 0.08) : dk(lea, 0.12), 1.8);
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
    outlined(ctx, skirt, mail, 1.8);
    mailRings(ctx, skirt, CX - 40, beltY + 3, CX + 40, hipY + 9, "#3e444b");
    ctx.beginPath(); skirt(ctx); ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
    band(ctx, CX - beltHalf - 1, beltY - 1, beltHalf * 2 + 2, 5.5, "#5a3a22");
    if (!back) band(ctx, CX - 3, beltY - 1.8, 6, 7, "#b9c0c6");
  }

  if (a === "plate") {
    const st = "#a3abb3", stD = "#6c747c", stL = "#d3d9dd";
    fillTorso(ctx, G, st, stD);
    ctx.save();
    ctx.beginPath(); G.torsoPath(ctx); ctx.closePath(); ctx.clip();
    if (!back) { ctx.strokeStyle = stL; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(CX, shoulderY + 4); ctx.lineTo(CX, beltY); ctx.stroke(); }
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
      }, side < 0 ? st : stD, 1.9);
      ctx.strokeStyle = stL; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(sx - side * 4, shoulderY + 1); ctx.quadraticCurveTo(sx + side * 3, shoulderY - 3, sx + side * 7, shoulderY + 2); ctx.stroke();
    }
    band(ctx, CX - beltHalf - 1, beltY - 1, beltHalf * 2 + 2, 5, "#4a3020");
    if (!back) {
      const th = Math.max(4, hipY + 12 - beltY - 4);
      band(ctx, CX - 5, beltY + 4, 10, th, tunic);
      band(ctx, CX - 3, beltY - 2, 6, 7, "#c9a043");
    }
  }

  if (a === "robes") {
    const rb = tunic, rbD = dk(tunic, 0.28), rbL = lt(tunic, 0.2);
    const hem = G.groundY - 9;
    const skirt = (c) => {
      c.moveTo(CX - L.wa - 1, waistY - 2);
      c.lineTo(CX + L.wa + 1, waistY - 2);
      c.lineTo(CX + L.hp + 7, hem);
      c.quadraticCurveTo(CX, hem + 3, CX - L.hp - 7, hem);
    };
    outlined(ctx, skirt, rb, 2.2);
    celShadow(ctx, skirt, rb, CX + L.wa * 0.3);
    ctx.beginPath(); skirt(ctx); ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.strokeStyle = rbD; ctx.lineWidth = 1.2;
    for (const dx of [-0.5, 0.1, 0.55]) {
      ctx.beginPath(); ctx.moveTo(CX + dx * L.wa, waistY + 6); ctx.quadraticCurveTo(CX + dx * L.hp * 1.3, (waistY + hem) / 2, CX + dx * (L.hp + 6), hem - 1); ctx.stroke();
    }
    ctx.strokeStyle = "#c9a043"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(CX - L.hp - 6, hem - 3); ctx.quadraticCurveTo(CX, hem, CX + L.hp + 6, hem - 3); ctx.stroke();
    fillTorso(ctx, G, rb, rbD);
    restrokeTorso(ctx, G);
    if (!back) {
      outlined(ctx, (c) => { c.moveTo(CX - 7, shoulderY - 1); c.lineTo(CX, shoulderY + 13); c.lineTo(CX + 7, shoulderY - 1); }, rbL, 1.5);
      ctx.strokeStyle = "#c9a043"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(CX - 7, shoulderY); ctx.lineTo(CX, shoulderY + 13); ctx.lineTo(CX + 7, shoulderY); ctx.stroke();
    } else {
      ctx.strokeStyle = rbD; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(CX, shoulderY + 4); ctx.lineTo(CX, waistY); ctx.stroke();
    }
    band(ctx, CX - beltHalf - 1, beltY - 1, beltHalf * 2 + 2, 5.5, "#c9a043");
    if (!back) band(ctx, CX + 2, beltY + 4, 3.5, 12, dk("#c9a043", 0.2));
  }

  if (a === "rogue") {
    const cl = dk(tunic, 0.3), clD = dk(tunic, 0.48);
    if (back) {
      const hem = G.groundY - 16;
      const cloak = (c) => {
        c.moveTo(CX - L.sh - 1, shoulderY + 1);
        c.quadraticCurveTo(CX - L.sh - 6, (shoulderY + hem) / 2, CX - L.hp - 7, hem);
        c.quadraticCurveTo(CX, hem + 4, CX + L.hp + 7, hem);
        c.quadraticCurveTo(CX + L.sh + 6, (shoulderY + hem) / 2, CX + L.sh + 1, shoulderY + 1);
        c.quadraticCurveTo(CX, shoulderY - 3, CX - L.sh - 1, shoulderY + 1);
      };
      outlined(ctx, cloak, cl, 2.2);
      celShadow(ctx, cloak, cl, CX + L.sh * 0.3);
      ctx.beginPath(); cloak(ctx); ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.strokeStyle = clD; ctx.lineWidth = 1.3;
      for (const dx of [-0.45, 0.05, 0.5]) {
        ctx.beginPath(); ctx.moveTo(CX + dx * L.sh, shoulderY + 8); ctx.quadraticCurveTo(CX + dx * L.sh * 1.3, (shoulderY + hem) / 2, CX + dx * (L.hp + 6), hem - 1); ctx.stroke();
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
    }
  }
}
