/* ============================================================================
   ICBL BATTLEBALL — PS1 NCAA FOOTBALL 98/2000 3D PERSPECTIVE RENDERER
   + Classic 64x64 SNES Top-Down View Toggle (PS1 3D is default!)
   ============================================================================ */
(function (global) {
  'use strict';

  const Art = global.BattleArt;
  const Stadiums = global.BattleStadiums;
  const VIEW_KEY = 'icbl_battleball_view_mode';

  let viewMode = 'ps1';
  try {
    const saved = global.localStorage && global.localStorage.getItem(VIEW_KEY);
    if (saved === 'classic' || saved === 'ps1') viewMode = saved;
  } catch (_) {}

  let lastCanvas = null;
  let lastMatch = null;
  let redrawPending = false;
  let camX = 32;
  let lastHitBoxes = [];
  const crowdCache = {};

  if (Art) Art.onLoad(() => {
    if (redrawPending) return;
    redrawPending = true;
    requestAnimationFrame(() => {
      redrawPending = false;
      if (lastCanvas && lastCanvas.isConnected && lastMatch) renderMatchCanvas(lastCanvas, lastMatch);
    });
  });

  function getViewMode() { return viewMode; }
  function setViewMode(mode) {
    viewMode = (mode === 'classic') ? 'classic' : 'ps1';
    try { if (global.localStorage) global.localStorage.setItem(VIEW_KEY, viewMode); } catch (_) {}
    if (lastCanvas && lastCanvas.isConnected && lastMatch) renderMatchCanvas(lastCanvas, lastMatch);
    return viewMode;
  }
  function toggleViewMode() {
    return setViewMode(viewMode === 'ps1' ? 'classic' : 'ps1');
  }

  // Deterministic PRNG for stadium crowd & dirt/snow specks
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function hexLuminance(hex) {
    if (!hex || hex[0] !== '#' || hex.length < 7) return 0.3;
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    return 0.299 * r + 0.587 * g + 0.114 * b;
  }

  function posLabel(pos) {
    if (pos === 'G') return 'GK';
    if (pos === 'D') return 'DF';
    if (pos === 'F') return 'FD';
    if (pos === 'W') return 'WG';
    if (pos === 'S') return 'ST';
    return pos || 'PL';
  }

  // ==================== 3D PERSPECTIVE PROJECTOR ====================
  function makeProjector(W, H, currentCamX) {
    const yFar = H * 0.29;
    const yNear = H * 0.945;
    const nearSpan = W * 0.94;
    const farSpan = W * 0.54;
    const dNear = 76;
    const dFar = dNear * (nearSpan / farSpan);
    const invNear = 1 / dNear;
    const invFar = 1 / dFar;
    const invSpan = invNear - invFar;
    const pan = (currentCamX - 32) * 0.26;

    function project(gx, gy, gh) {
      const yClamped = Math.max(-6, Math.min(70, gy));
      const d = dNear + ((64 - yClamped) / 64) * (dFar - dNear);
      const inv = 1 / d;
      const p = (inv - invFar) / invSpan;
      const syGround = yFar + p * (yNear - yFar);
      const rowWidth = farSpan + p * (nearSpan - farSpan);
      const scale = rowWidth / 64;
      const sx = W * 0.5 + (gx - 32 - pan) * scale;
      const sy = syGround - (gh || 0) * scale * 1.25;
      return { sx, sy, syGround, scale, p };
    }

    return { project, yFar, yNear, nearSpan, farSpan, pan };
  }

  // ==================== CACHED CROWD TEXTURE ====================
  function getCrowdPattern(stadium, width, height) {
    const key = stadium.teamId + ':' + width + 'x' + height;
    if (crowdCache[key]) return crowdCache[key];
    const off = document.createElement('canvas');
    off.width = width;
    off.height = height;
    const c = off.getContext('2d');
    const rng = mulberry32(hashStr(stadium.teamId + stadium.name));

    // Tiered stadium concrete risers
    const rows = 9;
    const rowH = height / rows;
    for (let r = 0; r < rows; r++) {
      const y0 = Math.floor(r * rowH);
      const seatCol = stadium.seats[r % stadium.seats.length] || '#334155';
      c.fillStyle = seatCol;
      c.fillRect(0, y0, width, Math.ceil(rowH));
      // Dark concrete step line
      c.fillStyle = 'rgba(0,0,0,0.38)';
      c.fillRect(0, y0, width, 1.5);
    }

    // Concrete stadium aisles (vertical walkways)
    c.fillStyle = 'rgba(180, 190, 200, 0.35)';
    const aisleCount = 6;
    for (let i = 1; i < aisleCount; i++) {
      const ax = Math.floor((width / aisleCount) * i);
      c.fillRect(ax - 3, 0, 6, height);
    }

    // Pixel-dithered spectators in team + neutral colors
    const colors = stadium.crowdColors || ['#FFFFFF', '#FDE047', '#94A3B8'];
    const density = stadium.crowdDensity || 0.88;
    const stepX = 4;
    for (let r = 0; r < rows; r++) {
      const yBase = r * rowH + rowH * 0.52;
      for (let x = 2; x < width - 2; x += stepX) {
        // Leave aisle gaps clear
        let onAisle = false;
        for (let i = 1; i < aisleCount; i++) {
          const ax = (width / aisleCount) * i;
          if (Math.abs(x - ax) < 4) { onAisle = true; break; }
        }
        if (onAisle || rng() > density) continue;
        // Torso shirt
        c.fillStyle = colors[Math.floor(rng() * colors.length)];
        c.fillRect(x, Math.round(yBase), 3, Math.max(2, Math.round(rowH * 0.48)));
        // Head dot
        const skinTones = ['#F5D0A9', '#E0AC69', '#C68642', '#8D5524', '#F1C27D'];
        c.fillStyle = skinTones[Math.floor(rng() * skinTones.length)];
        c.fillRect(x + 0.5, Math.round(yBase - 2.2), 2, 2);
      }
    }

    // Subtle upper-deck shadow vignette
    const grad = c.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, 'rgba(0,0,0,0.28)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.04)');
    grad.addColorStop(1, 'rgba(0,0,0,0.22)');
    c.fillStyle = grad;
    c.fillRect(0, 0, width, height);

    crowdCache[key] = off;
    return off;
  }

  // ==================== SKY + SIGNATURE STADIUM PROPS ====================
  function drawSkyAndBackdrop(ctx, W, H, yStandTop, stadium, tick) {
    const skyH = Math.ceil(yStandTop) + 8;
    const g = ctx.createLinearGradient(0, 0, 0, skyH);

    if (stadium.sky === 'night') {
      g.addColorStop(0, '#070B1A');
      g.addColorStop(0.6, '#131E3A');
      g.addColorStop(1, '#1E293B');
    } else if (stadium.sky === 'dusk') {
      g.addColorStop(0, '#1B2452');
      g.addColorStop(0.48, '#6B3466');
      g.addColorStop(0.82, '#D96B38');
      g.addColorStop(1, '#F6B951');
    } else if (stadium.sky === 'desert') {
      g.addColorStop(0, '#2B173D');
      g.addColorStop(0.42, '#9A3412');
      g.addColorStop(0.78, '#EA580C');
      g.addColorStop(1, '#FBBF24');
    } else if (stadium.sky === 'overcast') {
      g.addColorStop(0, '#475569');
      g.addColorStop(0.6, '#64748B');
      g.addColorStop(1, '#94A3B8');
    } else if (stadium.sky === 'dome') {
      g.addColorStop(0, '#0F172A');
      g.addColorStop(0.55, '#1E293B');
      g.addColorStop(1, '#334155');
    } else {
      // 'day'
      g.addColorStop(0, '#1E64B8');
      g.addColorStop(0.62, '#5BA4E6');
      g.addColorStop(1, '#BFE3FF');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, skyH);

    // Sky atmosphere details
    if (stadium.sky === 'night') {
      const rng = mulberry32(hashStr(stadium.teamId + 'stars'));
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 36; i++) {
        const sx = rng() * W;
        const sy = rng() * (yStandTop * 0.72);
        const sz = rng() > 0.75 ? 2 : 1;
        ctx.fillRect(Math.round(sx), Math.round(sy), sz, sz);
      }
    } else if (stadium.sky === 'day') {
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      const clouds = [[0.18, 0.28, 42], [0.52, 0.18, 56], [0.80, 0.30, 48]];
      clouds.forEach(([cx, cy, cw]) => {
        const x = cx * W;
        const y = cy * yStandTop;
        ctx.fillRect(x - cw * 0.5, y, cw, 8);
        ctx.fillRect(x - cw * 0.32, y - 6, cw * 0.65, 7);
      });
    } else if (stadium.sky === 'dome') {
      // Vaulted dome ceiling ribs & glowing overhead light rings
      ctx.strokeStyle = 'rgba(148,163,184,0.28)';
      ctx.lineWidth = 2;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(W * 0.5 + i * W * 0.05, 0);
        ctx.quadraticCurveTo(W * 0.5 + i * W * 0.14, yStandTop * 0.45, W * 0.5 + i * W * 0.22, yStandTop);
        ctx.stroke();
      }
      // Overhead dome light ring
      ctx.strokeStyle = 'rgba(254, 249, 195, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(W * 0.5, yStandTop * 0.24, W * 0.24, yStandTop * 0.12, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Draw signature architectural prop right behind the upper stands
    drawSignatureProp(ctx, W, yStandTop, stadium, tick);

    // Stadium floodlight towers (for night/dusk/overcast outdoor stadiums)
    if (stadium.lights && stadium.sky !== 'dome') {
      drawLightTowers(ctx, W, yStandTop, stadium);
    }
  }

  function drawLightTowers(ctx, W, yBase, stadium) {
    const towers = [W * 0.15, W * 0.85];
    towers.forEach(tx => {
      const topY = Math.max(8, yBase - 54);
      // Steel stanchion pole
      ctx.fillStyle = '#334155';
      ctx.fillRect(tx - 3, topY + 14, 6, yBase - topY - 10);
      // Light bank housing
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(tx - 18, topY, 36, 15);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1;
      ctx.strokeRect(tx - 18, topY, 36, 15);
      // Glowing light bulbs
      ctx.fillStyle = '#FEF9C3';
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 5; c++) {
          ctx.fillRect(tx - 15 + c * 6.5, topY + 3 + r * 6, 4, 4);
        }
      }
      // Subtle light halo
      const rad = ctx.createRadialGradient(tx, topY + 8, 4, tx, topY + 8, 42);
      rad.addColorStop(0, 'rgba(254, 249, 195, 0.36)');
      rad.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = rad;
      ctx.beginPath();
      ctx.arc(tx, topY + 8, 42, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawSignatureProp(ctx, W, yBase, stadium, tick) {
    const p = stadium.prop;
    ctx.save();

    if (p === 'bridge') {
      // Twinbridge iconic suspension bridge silhouette (GSX Southspan / BSX Northspan)
      const col = stadium.teamId === 'GSX' ? '#16532D' : '#1E3A8A';
      const hi = stadium.teamId === 'GSX' ? '#A7F3D0' : '#93C5FD';
      const t1 = W * 0.30, t2 = W * 0.70, deckY = yBase - 14, topY = Math.max(10, yBase - 58);
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      // Deck
      ctx.fillRect(W * 0.05, deckY, W * 0.90, 5);
      // Twin towers
      [t1, t2].forEach(tx => {
        ctx.fillRect(tx - 5, topY, 4, yBase - topY);
        ctx.fillRect(tx + 1, topY, 4, yBase - topY);
        ctx.fillRect(tx - 6, topY + 8, 12, 3);
        ctx.fillRect(tx - 6, topY + 22, 12, 3);
      });
      // Main parabolic suspension cables
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(W * 0.05, deckY);
      ctx.quadraticCurveTo(t1 * 0.55, deckY - 6, t1, topY + 4);
      ctx.quadraticCurveTo(W * 0.5, deckY - 2, t2, topY + 4);
      ctx.quadraticCurveTo(t2 + (W * 0.95 - t2) * 0.45, deckY - 6, W * 0.95, deckY);
      ctx.stroke();
      // Vertical suspender cables
      ctx.lineWidth = 1;
      ctx.strokeStyle = hi;
      for (let x = t1 + 12; x < t2; x += 14) {
        const u = (x - W * 0.5) / ((t2 - t1) * 0.5);
        const cy = (topY + 4) + (1 - u * u) * (deckY - topY - 8);
        ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x, deckY); ctx.stroke();
      }
    } else if (p === 'water_tower') {
      // Wanted Gulch: Desert mesa + wooden western water tower + cactus silhouettes
      ctx.fillStyle = '#4A251B';
      // Distant desert buttes
      ctx.beginPath();
      ctx.moveTo(0, yBase);
      ctx.lineTo(W * 0.12, yBase - 26); ctx.lineTo(W * 0.28, yBase - 26); ctx.lineTo(W * 0.36, yBase);
      ctx.lineTo(W * 0.62, yBase);
      ctx.lineTo(W * 0.70, yBase - 22); ctx.lineTo(W * 0.88, yBase - 22); ctx.lineTo(W, yBase);
      ctx.fill();
      // Wooden western water tower on right-center
      const wx = W * 0.64;
      ctx.strokeStyle = '#2A1810';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(wx - 12, yBase); ctx.lineTo(wx - 8, yBase - 30);
      ctx.moveTo(wx + 12, yBase); ctx.lineTo(wx + 8, yBase - 30);
      ctx.moveTo(wx, yBase); ctx.lineTo(wx, yBase - 30);
      ctx.moveTo(wx - 10, yBase - 14); ctx.lineTo(wx + 10, yBase - 14);
      ctx.stroke();
      // Tank barrel
      ctx.fillStyle = '#5C3A21';
      ctx.fillRect(wx - 13, yBase - 46, 26, 17);
      ctx.fillStyle = '#B8332A';
      ctx.fillRect(wx - 13, yBase - 40, 26, 3);
      // Conical roof
      ctx.fillStyle = '#2A1810';
      ctx.beginPath();
      ctx.moveTo(wx - 16, yBase - 46); ctx.lineTo(wx, yBase - 56); ctx.lineTo(wx + 16, yBase - 46);
      ctx.fill();
      // Saguaro cactus on left
      const cx = W * 0.38;
      ctx.fillStyle = '#1F3A26';
      ctx.fillRect(cx - 2, yBase - 24, 4, 24);
      ctx.fillRect(cx - 8, yBase - 18, 6, 3); ctx.fillRect(cx - 8, yBase - 23, 3, 6);
      ctx.fillRect(cx + 2, yBase - 15, 6, 3); ctx.fillRect(cx + 5, yBase - 21, 3, 7);
    } else if (p === 'mesa') {
      // Canyon Dust Square: dramatic flat-top red mesas
      ctx.fillStyle = '#6B1F16';
      ctx.beginPath();
      ctx.moveTo(0, yBase);
      ctx.lineTo(W * 0.08, yBase - 36); ctx.lineTo(W * 0.34, yBase - 36); ctx.lineTo(W * 0.42, yBase - 14);
      ctx.lineTo(W * 0.56, yBase - 14); ctx.lineTo(W * 0.64, yBase - 44); ctx.lineTo(W * 0.90, yBase - 44);
      ctx.lineTo(W, yBase);
      ctx.fill();
      ctx.fillStyle = '#9A3412';
      ctx.fillRect(W * 0.09, yBase - 36, W * 0.24, 5);
      ctx.fillRect(W * 0.65, yBase - 44, W * 0.24, 5);
    } else if (p === 'smokestacks' || p === 'foundry' || p === 'milltowers') {
      // Industrial Ironworks skyline: brick/steel mill + smokestacks + furnace glow
      ctx.fillStyle = '#1E242B';
      ctx.fillRect(W * 0.22, yBase - 22, W * 0.56, 22);
      // Sawtooth roof
      ctx.beginPath();
      for (let x = W * 0.22; x < W * 0.74; x += 26) {
        ctx.moveTo(x, yBase - 22); ctx.lineTo(x + 13, yBase - 34); ctx.lineTo(x + 26, yBase - 22);
      }
      ctx.fill();
      // Smokestacks
      const stacks = [W * 0.32, W * 0.48, W * 0.66];
      stacks.forEach((sx, idx) => {
        const sh = idx === 1 ? 52 : 42;
        ctx.fillStyle = p === 'smokestacks' ? '#7F2921' : '#2D333B';
        ctx.fillRect(sx - 5, yBase - sh, 10, sh);
        // Furnace glow or smoke puff
        ctx.fillStyle = p === 'foundry' ? 'rgba(251, 146, 60, 0.75)' : 'rgba(203, 213, 225, 0.45)';
        ctx.beginPath();
        ctx.arc(sx + 4, yBase - sh - 6, 7, 0, Math.PI * 2);
        ctx.arc(sx + 11, yBase - sh - 12, 9, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (p === 'ferris') {
      // Midway Square: glowing carnival Ferris wheel & circus tent peaks
      const fx = W * 0.58, fy = yBase - 28, r = 24;
      ctx.strokeStyle = '#F2C12E';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(fx, fy, r, 0, Math.PI * 2); ctx.stroke();
      for (let a = 0; a < 8; a++) {
        const ang = (a * Math.PI) / 4 + (tick * 0.02);
        ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + Math.cos(ang) * r, fy + Math.sin(ang) * r); ctx.stroke();
        ctx.fillStyle = a % 2 === 0 ? '#0E8A8A' : '#C084FC';
        ctx.fillRect(fx + Math.cos(ang) * r - 2.5, fy + Math.sin(ang) * r - 2.5, 5, 5);
      }
      // Circus tent peaks on left
      ctx.fillStyle = '#8E24AA';
      ctx.beginPath();
      ctx.moveTo(W * 0.24, yBase); ctx.lineTo(W * 0.34, yBase - 36); ctx.lineTo(W * 0.44, yBase);
      ctx.fill();
      ctx.fillStyle = '#F2C12E';
      ctx.beginPath();
      ctx.moveTo(W * 0.31, yBase); ctx.lineTo(W * 0.34, yBase - 36); ctx.lineTo(W * 0.37, yBase);
      ctx.fill();
    } else if (p === 'lighthouse' || p === 'harbor_cranes' || p === 'cannery') {
      // Coastal Harbor architecture
      const lx = W * 0.68;
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(lx - 8, yBase); ctx.lineTo(lx - 5, yBase - 46); ctx.lineTo(lx + 5, yBase - 46); ctx.lineTo(lx + 8, yBase);
      ctx.fill();
      ctx.fillStyle = stadium.wallTrim || '#B85324';
      ctx.fillRect(lx - 7, yBase - 20, 14, 7);
      ctx.fillRect(lx - 6, yBase - 36, 12, 7);
      // Lighthouse lantern glow
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(lx - 5, yBase - 52, 10, 6);
      if (p === 'lighthouse') {
        ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
        ctx.beginPath();
        ctx.moveTo(lx, yBase - 49); ctx.lineTo(lx - 90, yBase - 62); ctx.lineTo(lx - 90, yBase - 34);
        ctx.fill();
      }
      // Harbor warehouse / masts on left
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(W * 0.24, yBase - 20, W * 0.24, 20);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(W * 0.30, yBase - 20); ctx.lineTo(W * 0.30, yBase - 44);
      ctx.moveTo(W * 0.40, yBase - 20); ctx.lineTo(W * 0.40, yBase - 40);
      ctx.stroke();
    } else if (p === 'colosseum' || p === 'colonnade' || p === 'fiesta_arch' || p === 'palms_arch') {
      // Grand arches / colonnade / jumbotron
      const baseCol = p === 'colosseum' ? '#27272A' : (p === 'fiesta_arch' ? '#D6B88D' : '#312E48');
      const trimCol = stadium.wallTrim || '#D4AF37';
      ctx.fillStyle = baseCol;
      ctx.fillRect(W * 0.20, yBase - 30, W * 0.60, 30);
      ctx.fillStyle = trimCol;
      ctx.fillRect(W * 0.20, yBase - 32, W * 0.60, 3);
      // Arched openings
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      for (let i = 0; i < 6; i++) {
        const ax = W * 0.24 + i * (W * 0.092);
        ctx.beginPath();
        ctx.arc(ax + 10, yBase - 14, 9, Math.PI, 0);
        ctx.lineTo(ax + 19, yBase); ctx.lineTo(ax + 1, yBase);
        ctx.fill();
      }
      if (p === 'colosseum') {
        // Center Jumbotron
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(W * 0.40, yBase - 50, W * 0.20, 22);
        ctx.strokeStyle = '#D4AF37';
        ctx.lineWidth = 2;
        ctx.strokeRect(W * 0.40, yBase - 50, W * 0.20, 22);
        ctx.fillStyle = '#FDE047';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('ICBL LIVE', W * 0.5, yBase - 36);
      }
    } else if (p === 'castle' || p === 'belfry') {
      // Gothic battlements & twin towers
      ctx.fillStyle = '#181B22';
      ctx.fillRect(W * 0.24, yBase - 24, W * 0.52, 24);
      for (let x = W * 0.24; x < W * 0.76; x += 14) {
        ctx.fillRect(x, yBase - 30, 8, 6);
      }
      // Twin corner towers
      [W * 0.24, W * 0.70].forEach(tx => {
        ctx.fillRect(tx, yBase - 48, 22, 48);
        ctx.fillStyle = stadium.wallTrim || '#D4CFC2';
        ctx.fillRect(tx + 7, yBase - 38, 8, 12);
        ctx.fillStyle = '#181B22';
      });
    } else if (p === 'palms_beacon') {
      // Galveston Seawall: palm trees + glowing lantern tower
      [W * 0.26, W * 0.36, W * 0.74].forEach(px => {
        ctx.strokeStyle = '#2E231C';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(px, yBase); ctx.quadraticCurveTo(px + 4, yBase - 18, px + 2, yBase - 32); ctx.stroke();
        ctx.fillStyle = '#14532D';
        for (let a = 0; a < 5; a++) {
          const ang = -Math.PI + a * (Math.PI / 4);
          ctx.beginPath(); ctx.ellipse(px + 2 + Math.cos(ang) * 9, yBase - 32 + Math.sin(ang) * 5, 9, 3, ang, 0, Math.PI * 2); ctx.fill();
        }
      });
      // Center beacon tower
      ctx.fillStyle = '#3B2F2F';
      ctx.fillRect(W * 0.48, yBase - 44, 16, 44);
      ctx.fillStyle = '#FB923C';
      ctx.fillRect(W * 0.48 + 3, yBase - 40, 10, 10);
    } else if (p === 'silo_windmill' || p === 'railyard') {
      // Prairie silos & windmill OR railyard water tank & gantry
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(W * 0.28, yBase - 38, 18, 38);
      ctx.beginPath(); ctx.arc(W * 0.28 + 9, yBase - 38, 9, Math.PI, 0); ctx.fill();
      ctx.fillRect(W * 0.34, yBase - 30, 16, 30);
      // Windmill / Signal tower on right
      const mx = W * 0.68;
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mx - 8, yBase); ctx.lineTo(mx, yBase - 46); ctx.lineTo(mx + 8, yBase);
      ctx.stroke();
      ctx.strokeStyle = '#E2E8F0';
      for (let a = 0; a < 4; a++) {
        const ang = (a * Math.PI) / 2 + tick * 0.04;
        ctx.beginPath(); ctx.moveTo(mx, yBase - 44); ctx.lineTo(mx + Math.cos(ang) * 14, yBase - 44 + Math.sin(ang) * 14); ctx.stroke();
      }
    } else if (p === 'star_tower' || p === 'pressbox') {
      // Big glass pressbox + scoreboard tower
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(W * 0.26, yBase - 28, W * 0.48, 28);
      ctx.fillStyle = '#93C5FD';
      ctx.fillRect(W * 0.29, yBase - 22, W * 0.42, 10);
      ctx.fillStyle = stadium.wallTrim || '#E0B84C';
      ctx.fillRect(W * 0.26, yBase - 30, W * 0.48, 3);
      if (p === 'star_tower') {
        drawStar5(ctx, W * 0.5, yBase - 44, 12, 5, '#FDE047', '#B45309');
      }
    } else if (p === 'dome_ribs' || p === 'neon_dome') {
      // Hanging championship banners inside dome
      const bCols = [stadium.wall, stadium.wallTrim, '#FDE047', stadium.wall];
      for (let i = 0; i < 4; i++) {
        const bx = W * 0.26 + i * (W * 0.14);
        ctx.fillStyle = bCols[i];
        ctx.fillRect(bx, yBase - 44, 18, 24);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, yBase - 44, 18, 24);
      }
      if (p === 'neon_dome') {
        ctx.fillStyle = '#FDE047';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('♦ HIGH ROLLER ♦', W * 0.5, yBase - 48);
      }
    }

    ctx.restore();
  }

  // ==================== 5-POINT STAR HELPER ====================
  function drawStar5(ctx, cx, cy, rOuter, rInner, fill, stroke, syRatio) {
    const ratio = syRatio || 1;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? rOuter : rInner;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r * ratio;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
  }

  // ==================== STADIUM BOWL & WALLS ====================
  function drawStadiumBowl(ctx, W, H, proj, stadium, isCrownClash) {
    const { project, yFar, yNear } = proj;
    const nw = project(0, 0);
    const ne = project(64, 0);
    const sw = project(0, 64);
    const se = project(64, 64);

    const wallH = Math.round(H * 0.052);
    const standH = Math.round(H * 0.115);
    const yWallTop = yFar - wallH;
    const yStandTop = yWallTop - standH;

    // 1. Far North crowd stands (spanning full width behind far wall)
    const crowdImg = getCrowdPattern(stadium, Math.ceil(W), Math.max(24, Math.ceil(standH)));
    ctx.drawImage(crowdImg, 0, Math.floor(yStandTop), W, Math.ceil(standH));

    // Upper rim handrail
    ctx.fillStyle = stadium.wallTrim || '#E2E8F0';
    ctx.fillRect(0, Math.floor(yStandTop), W, 3);

    // 2. Side angled stadium stands (West & East lower bowls hugging sidelines!)
    // Left (West) wedge
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, yWallTop);
    ctx.lineTo(nw.sx, yFar);
    ctx.lineTo(sw.sx, yNear);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fillStyle = stadium.seats[0] || '#1E293B';
    ctx.fill();
    ctx.clip();
    // Diagonal crowd rows along West stand
    for (let i = 0; i < 6; i++) {
      const off = i * 16;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(nw.sx - 18 - off, yFar);
      ctx.lineTo(sw.sx - 24 - off * 1.4, yNear);
      ctx.stroke();
    }
    ctx.restore();

    // Right (East) wedge
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(W, yWallTop);
    ctx.lineTo(ne.sx, yFar);
    ctx.lineTo(se.sx, yNear);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = stadium.seats[0] || '#1E293B';
    ctx.fill();
    ctx.clip();
    for (let i = 0; i < 6; i++) {
      const off = i * 16;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(ne.sx + 18 + off, yFar);
      ctx.lineTo(se.sx + 24 + off * 1.4, yNear);
      ctx.stroke();
    }
    ctx.restore();

    // 3. Far North Stadium Wall + End-Zone Banners
    ctx.fillStyle = stadium.wall || '#1E293B';
    ctx.fillRect(0, Math.floor(yWallTop), W, Math.ceil(wallH) + 2);
    // Top padded rail
    ctx.fillStyle = isCrownClash ? '#FACC15' : (stadium.wallTrim || '#FFFFFF');
    ctx.fillRect(0, Math.floor(yWallTop), W, 3);
    // Bottom concrete curb
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, Math.floor(yFar) - 2, W, 3);

    // Center stadium name banner board on the far wall
    const bw = Math.min(W * 0.56, 330);
    const bx = (W - bw) * 0.5;
    const by = yWallTop + 3;
    const bh = Math.round(wallH * 0.56);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = isCrownClash ? '#FACC15' : (stadium.wallTrim || '#FFFFFF');
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, bw, bh);

    ctx.fillStyle = isCrownClash ? '#FDE047' : '#FFFFFF';
    ctx.font = 'bold ' + Math.max(9, Math.round(bh * 0.64)) + 'px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const bannerTxt = isCrownClash ? ('👑 CROWN CLASH • ' + stadium.name.toUpperCase()) : (stadium.banner || stadium.name.toUpperCase());
    ctx.fillText(bannerTxt, W * 0.5, by + bh * 0.54);

    // Side ad boards (OSN / ICBL)
    const sideBoards = [
      { x: bx - 68, w: 60, txt: 'OSN', bg: '#B91C1C', fg: '#FFFFFF' },
      { x: bx + bw + 8, w: 60, txt: 'ICBL', bg: '#1D4ED8', fg: '#FDE047' }
    ];
    sideBoards.forEach(b => {
      if (b.x < 4 || b.x + b.w > W - 4) return;
      ctx.fillStyle = b.bg;
      ctx.fillRect(b.x, by + 1, b.w, bh - 2);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1;
      ctx.strokeRect(b.x, by + 1, b.w, bh - 2);
      ctx.fillStyle = b.fg;
      ctx.font = 'bold ' + Math.max(9, Math.round(bh * 0.62)) + 'px monospace';
      ctx.fillText(b.txt, b.x + b.w * 0.5, by + bh * 0.54);
    });

    // Left & Right sideline retaining walls
    ctx.fillStyle = stadium.wall || '#1E293B';
    ctx.beginPath();
    ctx.moveTo(nw.sx - 10, yFar); ctx.lineTo(nw.sx, yFar); ctx.lineTo(sw.sx, yNear); ctx.lineTo(sw.sx - 16, yNear);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(ne.sx, yFar); ctx.lineTo(ne.sx + 10, yFar); ctx.lineTo(se.sx + 16, yNear); ctx.lineTo(se.sx, yNear);
    ctx.closePath(); ctx.fill();

    // Foreground strip below yNear
    ctx.fillStyle = '#0F2E1A';
    ctx.fillRect(0, yNear, W, H - yNear);

    return yStandTop;
  }

  // ==================== PERSPECTIVE TURF & FIELD LINES ====================
  function drawPerspectiveTurf(ctx, W, H, proj, stadium, match) {
    const { project } = proj;
    const nw = project(0, 0), ne = project(64, 0), se = project(64, 64), sw = project(0, 64);

    // Base turf polygon
    ctx.beginPath();
    ctx.moveTo(nw.sx, nw.sy); ctx.lineTo(ne.sx, ne.sy);
    ctx.lineTo(se.sx, se.sy); ctx.lineTo(sw.sx, sw.sy);
    ctx.closePath();
    ctx.fillStyle = stadium.turfA || '#1F7A3B';
    ctx.fill();

    // Mowed pattern: stripes or checkerboard (8x8 tiles each)
    const step = 8;
    if (stadium.turf === 'checker') {
      for (let gy = 0; gy < 64; gy += step) {
        for (let gx = 0; gx < 64; gx += step) {
          const alt = ((gx / step) + (gy / step)) % 2 === 1;
          if (!alt) continue;
          const p0 = project(gx, gy), p1 = project(gx + step, gy);
          const p2 = project(gx + step, gy + step), p3 = project(gx, gy + step);
          ctx.beginPath();
          ctx.moveTo(p0.sx, p0.sy); ctx.lineTo(p1.sx, p1.sy);
          ctx.lineTo(p2.sx, p2.sy); ctx.lineTo(p3.sx, p3.sy);
          ctx.closePath();
          ctx.fillStyle = stadium.turfB || '#17612E';
          ctx.fill();
        }
      }
    } else {
      // Horizontal mowed stripes (classic NCAA Football!)
      for (let gy = 0; gy < 64; gy += step) {
        if ((gy / step) % 2 === 0) continue;
        const p0 = project(0, gy), p1 = project(64, gy);
        const p2 = project(64, gy + step), p3 = project(0, gy + step);
        ctx.beginPath();
        ctx.moveTo(p0.sx, p0.sy); ctx.lineTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy); ctx.lineTo(p3.sx, p3.sy);
        ctx.closePath();
        ctx.fillStyle = stadium.turfB || '#17612E';
        ctx.fill();
      }
    }

    // Special turf overlays: worn dirt patches or snow-dusted winter turf
    if (stadium.turf === 'worn') {
      const patches = [[32, 32, 7.5, 4.5], [16, 42, 4.5, 3], [48, 22, 4.2, 2.8], [32, 8, 5, 2.4], [32, 56, 5, 2.4]];
      ctx.fillStyle = stadium.sky === 'desert' ? 'rgba(168, 118, 66, 0.34)' : 'rgba(120, 88, 54, 0.28)';
      patches.forEach(([px, py, rx, ry]) => {
        const pt = project(px, py);
        ctx.beginPath();
        ctx.ellipse(pt.sx, pt.sy, rx * pt.scale, ry * pt.scale * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (stadium.turf === 'snow') {
      const rng = mulberry32(hashStr(stadium.teamId + 'snow'));
      ctx.fillStyle = 'rgba(241, 245, 249, 0.28)';
      for (let i = 0; i < 24; i++) {
        const gx = 4 + rng() * 56, gy = 4 + rng() * 56;
        const pt = project(gx, gy);
        ctx.beginPath();
        ctx.ellipse(pt.sx, pt.sy, (2.2 + rng() * 3.5) * pt.scale, (1.0 + rng() * 1.8) * pt.scale * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // White yard / grid lines receding in perspective (NCAA Football 98/2000!)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    for (let gy = 8; gy < 64; gy += 8) {
      const l = project(0, gy), r = project(64, gy);
      ctx.lineWidth = gy === 32 ? 2.2 : 1.3;
      ctx.beginPath(); ctx.moveTo(l.sx, l.sy); ctx.lineTo(r.sx, r.sy); ctx.stroke();
    }
    // Vertical grid lines (subtle)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    for (let gx = 8; gx < 64; gx += 8) {
      const t = project(gx, 0), b = project(gx, 64);
      ctx.lineWidth = gx === 32 ? 1.8 : 1;
      ctx.beginPath(); ctx.moveTo(t.sx, t.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
    }

    // NCAA-style hash marks along left & right middle channels (x=22 and x=42)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.lineWidth = 1.4;
    for (let gy = 4; gy < 64; gy += 4) {
      [22, 42].forEach(hx => {
        const pL = project(hx - 1.1, gy), pR = project(hx + 1.1, gy);
        ctx.beginPath(); ctx.moveTo(pL.sx, pL.sy); ctx.lineTo(pR.sx, pR.sy); ctx.stroke();
      });
    }

    // Center faceoff circle & midfield logo (projected as perspective ellipse)
    const cPt = project(32, 32);
    const rx = 7.2 * cPt.scale;
    const ry = 7.2 * cPt.scale * 0.46;
    ctx.fillStyle = match.isCrownClash ? 'rgba(250, 204, 21, 0.16)' : (stadium.wall + '38');
    ctx.beginPath(); ctx.ellipse(cPt.sx, cPt.sy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = match.isCrownClash ? 'rgba(250, 204, 21, 0.72)' : 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Midfield emblem text
    ctx.save();
    ctx.translate(cPt.sx, cPt.sy);
    ctx.scale(1, 0.58);
    ctx.fillStyle = match.isCrownClash ? 'rgba(254, 240, 138, 0.75)' : 'rgba(255, 255, 255, 0.42)';
    ctx.font = 'bold ' + Math.round(cPt.scale * 3.2) + 'px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(match.isCrownClash ? '👑' : (stadium.teamId || 'ICBL'), 0, 0);
    ctx.restore();

    // Bright white outer boundary lines
    ctx.strokeStyle = match.isCrownClash ? '#FACC15' : '#FFFFFF';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(nw.sx, nw.sy); ctx.lineTo(ne.sx, ne.sy);
    ctx.lineTo(se.sx, se.sy); ctx.lineTo(sw.sx, sw.sy);
    ctx.closePath();
    ctx.stroke();
  }

  // ==================== 4 GOALS & CREASES IN PERSPECTIVE ====================
  function drawCreasesAndFarGoals(ctx, proj, match) {
    const { project } = proj;
    const sideTeam = {};
    match.teams.forEach(tm => { tm.goalSides.forEach(s => { sideTeam[s] = tm; }); });

    // Crease quads on the turf
    const creases = [
      { side: 0, x0: 22, y0: 0,  x1: 42, y1: 7,  lx: 32, ly: 5.5 }, // North
      { side: 1, x0: 57, y0: 22, x1: 64, y1: 42, lx: 58.5, ly: 32 }, // East
      { side: 2, x0: 22, y0: 57, x1: 42, y1: 64, lx: 32, ly: 59.5 }, // South
      { side: 3, x0: 0,  y0: 22, x1: 7,  y1: 42, lx: 5.5, ly: 32 }  // West
    ];

    creases.forEach(cr => {
      const tm = sideTeam[cr.side];
      if (!tm) return;
      const a = project(cr.x0, cr.y0), b = project(cr.x1, cr.y0);
      const c = project(cr.x1, cr.y1), d = project(cr.x0, cr.y1);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy);
      ctx.lineTo(c.sx, c.sy); ctx.lineTo(d.sx, d.sy);
      ctx.closePath();
      ctx.fillStyle = tm.primary + '44';
      ctx.fill();
      ctx.strokeStyle = tm.primary;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Team abbr label on turf inside crease
      const lp = project(cr.lx, cr.ly);
      const tag = tm.abbr + (tm.onFire ? '🔥' : '');
      ctx.font = 'bold ' + Math.max(10, Math.round(lp.scale * 2.0)) + 'px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#0B1120';
      ctx.strokeText(tag, lp.sx, lp.sy);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(tag, lp.sx, lp.sy);
    });

    // North Goal (side 0) — 3D frame on far baseline
    if (sideTeam[0]) {
      const tm = sideTeam[0];
      const gl = project(24, 0, 0), gr = project(40, 0, 0);
      const tl = project(24, 0, 3.1), tr = project(40, 0, 3.1);
      const bl = project(24, -2.2, 2.7), br = project(40, -2.2, 2.7);
      // Net back fill
      ctx.fillStyle = tm.primary + '66';
      ctx.beginPath();
      ctx.moveTo(gl.sx, gl.sy); ctx.lineTo(tl.sx, tl.sy); ctx.lineTo(tr.sx, tr.sy); ctx.lineTo(gr.sx, gr.sy);
      ctx.closePath(); ctx.fill();
      // Net grid lines
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 8; i++) {
        const u = i / 8;
        const bx = gl.sx + (gr.sx - gl.sx) * u;
        ctx.beginPath(); ctx.moveTo(bx, gl.sy); ctx.lineTo(bx, tl.sy); ctx.stroke();
      }
      // Roof & posts
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(gl.sx, gl.sy); ctx.lineTo(tl.sx, tl.sy); ctx.lineTo(tr.sx, tr.sy); ctx.lineTo(gr.sx, gr.sy);
      ctx.stroke();
      ctx.strokeStyle = tm.primary;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(tl.sx, tl.sy); ctx.lineTo(bl.sx, bl.sy); ctx.lineTo(br.sx, br.sy); ctx.lineTo(tr.sx, tr.sy);
      ctx.stroke();
    }

    // West Goal (side 3) & East Goal (side 1) — angled 3D side goals
    [
      { side: 3, x: 0, outX: -2.6 },
      { side: 1, x: 64, outX: 66.6 }
    ].forEach(sg => {
      const tm = sideTeam[sg.side];
      if (!tm) return;
      const gFar = project(sg.x, 24, 0), gNear = project(sg.x, 40, 0);
      const tFar = project(sg.x, 24, 3.8), tNear = project(sg.x, 40, 3.8);
      const bFar = project(sg.outX, 24, 3.2), bNear = project(sg.outX, 40, 3.2);
      const gbFar = project(sg.outX, 24, 0), gbNear = project(sg.outX, 40, 0);

      // Net polygon
      ctx.fillStyle = tm.primary + '55';
      ctx.beginPath();
      ctx.moveTo(gFar.sx, gFar.sy); ctx.lineTo(tFar.sx, tFar.sy);
      ctx.lineTo(bFar.sx, bFar.sy); ctx.lineTo(bNear.sx, bNear.sy);
      ctx.lineTo(gbNear.sx, gbNear.sy); ctx.lineTo(gNear.sx, gNear.sy);
      ctx.closePath(); ctx.fill();

      // Net mesh
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 5; i++) {
        const y = 24 + (16 * i) / 6;
        const p1 = project(sg.x, y, 0), p2 = project(sg.x, y, 3.8), p3 = project(sg.outX, y, 3.2);
        ctx.beginPath(); ctx.moveTo(p1.sx, p1.sy); ctx.lineTo(p2.sx, p2.sy); ctx.lineTo(p3.sx, p3.sy); ctx.stroke();
      }

      // Bright white goalposts & crossbar
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(gFar.sx, gFar.sy); ctx.lineTo(tFar.sx, tFar.sy);
      ctx.lineTo(tNear.sx, tNear.sy); ctx.lineTo(gNear.sx, gNear.sy);
      ctx.stroke();
    });
  }

  function drawSouthNearGoal(ctx, proj, match) {
    const sideTeam = {};
    match.teams.forEach(tm => { tm.goalSides.forEach(s => { sideTeam[s] = tm; }); });
    const tm = sideTeam[2];
    if (!tm) return;
    const { project } = proj;
    const gl = project(24, 64, 0), gr = project(40, 64, 0);
    const tl = project(24, 64, 2.2), tr = project(40, 64, 2.2);
    // Low translucent foreground goalposts so South goal is unmistakable without blocking players
    ctx.save();
    ctx.globalAlpha = 0.78;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(gl.sx, gl.sy); ctx.lineTo(tl.sx, tl.sy);
    ctx.lineTo(tr.sx, tr.sy); ctx.lineTo(gr.sx, gr.sy);
    ctx.stroke();
    ctx.strokeStyle = tm.primary;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(gl.sx, gl.sy); ctx.lineTo(gr.sx, gr.sy);
    ctx.stroke();
    ctx.restore();
  }

  // ==================== CHUNKY PS1 LOW-POLY PLAYER SPRITE ====================
  function drawPS1Player(ctx, pc, tm, pt, isFeatured, tick) {
    const s = pt.scale; // ~5.1px/tile far, ~9.2px/tile near
    const sx = pt.sx;
    const sy = pt.sy;
    const isGoalie = pc.pos === 'G';
    const h = s * (isGoalie ? 5.3 : 4.85);
    const w = s * (isGoalie ? 3.5 : 3.15);

    // Stride animation phase
    const stride = Math.sin(tick * 0.75 + pc.teamSlot * 1.7 + (pc.player.num || 0)) * (s * 0.35);

    // 1. Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + s * 0.15, w * 0.52, w * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. ON FIRE ring
    if (tm.onFire) {
      ctx.strokeStyle = '#FF6B00';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(sx, sy + s * 0.1, w * 0.72, w * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3. Iconic PS1 NCAA Glowing Cyan-Blue Star under featured/ball carrier!
    if (isFeatured) {
      const pulse = 1 + Math.sin(tick * 0.45) * 0.08;
      const starR = w * 0.92 * pulse;
      // Outer cyan glow
      const glow = ctx.createRadialGradient(sx, sy + s * 0.1, 2, sx, sy + s * 0.1, starR * 1.15);
      glow.addColorStop(0, 'rgba(56, 189, 248, 0.72)');
      glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(sx, sy + s * 0.1, starR * 1.15, starR * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();

      // Flat perspective 5-point star
      drawStar5(ctx, sx, sy + s * 0.12, starR, starR * 0.44, '#38BDF8', '#E0F2FE', 0.45);
      drawStar5(ctx, sx, sy + s * 0.12, starR * 0.55, starR * 0.24, '#FFFFFF', null, 0.45);
    }

    // Pants color: choose high-contrast light/secondary against green grass
    const pantsCol = hexLuminance(tm.secondary) > 0.45 ? tm.secondary : '#F1F5F9';
    const jerseyCol = tm.primary || '#E11D48';
    const trimCol = tm.accent || tm.secondary || '#FDE047';
    const numCol = hexLuminance(jerseyCol) > 0.62 ? '#0F172A' : '#FFFFFF';
    const numOutline = hexLuminance(jerseyCol) > 0.62 ? '#FFFFFF' : '#090D16';

    // 4. Cleats & Legs (chunky PS1 blocks)
    const legW = w * 0.22;
    const legH = h * 0.26;
    const hipY = sy - legH;
    // Left leg
    ctx.fillStyle = '#111827';
    ctx.fillRect(sx - w * 0.30, sy - s * 0.38 + stride * 0.35, legW, s * 0.38);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(sx - w * 0.28, sy - legH * 0.55 + stride * 0.25, legW * 0.85, legH * 0.35);
    ctx.fillStyle = pantsCol;
    ctx.fillRect(sx - w * 0.32, hipY, legW * 1.15, legH * 0.58);
    // Right leg
    ctx.fillStyle = '#111827';
    ctx.fillRect(sx + w * 0.08, sy - s * 0.38 - stride * 0.35, legW, s * 0.38);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(sx + w * 0.10, sy - legH * 0.55 - stride * 0.25, legW * 0.85, legH * 0.35);
    ctx.fillStyle = pantsCol;
    ctx.fillRect(sx + w * 0.04, hipY, legW * 1.15, legH * 0.58);
    // Waist / belt
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(sx - w * 0.33, hipY - h * 0.04, w * 0.66, h * 0.06);

    // 5. Broad Low-Poly Shoulder-Padded Jersey Torso (trapezoid)
    const shY = sy - h * 0.76;
    const waistY = hipY - h * 0.02;
    ctx.beginPath();
    ctx.moveTo(sx - w * 0.50, shY);
    ctx.lineTo(sx + w * 0.50, shY);
    ctx.lineTo(sx + w * 0.34, waistY);
    ctx.lineTo(sx - w * 0.34, waistY);
    ctx.closePath();
    ctx.fillStyle = jerseyCol;
    ctx.fill();
    // Faceted low-poly side shading
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.moveTo(sx + w * 0.12, shY);
    ctx.lineTo(sx + w * 0.50, shY);
    ctx.lineTo(sx + w * 0.34, waistY);
    ctx.lineTo(sx + w * 0.10, waistY);
    ctx.closePath();
    ctx.fill();
    // Bright top shoulder pad highlight
    ctx.fillStyle = 'rgba(255,255,255,0.24)';
    ctx.fillRect(sx - w * 0.46, shY, w * 0.92, h * 0.07);
    // Shoulder stripes
    ctx.fillStyle = trimCol;
    ctx.fillRect(sx - w * 0.49, shY + h * 0.06, w * 0.14, h * 0.12);
    ctx.fillRect(sx + w * 0.35, shY + h * 0.06, w * 0.14, h * 0.12);
    // Crisp dark outline (high contrast for readability!)
    ctx.strokeStyle = tm.isUser ? '#FFFFFF' : '#0B1120';
    ctx.lineWidth = tm.isUser ? 1.5 : 1.1;
    ctx.beginPath();
    ctx.moveTo(sx - w * 0.50, shY);
    ctx.lineTo(sx + w * 0.50, shY);
    ctx.lineTo(sx + w * 0.34, waistY);
    ctx.lineTo(sx - w * 0.34, waistY);
    ctx.closePath();
    ctx.stroke();

    // 6. Blocky Arms
    ctx.fillStyle = '#D6A47C';
    ctx.fillRect(sx - w * 0.58, shY + h * 0.12, w * 0.14, h * 0.24);
    ctx.fillRect(sx + w * 0.44, shY + h * 0.12, w * 0.14, h * 0.24);

    // 7. BIG CRISP JERSEY NUMBER (the signature PS1 NCAA Football detail!)
    const numStr = String(pc.player && pc.player.num !== undefined ? pc.player.num : 0);
    const numFont = Math.max(8, Math.round(h * 0.31));
    ctx.font = '900 ' + numFont + 'px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = numOutline;
    ctx.strokeText(numStr, sx, (shY + waistY) * 0.52);
    ctx.fillStyle = numCol;
    ctx.fillText(numStr, sx, (shY + waistY) * 0.52);

    // 8. Chunky Football Helmet
    const helmR = w * 0.26;
    const helmY = shY - helmR * 0.72;
    ctx.fillStyle = isGoalie ? trimCol : jerseyCol;
    ctx.beginPath();
    ctx.arc(sx, helmY, helmR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0B1120';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Center helmet stripe
    ctx.fillStyle = isGoalie ? jerseyCol : trimCol;
    ctx.fillRect(sx - helmR * 0.18, helmY - helmR * 0.92, helmR * 0.36, helmR * 1.45);
    // Specular pixel gleam
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(sx - helmR * 0.55, helmY - helmR * 0.55, helmR * 0.32, helmR * 0.26);
    // Goalie metallic cage indicator
    if (isGoalie) {
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(sx - helmR * 0.55, helmY + helmR * 0.05, helmR * 1.1, helmR * 0.55);
    }

    // 9. Tucked ball if carrier
    if (pc.hasBall) {
      const bx = sx + w * 0.44;
      const by = shY + h * 0.26;
      ctx.fillStyle = '#7C3F14';
      ctx.beginPath();
      ctx.ellipse(bx, by, s * 0.65, s * 0.44, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // 10. Stunned stars
    if (pc.stun > 0) {
      ctx.fillStyle = '#FDE047';
      ctx.font = 'bold ' + Math.max(9, Math.round(s * 1.5)) + 'px monospace';
      ctx.fillText('★', sx + Math.sin(tick * 0.8) * w * 0.35, helmY - helmR * 1.4);
    }

    // 11. NCAA 2000 Black-Box Label under featured player's glowing star ("ST NO.9")
    if (isFeatured) {
      const lbl = posLabel(pc.pos) + ' NO.' + numStr;
      const fSize = Math.max(10, Math.round(s * 1.35));
      ctx.font = 'bold ' + fSize + 'px monospace';
      const tw = ctx.measureText(lbl).width + 10;
      const th = fSize + 5;
      const ly = sy + s * 0.45;
      ctx.fillStyle = 'rgba(5, 10, 20, 0.90)';
      ctx.fillRect(sx - tw * 0.5, ly, tw, th);
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(sx - tw * 0.5, ly, tw, th);
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lbl, sx, ly + th * 0.54);
    }

    // Store hit box for tap-to-inspect Trading Card
    lastHitBoxes.push({
      pc,
      sx,
      syTop: helmY - helmR - 4,
      syBot: sy + 6,
      halfW: Math.max(14, w * 0.72)
    });
  }

  // ==================== 90s EA-STYLE BEVEL SCOREBOARD HUD ====================
  function drawPS1ScoreboardHUD(ctx, W, H, match, stadium) {
    const pad = 10;
    const boxW = Math.min(182, Math.round(W * 0.315));
    const hdrH = 22;
    const rowH = 18;
    const ftrH = 17;
    const rows = match.teams.length;
    const boxH = hdrH + rows * rowH + ftrH;

    // Outer drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(pad + 3, pad + 3, boxW, boxH);

    // 1. Royal Blue Beveled Header Bar (OSN | B1 | 2:35)
    const hg = ctx.createLinearGradient(0, pad, 0, pad + hdrH);
    hg.addColorStop(0, '#2563EB');
    hg.addColorStop(1, '#1E3A8A');
    ctx.fillStyle = hg;
    ctx.fillRect(pad, pad, boxW, hdrH);
    // 3D Bevel border
    ctx.strokeStyle = '#93C5FD';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pad, pad + hdrH); ctx.lineTo(pad, pad); ctx.lineTo(pad + boxW, pad);
    ctx.stroke();
    ctx.strokeStyle = '#0F172A';
    ctx.beginPath();
    ctx.moveTo(pad + boxW, pad); ctx.lineTo(pad + boxW, pad + hdrH); ctx.lineTo(pad, pad + hdrH);
    ctx.stroke();

    // Mini OSN retro broadcast bug
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(pad + 4, pad + 4, 30, hdrH - 8);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1;
    ctx.strokeRect(pad + 4, pad + 4, 30, hdrH - 8);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('OSN', pad + 19, pad + hdrH * 0.52);

    // Bout number
    ctx.fillStyle = '#FDE047';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('B' + match.bout, pad + 40, pad + hdrH * 0.54);

    // Countdown game clock (formatted M:SS from ticks remaining in bout)
    const ticksLeft = Math.max(0, (match.ticksPerBout || 52) - (match.boutTicks || 0));
    const secs = Math.ceil(ticksLeft * 3.45);
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    const clockStr = mins + ':' + (rem < 10 ? '0' + rem : rem);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(clockStr, pad + boxW - 7, pad + hdrH * 0.54);

    // 2. Team Score Rows
    match.teams.forEach((tm, idx) => {
      const ry = pad + hdrH + idx * rowH;
      ctx.fillStyle = tm.isUser ? 'rgba(18, 34, 68, 0.94)' : 'rgba(8, 14, 28, 0.88)';
      ctx.fillRect(pad, ry, boxW, rowH);
      // Thin separator
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(pad, ry + rowH - 1, boxW, 1);
      // Team color swatch bar
      ctx.fillStyle = tm.primary;
      ctx.fillRect(pad + 3, ry + 3, 5, rowH - 6);
      // Team abbreviation
      ctx.fillStyle = tm.isUser ? '#FDE047' : '#F8FAFC';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(tm.abbr + (tm.onFire ? '🔥' : ''), pad + 12, ry + rowH * 0.54);
      // Score
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(String(tm.goals), pad + boxW - 7, ry + rowH * 0.54);
    });

    // 3. Bottom Blue Bevel Strip (Stadium Name!)
    const fy = pad + hdrH + rows * rowH;
    const fg = ctx.createLinearGradient(0, fy, 0, fy + ftrH);
    fg.addColorStop(0, '#1D4ED8');
    fg.addColorStop(1, '#1E3A8A');
    ctx.fillStyle = fg;
    ctx.fillRect(pad, fy, boxW, ftrH);
    ctx.strokeStyle = '#93C5FD';
    ctx.lineWidth = 1;
    ctx.strokeRect(pad + 0.5, fy + 0.5, boxW - 1, ftrH - 1);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 9.5px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const stShort = (stadium.name || 'ICBL SQUARE').toUpperCase().slice(0, 22);
    ctx.fillText(stShort, pad + boxW * 0.5, fy + ftrH * 0.54);

    // Outer crisp frame
    ctx.strokeStyle = '#60A5FA';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(pad, pad, boxW, boxH);
  }

  // ==================== PRE-GAME / STADIUM INTRO LOWER-THIRD ====================
  function drawStadiumTitleCard(ctx, W, H, stadium, match) {
    // Show briefly at the start of Bout 1 (first 16 ticks)
    if (match.totalTicks > 16) return;
    const alpha = match.totalTicks <= 10 ? 0.94 : Math.max(0, 0.94 * (1 - (match.totalTicks - 10) / 6));
    if (alpha <= 0.02) return;

    ctx.save();
    ctx.globalAlpha = alpha;
    const cw = Math.min(W * 0.84, 420);
    const ch = 44;
    const cx = (W - cw) * 0.5;
    const cy = H - ch - 18;

    const bg = ctx.createLinearGradient(cx, cy, cx, cy + ch);
    bg.addColorStop(0, '#1E3A8A');
    bg.addColorStop(1, '#0B132B');
    ctx.fillStyle = bg;
    ctx.fillRect(cx, cy, cw, ch);
    ctx.strokeStyle = '#60A5FA';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx, cy, cw, ch);

    // Gold accent bar
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(cx, cy, 6, ch);

    ctx.fillStyle = '#FDE047';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🏟️ ' + stadium.name.toUpperCase(), W * 0.5 + 3, cy + 15);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = 'bold 10px monospace';
    const sub = stadium.city.toUpperCase() + '  •  ' + (match.isCrownClash ? 'CROWN CLASH FINAL' : match.teams.map(t => t.abbr).join(' vs '));
    ctx.fillText(sub, W * 0.5 + 3, cy + 32);
    ctx.restore();
  }

  // ==================== MAIN PS1 3D RENDERER ====================
  function renderPS1MatchCanvas(canvas, match) {
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    ctx.imageSmoothingEnabled = true;
    canvas.style.imageRendering = 'auto';

    // Smooth camera pan toward ball
    const targetCamX = match.ball ? match.ball.x : 32;
    camX = camX + (targetCamX - camX) * 0.25;
    const proj = makeProjector(W, H, camX);
    const { project, yFar } = proj;

    const stadium = Stadiums ? Stadiums.getStadiumForMatch(match) : {
      teamId: 'GSX', name: 'Southspan Park', city: 'Twinbridge', banner: 'SOUTHSPAN PARK',
      sky: 'day', turf: 'checker', turfA: '#23863F', turfB: '#1B6D32',
      wall: '#146B32', wallTrim: '#F5F1E3', seats: ['#1C8C43', '#F5F1E3'],
      crowdColors: ['#22C55E', '#F5F1E3', '#FACC15'], crowdDensity: 0.9, prop: 'bridge', lights: false
    };

    const wallH = Math.round(H * 0.042);
    const standH = Math.round(H * 0.115);
    const yStandTop = yFar - wallH - standH;

    // 1. Sky + Signature Stadium Props + Floodlights
    drawSkyAndBackdrop(ctx, W, H, yStandTop, stadium, match.totalTicks || 0);

    // 2. 3D Stadium Bowl (Crowds, Side Stands, Far Wall & Banners)
    drawStadiumBowl(ctx, W, H, proj, stadium, !!match.isCrownClash);

    // 3. Perspective Turf + Yard Lines + Hash Marks + Midfield Emblem
    drawPerspectiveTurf(ctx, W, H, proj, stadium, match);

    // 4. 4 Goal Creases + Far North, West, East 3D Goals
    drawCreasesAndFarGoals(ctx, proj, match);

    // 5. Pass trails on turf
    (match.effects || []).forEach(ef => {
      if (ef.type === 'pass') {
        const p1 = project(ef.x1, ef.y1, 1.4);
        const p2 = project(ef.x2, ef.y2, 1.4);
        ctx.strokeStyle = ef.color || '#FDE047';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.moveTo(p1.sx, p1.sy); ctx.lineTo(p2.sx, p2.sy); ctx.stroke();
        ctx.setLineDash([]);
      }
    });

    // Determine featured player for the iconic glowing cyan-blue star:
    // Priority: ball carrier -> closest user team outfielder to ball -> closest player to ball
    let featuredId = null;
    const carrier = match.pieces.find(p => p.hasBall);
    if (carrier) {
      featuredId = carrier.id;
    } else if (match.ball) {
      const userPieces = match.pieces.filter(p => match.teams[p.teamSlot] && match.teams[p.teamSlot].isUser);
      const pool = userPieces.length ? userPieces : match.pieces;
      let best = null, bestD = 999;
      pool.forEach(p => {
        const d = Math.hypot(p.x - match.ball.x, p.y - match.ball.y);
        if (d < bestD) { bestD = d; best = p; }
      });
      if (best) featuredId = best.id;
    }

    // 6. Depth-sorted Players + Loose Ball (Painter's Algorithm: far y -> near y)
    lastHitBoxes = [];
    const drawables = match.pieces.map(pc => ({ kind: 'piece', y: pc.y, pc }));
    if (match.ball && !carrier) {
      drawables.push({ kind: 'ball', y: match.ball.y });
    }
    drawables.sort((a, b) => a.y - b.y);

    drawables.forEach(item => {
      if (item.kind === 'piece') {
        const pc = item.pc;
        const tm = match.teams[pc.teamSlot];
        if (!tm) return;
        const pt = project(pc.x, pc.y, 0);
        drawPS1Player(ctx, pc, tm, pt, pc.id === featuredId, match.totalTicks || 0);
      } else {
        // Loose / in-flight ball ("The Stone")
        const bGround = project(match.ball.x, match.ball.y, 0);
        const bAir = project(match.ball.x, match.ball.y, 1.3);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.ellipse(bGround.sx, bGround.sy, bGround.scale * 0.9, bGround.scale * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#7C3F14';
        ctx.beginPath();
        ctx.ellipse(bAir.sx, bAir.sy, bAir.scale * 0.85, bAir.scale * 0.62, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    });

    // 7. Near South Goalposts (foreground frame)
    drawSouthNearGoal(ctx, proj, match);

    // 8. Floating Arcade Popups (GOAL!, CRUSH!, SAVE!, ON FIRE!)
    (match.effects || []).forEach(ef => {
      if (!ef.text) return;
      const ep = project(ef.x, ef.y, 5.2);
      const fSize = Math.max(14, Math.round(ep.scale * 2.5));
      ctx.font = '900 ' + fSize + 'px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#000000';
      ctx.strokeText(ef.text, ep.sx, ep.sy);
      ctx.fillStyle = ef.type === 'goal' ? '#FDE047' : ef.type === 'fire' ? '#FF6B00' : '#FFFFFF';
      ctx.fillText(ef.text, ep.sx, ep.sy);
    });

    // 9. Blocky Blue 90s EA-Style Bevel Scoreboard HUD (top-left)
    drawPS1ScoreboardHUD(ctx, W, H, match, stadium);

    // 10. Pre-game Stadium Title Card (first ~16 ticks)
    drawStadiumTitleCard(ctx, W, H, stadium, match);
  }

  // ==================== CLASSIC 2D SNES TABLETOP RENDERER ====================
  function renderClassicMatchCanvas(canvas, match) {
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const tile = W / 64;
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
      for (let gx = 0; gx < 64; gx += 8) {
        for (let gy = 0; gy < 64; gy += 8) {
          const dark = ((gx / 8) + (gy / 8)) % 2 === 0;
          ctx.fillStyle = match.isCrownClash ? (dark ? '#174d33' : '#1b5a3c') : (dark ? '#185432' : '#1e633b');
          ctx.fillRect(gx * tile, gy * tile, 8 * tile, 8 * tile);
        }
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 64; i += 4) {
        ctx.beginPath(); ctx.moveTo(i * tile, 0); ctx.lineTo(i * tile, H); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * tile); ctx.lineTo(W, i * tile); ctx.stroke();
      }
      ctx.strokeStyle = match.isCrownClash ? '#F2C94C' : '#94A3B8';
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, W - 3, H - 3);

      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(32 * tile, 32 * tile, 7 * tile, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 32 * tile); ctx.lineTo(W, 32 * tile);
      ctx.moveTo(32 * tile, 0); ctx.lineTo(32 * tile, H);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.stroke();

      ctx.fillStyle = match.isCrownClash ? 'rgba(242,201,76,0.22)' : 'rgba(255,255,255,0.12)';
      ctx.font = 'bold ' + Math.round(tile * 3.2) + 'px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(match.isCrownClash ? '👑' : 'ICBL', 32 * tile, 32 * tile);
    }

    const sideTeam = {};
    match.teams.forEach(tm => { tm.goalSides.forEach(s => { sideTeam[s] = tm; }); });

    const goalSpecs = [
      { side: 0, x: 24, y: 0,  w: 16, h: 2.6, cx: 22, cy: 0,  cw: 20, ch: 7, lx: 32, ly: 5.5 },
      { side: 1, x: 61.4, y: 24, w: 2.6, h: 16, cx: 57, cy: 22, cw: 7, ch: 20, lx: 58.5, ly: 32 },
      { side: 2, x: 24, y: 61.4, w: 16, h: 2.6, cx: 22, cy: 57, cw: 20, ch: 7, lx: 32, ly: 58.5 },
      { side: 3, x: 0,  y: 24, w: 2.6, h: 16, cx: 0,  cy: 22, cw: 7, ch: 20, lx: 5.5, ly: 32 }
    ];

    goalSpecs.forEach(g => {
      const tm = sideTeam[g.side];
      if (!tm) return;
      if (field) {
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
        ctx.fillStyle = tm.primary + '33';
        ctx.fillRect(g.cx * tile, g.cy * tile, g.cw * tile, g.ch * tile);
        ctx.strokeStyle = tm.primary;
        ctx.lineWidth = 2;
        ctx.strokeRect(g.cx * tile, g.cy * tile, g.cw * tile, g.ch * tile);
        ctx.fillStyle = tm.primary;
        ctx.fillRect(g.x * tile, g.y * tile, g.w * tile, g.h * tile);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.strokeRect(g.x * tile, g.y * tile, g.w * tile, g.h * tile);
      }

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

    match.pieces.forEach(pc => {
      const tm = match.teams[pc.teamSlot];
      const px = pc.x * tile;
      const py = pc.y * tile;
      const r = pc.pos === 'G' ? tile * 1.85 : tile * 1.55;

      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath(); ctx.ellipse(px, py + r * 0.7, r, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();

      if (tm.onFire) {
        ctx.strokeStyle = '#FF6B00'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(px, py, r + 3.5, 0, Math.PI * 2); ctx.stroke();
      }
      if (pc.hasBall) {
        ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(px, py, r + 2.5, 0, Math.PI * 2); ctx.stroke();
      }

      const host = match.teams.find(t => t.isUser) || match.teams[0];
      const opponents = match.teams.filter(t => t !== host);
      const home = tm === host || opponents.indexOf(tm) % 2 === 1;
      const a = Art ? Art.team(tm.id) : {};
      const sprite = Art ? (Art.load(home ? a.home : a.away) || Art.load(home ? a.away : a.home)) : null;
      if (sprite) {
        ctx.fillStyle = tm.primary;
        ctx.beginPath(); ctx.ellipse(px, py + r * .65, r * 1.05, r * .5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = pc.stun > 0 ? '#EF4444' : (tm.isUser ? '#FFFFFF' : '#18141D');
        ctx.lineWidth = tm.isUser ? 2.5 : 1.6;
        ctx.stroke();

        const size = Math.round(tile * (pc.pos === 'G' ? 4.25 : 4));
        ctx.drawImage(sprite, Math.round(px - size / 2), Math.round(py - size / 2), size, size);

        const bx = px + size * .27;
        const by = py + size * .3;
        ctx.fillStyle = '#18141D'; ctx.fillRect(bx - 6, by - 6, 12, 12);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(pc.pos, bx, by + .5);
        return;
      }

      ctx.fillStyle = tm.primary;
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = pc.stun > 0 ? '#EF4444' : (tm.isUser ? '#FFFFFF' : tm.secondary);
      ctx.lineWidth = tm.isUser ? 2.5 : 1.6;
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold ' + Math.round(tile * 1.75) + 'px monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(pc.pos, px, py + 0.5);
    });

    const bx = match.ball.x * tile + 4;
    const by = match.ball.y * tile - 4;
    ctx.fillStyle = '#7C3F14';
    ctx.beginPath(); ctx.arc(bx, by, tile * 0.95, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 1.6; ctx.stroke();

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

  // ==================== DISPATCHER + HIT TESTING ====================
  function adaptMatchFor2D(match) {
    if (!match || !match.isV3) return match;
    const scale = 64 / (match.gridSize || 16);
    const livePieces = match.pieces.filter(p => !p.ko).map(p => Object.assign({}, p, {
      x: p.x * scale + scale * 0.5,
      y: p.y * scale + scale * 0.5
    }));
    const balls = (match.balls || []).map(b => Object.assign({}, b, {
      x: b.x * scale + scale * 0.5,
      y: b.y * scale + scale * 0.5
    }));
    return Object.assign({}, match, {
      pieces: livePieces,
      ball: balls[0] || { x: 32, y: 32 },
      balls,
      effects: (match.effects || []).slice(-6).map(ef => Object.assign({}, ef, {
        x: (ef.x !== undefined ? ef.x : 7) * scale + scale * 0.5,
        y: (ef.y !== undefined ? ef.y : 7) * scale + scale * 0.5,
        x1: (ef.x1 !== undefined ? ef.x1 : 7) * scale + scale * 0.5,
        y1: (ef.y1 !== undefined ? ef.y1 : 7) * scale + scale * 0.5,
        x2: (ef.x2 !== undefined ? ef.x2 : 7) * scale + scale * 0.5,
        y2: (ef.y2 !== undefined ? ef.y2 : 7) * scale + scale * 0.5
      }))
    });
  }
  function renderMatchCanvas(canvas, match) {
    if (!canvas || !match) return;
    lastCanvas = canvas;
    lastMatch = match;
    const adapted = adaptMatchFor2D(match);
    if (viewMode === 'classic') renderClassicMatchCanvas(canvas, adapted);
    else renderPS1MatchCanvas(canvas, adapted);
  }

  function hitTestPiece(canvas, match, clientX, clientY) {
    if (!canvas || !match) return null;
    const rect = canvas.getBoundingClientRect();
    if (viewMode === 'ps1' && lastHitBoxes.length) {
      const cx = ((clientX - rect.left) / rect.width) * canvas.width;
      const cy = ((clientY - rect.top) / rect.height) * canvas.height;
      // Iterate front-to-back (reverse of depth-sorted render order)
      for (let i = lastHitBoxes.length - 1; i >= 0; i--) {
        const b = lastHitBoxes[i];
        if (Math.abs(cx - b.sx) <= b.halfW && cy >= b.syTop && cy <= b.syBot) {
          return b.pc;
        }
      }
      // Fallback: nearest center within 26px
      let best = null, bestD = 26;
      for (let i = lastHitBoxes.length - 1; i >= 0; i--) {
        const b = lastHitBoxes[i];
        const midY = (b.syTop + b.syBot) * 0.5;
        const d = Math.hypot(cx - b.sx, cy - midY);
        if (d < bestD) { bestD = d; best = b.pc; }
      }
      return best;
    }

    const gx = ((clientX - rect.left) / rect.width) * 64;
    const gy = ((clientY - rect.top) / rect.height) * 64;
    let best = null, bestD = 4.2;
    for (const pc of match.pieces) {
      const d = Math.hypot(pc.x - gx, pc.y - gy);
      if (d < bestD) { bestD = d; best = pc; }
    }
    return best;
  }

  const FieldCanvas = { renderMatchCanvas, hitTestPiece, getViewMode, setViewMode, toggleViewMode };
  if (typeof module !== 'undefined' && module.exports) module.exports = FieldCanvas;
  else global.FieldCanvas = FieldCanvas;
})(typeof window !== 'undefined' ? window : globalThis);
