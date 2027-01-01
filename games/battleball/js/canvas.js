/* ============================================================================
   SNES 64x64 TABLETOP BATTLEBALL GRID RENDERER (4 GOALS + 28 TAPPABLE PIECES)
   ============================================================================ */
(function (global) {
  'use strict';

  const Art = global.BattleArt;
  let lastCanvas = null;
  let lastMatch = null;
  let redrawPending = false;
  if (Art) Art.onLoad(() => {
    if (redrawPending) return;
    redrawPending = true;
    requestAnimationFrame(() => {
      redrawPending = false;
      if (lastCanvas && lastCanvas.isConnected && lastMatch) renderMatchCanvas(lastCanvas, lastMatch);
    });
  });

  function renderMatchCanvas(canvas, match) {
    if (!canvas || !match) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const tile = W / 64;
    lastCanvas = canvas;
    lastMatch = match;
    ctx.imageSmoothingEnabled = false;
    canvas.style.imageRendering = 'pixelated';
    const field = Art ? Art.load(Art.league('field')) : null;

    if (field) {
      ctx.drawImage(field, 0, 0, W, H);
      if (match.isCrownClash) {
        ctx.strokeStyle = '#F2C94C';
        ctx.lineWidth = 4;
        ctx.strokeRect(2, 2, W - 4, H - 4);
      }
    } else {

    // 1. Crisp SNES turf checkerboard (8x8 yard-block gridiron squares)
    for (let gx = 0; gx < 64; gx += 8) {
      for (let gy = 0; gy < 64; gy += 8) {
        const dark = ((gx / 8) + (gy / 8)) % 2 === 0;
        ctx.fillStyle = match.isCrownClash ? (dark ? '#174d33' : '#1b5a3c') : (dark ? '#185432' : '#1e633b');
        ctx.fillRect(gx * tile, gy * tile, 8 * tile, 8 * tile);
      }
    }

    // Subtle 64x64 tabletop tile lines
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 64; i += 4) {
      ctx.beginPath(); ctx.moveTo(i * tile, 0); ctx.lineTo(i * tile, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * tile); ctx.lineTo(W, i * tile); ctx.stroke();
    }

    // Outer stadium stone wall border
    ctx.strokeStyle = match.isCrownClash ? '#F2C94C' : '#94A3B8';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, W - 3, H - 3);

    // Center faceoff battle circle & hash marks
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(32 * tile, 32 * tile, 7 * tile, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 32 * tile); ctx.lineTo(W, 32 * tile);
    ctx.moveTo(32 * tile, 0); ctx.lineTo(32 * tile, H);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.stroke();

    // Center Emblem
    ctx.fillStyle = match.isCrownClash ? 'rgba(242,201,76,0.22)' : 'rgba(255,255,255,0.12)';
    ctx.font = 'bold ' + Math.round(tile * 3.2) + 'px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(match.isCrownClash ? '👑' : 'ICBL', 32 * tile, 32 * tile);

    }

    // 2. Draw all 4 Soccer-Style Goals + Creases colored to each defending team!
    const sideTeam = {};
    match.teams.forEach(tm => { tm.goalSides.forEach(s => { sideTeam[s] = tm; }); });

    const goalSpecs = [
      { side: 0, x: 24, y: 0,  w: 16, h: 2.6, cx: 22, cy: 0,  cw: 20, ch: 7, lx: 32, ly: 5.5 }, // North
      { side: 1, x: 61.4, y: 24, w: 2.6, h: 16, cx: 57, cy: 22, cw: 7, ch: 20, lx: 58.5, ly: 32 }, // East
      { side: 2, x: 24, y: 61.4, w: 16, h: 2.6, cx: 22, cy: 57, cw: 20, ch: 7, lx: 32, ly: 58.5 }, // South
      { side: 3, x: 0,  y: 24, w: 2.6, h: 16, cx: 0,  cy: 22, cw: 7, ch: 20, lx: 5.5, ly: 32 }  // West
    ];

    goalSpecs.forEach(g => {
      const tm = sideTeam[g.side];
      if (!tm) return;
      if (field) {
        // Keep the painted goals visible and mark each defending team's crease.
        const bars = [
          [23, 7, 18, 1.2],
          [55.8, 23, 1.2, 18],
          [23, 55.8, 18, 1.2],
          [7, 23, 1.2, 18]
        ][g.side];
        ctx.fillStyle = tm.primary;
        ctx.fillRect(bars[0] * tile, bars[1] * tile, bars[2] * tile, bars[3] * tile);
        ctx.strokeStyle = '#18141D';
        ctx.lineWidth = 1;
        ctx.strokeRect(bars[0] * tile, bars[1] * tile, bars[2] * tile, bars[3] * tile);
      } else {
      // Crease box
      ctx.fillStyle = tm.primary + '33';
      ctx.fillRect(g.cx * tile, g.cy * tile, g.cw * tile, g.ch * tile);
      ctx.strokeStyle = tm.primary;
      ctx.lineWidth = 2;
      ctx.strokeRect(g.cx * tile, g.cy * tile, g.cw * tile, g.ch * tile);

      // Goal net frame
      ctx.fillStyle = tm.primary;
      ctx.fillRect(g.x * tile, g.y * tile, g.w * tile, g.h * tile);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.strokeRect(g.x * tile, g.y * tile, g.w * tile, g.h * tile);

      }

      // Team abbr tag inside crease
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold ' + Math.round(tile * 2.3) + 'px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tag = tm.abbr + (tm.onFire ? '🔥' : '');
      if (field) {
        const offsets = [[18, 8], [56, 18], [46, 56], [8, 46]][g.side];
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#18141D';
        ctx.strokeText(tag, offsets[0] * tile, offsets[1] * tile);
        ctx.fillText(tag, offsets[0] * tile, offsets[1] * tile);
      } else {
        ctx.fillText(tag, g.lx * tile, g.ly * tile);
      }
    });

    // 3. Draw pass trails & effects
    (match.effects || []).forEach(ef => {
      if (ef.type === 'pass') {
        ctx.strokeStyle = ef.color || '#F2C94C';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(ef.x1 * tile, ef.y1 * tile);
        ctx.lineTo(ef.x2 * tile, ef.y2 * tile);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    });

    // 4. Draw all 28 (or 14) Pieces!
    match.pieces.forEach(pc => {
      const tm = match.teams[pc.teamSlot];
      const px = pc.x * tile;
      const py = pc.y * tile;
      const r = pc.pos === 'G' ? tile * 1.85 : tile * 1.55;

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(px, py + r * 0.7, r, r * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();

      // ON FIRE aura or Ball Carrier glow
      if (tm.onFire) {
        ctx.strokeStyle = '#FF6B00';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(px, py, r + 3.5, 0, Math.PI * 2); ctx.stroke();
      }
      if (pc.hasBall) {
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(px, py, r + 2.5, 0, Math.PI * 2); ctx.stroke();
      }

      // The user's team (or the first team, if spectating) wears home colors.
      const host = match.teams.find(t => t.isUser) || match.teams[0];
      // Alternate opponents between away and home kits to keep four teams distinct.
      const opponents = match.teams.filter(t => t !== host);
      const home = tm === host || opponents.indexOf(tm) % 2 === 1;
      const a = Art ? Art.team(tm.id) : {};
      const sprite = Art ? (Art.load(home ? a.home : a.away) || Art.load(home ? a.away : a.home)) : null;
      if (sprite) {
        ctx.fillStyle = tm.primary;
        ctx.beginPath();
        ctx.ellipse(px, py + r * .65, r * 1.05, r * .5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = pc.stun > 0 ? '#EF4444' : (tm.isUser ? '#FFFFFF' : '#18141D');
        ctx.lineWidth = tm.isUser ? 2.5 : 1.6;
        ctx.stroke();

        const size = Math.round(tile * (pc.pos === 'G' ? 4.25 : 4));
        ctx.drawImage(sprite, Math.round(px - size / 2), Math.round(py - size / 2), size, size);

        const bx = px + size * .27;
        const by = py + size * .3;
        ctx.fillStyle = '#18141D';
        ctx.fillRect(bx - 6, by - 6, 12, 12);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pc.pos, bx, by + .5);
        return;
      }

      // Piece body (armored token)
      ctx.fillStyle = tm.primary;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pc.stun > 0 ? '#EF4444' : (tm.isUser ? '#FFFFFF' : tm.secondary);
      ctx.lineWidth = tm.isUser ? 2.5 : 1.6;
      ctx.stroke();

      // Position letter inside piece
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold ' + Math.round(tile * 1.75) + 'px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pc.pos, px, py + 0.5);
    });

    // 5. Draw "The Stone" (heavy stitched leather ball)
    const bx = match.ball.x * tile + 4;
    const by = match.ball.y * tile - 4;
    ctx.fillStyle = '#7C3F14';
    ctx.beginPath(); ctx.arc(bx, by, tile * 0.95, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 6. Floating arcade text popups (GOAL!, CRUSH!, SAVE!, ON FIRE!)
    (match.effects || []).forEach(ef => {
      if (!ef.text) return;
      ctx.font = 'bold ' + Math.round(tile * 2.8) + 'px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000000';
      ctx.fillText(ef.text, ef.x * tile + 1.5, ef.y * tile + 1.5);
      ctx.fillStyle = ef.type === 'goal' ? '#FDE047' : ef.type === 'fire' ? '#FF6B00' : '#FFFFFF';
      ctx.fillText(ef.text, ef.x * tile, ef.y * tile);
    });
  }

  // Hit-test a tap on the 64x64 canvas to open that piece's Trading Card!
  function hitTestPiece(canvas, match, clientX, clientY) {
    if (!canvas || !match) return null;
    const rect = canvas.getBoundingClientRect();
    const gx = ((clientX - rect.left) / rect.width) * 64;
    const gy = ((clientY - rect.top) / rect.height) * 64;
    let best = null, bestD = 4.2;
    for (const pc of match.pieces) {
      const d = Math.hypot(pc.x - gx, pc.y - gy);
      if (d < bestD) { bestD = d; best = pc; }
    }
    return best;
  }

  const FieldCanvas = { renderMatchCanvas, hitTestPiece };
  if (typeof module !== 'undefined' && module.exports) module.exports = FieldCanvas;
  else global.FieldCanvas = FieldCanvas;
})(typeof window !== 'undefined' ? window : globalThis);
