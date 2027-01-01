/* ============================================================================
   ICBL BATTLEBALL v3 — PS2-ERA REAL 3D STADIUM & TACTICAL ENGINE (Three.js)
   Armored Halo/Stormtrooper Warriors · Jetpacks · Bladed Cestas · 3 Gold Balls
   24 Unique 3D Stadiums · Instanced Crowd · Cartoon Gore Particles · NCAA 2004 HUD
   ============================================================================ */
(function (global) {
  'use strict';

  const GRID = 16;
  const HALF = GRID / 2; // 8

  let renderer = null;
  let scene = null;
  let camera = null;
  let hudCanvas = null;
  let hudCtx = null;
  let mountEl = null;
  let animId = null;
  let currentMatch = null;
  let builtStadiumKey = null;
  let camMode = 'action'; // 'action' | 'topdown'
  let webglAvailable = null;

  // Dynamic 3D scene groups
  let stadiumGroup = null;
  let highlightGroup = null;
  let weatherPoints = null;
  let weatherKind = null;
  let crowdMesh = null;
  let crowdCheerTimer = 0;

  // Entities synced with match
  const pieceMeshes = new Map(); // pieceId -> { group, visualPos, targetPos, jumpArc, hitAnim, hpFill, selRing, surgeRing, flames }
  const ballMeshes = [];         // 3 gold ball meshes
  const particles = [];          // 3D blood droplets & armor sparks
  const floatingPopups = [];     // 2D projected d20/gore popups
  const seenEffectIds = new Set();

  // Cached shared geometries & textures
  const jerseyTexCache = new Map();
  let sharedGeos = null;
  let raycaster = null;
  let groundPlane = null;
  let camLookTarget = null;
  let camPosTarget = null;
  let lastTime = 0;

  function checkWebGL() {
    if (webglAvailable !== null) return webglAvailable;
    if (!global.THREE) { webglAvailable = false; return false; }
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl');
      webglAvailable = !!gl;
    } catch (_) {
      webglAvailable = false;
    }
    return webglAvailable;
  }

  function tileToWorld(gx, gy) {
    return { x: gx - HALF + 0.5, z: gy - HALF + 0.5 };
  }

  function worldToTile(wx, wz) {
    return {
      gx: Math.floor(wx + HALF),
      gy: Math.floor(wz + HALF)
    };
  }

  let toonGradient = null;
  let outlineMat = null;
  const toonMatCache = new Map();

  function getToonGradient() {
    if (toonGradient) return toonGradient;
    const T = global.THREE;
    const data = new Uint8Array([95, 95, 95, 255, 180, 180, 180, 255, 255, 255, 255, 255]);
    toonGradient = new T.DataTexture(data, 3, 1, T.RGBAFormat);
    toonGradient.minFilter = T.NearestFilter;
    toonGradient.magFilter = T.NearestFilter;
    toonGradient.needsUpdate = true;
    return toonGradient;
  }

  function getToonMat(colorHex) {
    const key = String(colorHex || '#1D4ED8');
    if (toonMatCache.has(key)) return toonMatCache.get(key);
    const mat = new global.THREE.MeshToonMaterial({ color: key, gradientMap: getToonGradient() });
    toonMatCache.set(key, mat);
    return mat;
  }

  function getOutlineMat() {
    if (!outlineMat) {
      outlineMat = new global.THREE.MeshBasicMaterial({ color: 0x090D16, side: global.THREE.BackSide });
    }
    return outlineMat;
  }

  function initSharedGeos() {
    if (sharedGeos) return;
    const T = global.THREE;
    sharedGeos = {
      shadow: new T.CircleGeometry(0.44, 16),
      limb: new T.CapsuleGeometry(0.082, 0.22, 4, 10),
      arm: new T.CapsuleGeometry(0.068, 0.20, 4, 10),
      torso: new T.CylinderGeometry(0.28, 0.20, 0.54, 12),
      chestPlate: new T.PlaneGeometry(0.34, 0.34),
      pauldron: new T.SphereGeometry(0.165, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.65),
      helmet: new T.SphereGeometry(0.205, 14, 12),
      chinGuard: new T.CylinderGeometry(0.16, 0.13, 0.12, 10),
      visor: new T.CylinderGeometry(0.212, 0.202, 0.115, 14, 1, true, -Math.PI * 0.38, Math.PI * 0.76),
      jetpack: new T.CapsuleGeometry(0.115, 0.18, 4, 10),
      thruster: new T.CylinderGeometry(0.055, 0.085, 0.15, 8),
      flame: new T.ConeGeometry(0.085, 0.38, 8),
      cestaArc: new T.TorusGeometry(0.20, 0.036, 6, 12, Math.PI * 0.78),
      cestaBlade: new T.BoxGeometry(0.04, 0.36, 0.11),
      ring: new T.RingGeometry(0.42, 0.52, 22),
      ball: new T.SphereGeometry(0.24, 16, 12),
      ballHalo: new T.RingGeometry(0.25, 0.38, 16),
      particle: new T.SphereGeometry(0.065, 6, 6),
      tileHL: new T.PlaneGeometry(0.92, 0.92)
    };
  }

  function getJerseyTexture(primaryHex, accentHex, numStr) {
    const key = primaryHex + '|' + accentHex + '|' + numStr;
    if (jerseyTexCache.has(key)) return jerseyTexCache.get(key);
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = primaryHex || '#1D4ED8';
    ctx.fillRect(0, 0, 128, 128);
    // Armor chest plate paneling lines (Halo / Stormtrooper vibe)
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, 96, 128, 32);
    ctx.fillStyle = accentHex || '#F8FAFC';
    ctx.fillRect(0, 0, 128, 12);
    ctx.fillRect(10, 92, 108, 6);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 14, 112, 76);
    // Big high-contrast jersey number
    ctx.font = '900 62px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#090D16';
    ctx.strokeText(numStr, 64, 56);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(numStr, 64, 56);
    const tex = new global.THREE.CanvasTexture(c);
    jerseyTexCache.set(key, tex);
    return tex;
  }

  function makeFieldTexture(stadium, match) {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 1024;
    const ctx = c.getContext('2d');
    const tilePx = 1024 / GRID; // 64px per tactical square

    // Mowed turf pattern
    for (let gy = 0; gy < GRID; gy++) {
      for (let gx = 0; gx < GRID; gx++) {
        let dark = false;
        if (stadium.turf === 'checker') dark = (gx + gy) % 2 === 1;
        else dark = gy % 2 === 1;
        ctx.fillStyle = dark ? (stadium.turfB || '#17612E') : (stadium.turfA || '#227C3C');
        ctx.fillRect(gx * tilePx, gy * tilePx, tilePx, tilePx);
      }
    }

    // Worn dirt or snow dusting
    if (stadium.turf === 'worn') {
      ctx.fillStyle = stadium.sky === 'desert' ? 'rgba(176, 122, 64, 0.36)' : 'rgba(116, 86, 52, 0.30)';
      [[8,8,2.8],[4,10,1.6],[12,6,1.6],[8,2,1.8],[8,14,1.8]].forEach(([x, y, r]) => {
        ctx.beginPath(); ctx.arc(x * tilePx, y * tilePx, r * tilePx, 0, Math.PI * 2); ctx.fill();
      });
    } else if (stadium.turf === 'snow') {
      ctx.fillStyle = 'rgba(241, 245, 249, 0.32)';
      for (let i = 0; i < 36; i++) {
        const x = ((i * 73) % 100) / 100 * 1024;
        const y = ((i * 41) % 100) / 100 * 1024;
        ctx.beginPath(); ctx.arc(x, y, 24 + (i % 4) * 12, 0, Math.PI * 2); ctx.fill();
      }
    }

    // 4 Team-Colored Goal Creases
    const sideTeam = {};
    match.teams.forEach(tm => { tm.goalSides.forEach(s => { sideTeam[s] = tm; }); });
    const creases = [
      { side: 0, x: 5, y: 0, w: 6, h: 2.5, lx: 8, ly: 1.4 },
      { side: 1, x: 13.5, y: 5, w: 2.5, h: 6, lx: 14.6, ly: 8 },
      { side: 2, x: 5, y: 13.5, w: 6, h: 2.5, lx: 8, ly: 14.6 },
      { side: 3, x: 0, y: 5, w: 2.5, h: 6, lx: 1.4, ly: 8 }
    ];
    creases.forEach(cr => {
      const tm = sideTeam[cr.side];
      if (!tm) return;
      ctx.fillStyle = tm.primary + '55';
      ctx.fillRect(cr.x * tilePx, cr.y * tilePx, cr.w * tilePx, cr.h * tilePx);
      ctx.strokeStyle = tm.primary;
      ctx.lineWidth = 5;
      ctx.strokeRect(cr.x * tilePx, cr.y * tilePx, cr.w * tilePx, cr.h * tilePx);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 32px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tm.abbr, cr.lx * tilePx, cr.ly * tilePx);
    });

    // Crisp tactical 16x16 chessboard grid lines!
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= GRID; i++) {
      ctx.beginPath(); ctx.moveTo(i * tilePx, 0); ctx.lineTo(i * tilePx, 1024); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * tilePx); ctx.lineTo(1024, i * tilePx); ctx.stroke();
    }

    // Center circle & home emblem
    ctx.strokeStyle = match.isCrownClash ? '#FACC15' : 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(512, 512, tilePx * 2.2, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.30)';
    ctx.font = '900 68px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(match.isCrownClash ? '👑' : (stadium.teamId || 'ICBL'), 512, 512);

    // Outer white boundary
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 1016, 1016);

    const tex = new global.THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  function makeBannerTexture(text, bg, trim) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg || '#0F172A';
    ctx.fillRect(0, 0, 512, 64);
    ctx.strokeStyle = trim || '#FACC15';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 506, 58);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 28px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((text || 'ICBL BATTLEBALL').toUpperCase(), 256, 34);
    return new global.THREE.CanvasTexture(c);
  }

  // ==================== BUILD 3D STADIUM BOWL ====================
  function buildStadium3D(match) {
    const T = global.THREE;
    const stadium = global.BattleStadiums ? global.BattleStadiums.getStadiumForMatch(match) : {
      teamId: 'GSX', name: 'Southspan Park', city: 'Twinbridge', banner: 'SOUTHSPAN PARK',
      sky: 'day', turf: 'checker', turfA: '#23863F', turfB: '#1B6D32',
      wall: '#146B32', wallTrim: '#F5F1E3', seats: ['#1C8C43', '#F5F1E3'],
      crowdColors: ['#22C55E', '#F5F1E3', '#FACC15'], crowdDensity: 0.9, prop: 'bridge', lights: false
    };
    const key = stadium.teamId + '|' + match.id;
    if (builtStadiumKey === key && stadiumGroup) return stadium;
    builtStadiumKey = key;

    if (stadiumGroup) scene.remove(stadiumGroup);
    stadiumGroup = new T.Group();
    scene.add(stadiumGroup);

    // Sky color & fog
    const skyColors = {
      day: 0x4A98E0, dusk: 0x7A3A5A, night: 0x091124,
      overcast: 0x5B6C7D, desert: 0xB84E1F, dome: 0x101829
    };
    const bgHex = skyColors[stadium.sky] || 0x4A98E0;
    scene.background = new T.Color(bgHex);
    scene.fog = new T.Fog(bgHex, 26, 62);

    // Lighting tailored to time of day
    const hemi = new T.HemisphereLight(
      stadium.sky === 'night' ? 0x60A5FA : stadium.sky === 'desert' ? 0xFDBA74 : 0xFFFFFF,
      0x1E3A24,
      stadium.sky === 'night' ? 0.72 : 0.95
    );
    stadiumGroup.add(hemi);

    const sun = new T.DirectionalLight(
      stadium.sky === 'dusk' || stadium.sky === 'desert' ? 0xFFD08A : 0xFFFFFF,
      stadium.sky === 'night' ? 0.75 : 1.05
    );
    sun.position.set(10, 18, 12);
    stadiumGroup.add(sun);

    // Field Mesh (16x16 world units)
    const fieldGeo = new T.PlaneGeometry(GRID, GRID);
    const fieldMat = new T.MeshLambertMaterial({ map: makeFieldTexture(stadium, match) });
    const fieldMesh = new T.Mesh(fieldGeo, fieldMat);
    fieldMesh.rotation.x = -Math.PI / 2;
    stadiumGroup.add(fieldMesh);

    // Outer stadium apron
    const apron = new T.Mesh(
      new T.PlaneGeometry(GRID + 12, GRID + 12),
      new T.MeshLambertMaterial({ color: 0x1F2937 })
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.04;
    stadiumGroup.add(apron);

    // 4 3D Soccer-Style Goals
    const sideTeam = {};
    match.teams.forEach(tm => { tm.goalSides.forEach(s => { sideTeam[s] = tm; }); });
    const goalDefs = [
      { side: 0, x: 0, z: -8.35, rotY: 0 },
      { side: 1, x: 8.35, z: 0, rotY: -Math.PI / 2 },
      { side: 2, x: 0, z: 8.35, rotY: Math.PI },
      { side: 3, x: -8.35, z: 0, rotY: Math.PI / 2 }
    ];
    const postMat = new T.MeshStandardMaterial({ color: 0xFFFFFF, roughness: 0.3, metalness: 0.4 });
    goalDefs.forEach(gd => {
      const tm = sideTeam[gd.side];
      if (!tm) return;
      const g = new T.Group();
      const postGeo = new T.CylinderGeometry(0.08, 0.08, 1.5, 8);
      const pL = new T.Mesh(postGeo, postMat); pL.position.set(-2, 0.75, 0.35);
      const pR = new T.Mesh(postGeo, postMat); pR.position.set(2, 0.75, 0.35);
      const bar = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 4.16, 8), postMat);
      bar.rotation.z = Math.PI / 2; bar.position.set(0, 1.5, 0.35);
      const netMat = new T.MeshLambertMaterial({ color: tm.primary, transparent: true, opacity: 0.48, side: T.DoubleSide });
      const backNet = new T.Mesh(new T.PlaneGeometry(4, 1.5), netMat);
      backNet.position.set(0, 0.75, -0.35);
      const topNet = new T.Mesh(new T.PlaneGeometry(4, 0.7), netMat);
      topNet.rotation.x = Math.PI / 2; topNet.position.set(0, 1.5, 0);
      g.add(pL, pR, bar, backNet, topNet);
      g.position.set(gd.x, 0, gd.z);
      g.rotation.y = gd.rotY;
      stadiumGroup.add(g);
    });

    // Stadium Retaining Walls + Tiered Bleachers
    const wallMat = new T.MeshLambertMaterial({ color: stadium.wall || '#1E293B' });
    const trimMat = new T.MeshLambertMaterial({ color: stadium.wallTrim || '#E2E8F0' });
    const seatMat = new T.MeshLambertMaterial({ color: (stadium.seats && stadium.seats[0]) || '#334155' });

    const wallSpecs = [
      { x: 0, z: -9.4, w: 20, d: 0.6, rotY: 0 },
      { x: 0, z: 9.4,  w: 20, d: 0.6, rotY: Math.PI },
      { x: -9.4, z: 0, w: 20, d: 0.6, rotY: Math.PI / 2 },
      { x: 9.4, z: 0,  w: 20, d: 0.6, rotY: -Math.PI / 2 }
    ];
    wallSpecs.forEach((ws, idx) => {
      const wg = new T.Group();
      const wall = new T.Mesh(new T.BoxGeometry(ws.w, 1.2, ws.d), wallMat);
      wall.position.y = 0.6;
      const rail = new T.Mesh(new T.BoxGeometry(ws.w + 0.1, 0.16, ws.d + 0.1), trimMat);
      rail.position.y = 1.25;
      // 3 Bleacher Tiers behind wall
      for (let t = 0; t < 3; t++) {
        const tier = new T.Mesh(new T.BoxGeometry(ws.w + 2, 0.85, 1.2), seatMat);
        tier.position.set(0, 1.5 + t * 0.85, -1.0 - t * 1.15);
        wg.add(tier);
      }
      // North wall gets the big stadium banner board!
      if (idx === 0) {
        const bMat = new T.MeshBasicMaterial({ map: makeBannerTexture(stadium.banner || stadium.name, '#0F172A', stadium.wallTrim) });
        const bMesh = new T.Mesh(new T.PlaneGeometry(11, 1.1), bMat);
        bMesh.position.set(0, 0.66, 0.33);
        wg.add(bMesh);
      }
      wg.add(wall, rail);
      wg.position.set(ws.x, 0, ws.z);
      wg.rotation.y = ws.rotY;
      stadiumGroup.add(wg);
    });

    // InstancedMesh Crowd (1 draw call for ~720 spectators around the bowl!)
    const crowdGeo = new T.BoxGeometry(0.28, 0.42, 0.24);
    const crowdMat = new T.MeshLambertMaterial({ color: 0xFFFFFF });
    const count = 720;
    crowdMesh = new T.InstancedMesh(crowdGeo, crowdMat, count);
    const dummy = new T.Object3D();
    const col = new T.Color();
    const palette = stadium.crowdColors || ['#FFFFFF', '#FDE047', '#38BDF8'];
    let idx = 0;
    for (let side = 0; side < 4; side++) {
      for (let tier = 0; tier < 3; tier++) {
        for (let i = 0; i < 60 && idx < count; i++) {
          const along = -9.2 + (i / 59) * 18.4;
          const distOut = 10.4 + tier * 1.15;
          const y = 2.05 + tier * 0.85;
          if (side === 0) dummy.position.set(along, y, -distOut);
          else if (side === 1) dummy.position.set(distOut, y, along);
          else if (side === 2) dummy.position.set(along, y, distOut);
          else dummy.position.set(-distOut, y, along);
          dummy.updateMatrix();
          crowdMesh.setMatrixAt(idx, dummy.matrix);
          col.set(palette[(idx * 7 + tier) % palette.length]);
          crowdMesh.setColorAt(idx, col);
          idx++;
        }
      }
    }
    crowdMesh.instanceMatrix.needsUpdate = true;
    if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
    stadiumGroup.add(crowdMesh);

    // 4 Corner Stadium Light Towers
    const towerCoords = [[-11, -11], [11, -11], [-11, 11], [11, 11]];
    const poleMat = new T.MeshLambertMaterial({ color: 0x334155 });
    const bulbMat = new T.MeshBasicMaterial({ color: stadium.lights || stadium.sky === 'night' ? 0xFEF9C3 : 0xCBD5E1 });
    towerCoords.forEach(([tx, tz]) => {
      const pole = new T.Mesh(new T.CylinderGeometry(0.18, 0.28, 9.5, 6), poleMat);
      pole.position.set(tx, 4.75, tz);
      const bank = new T.Mesh(new T.BoxGeometry(2.2, 0.9, 0.4), bulbMat);
      bank.position.set(tx, 9.4, tz);
      bank.lookAt(0, 0, 0);
      stadiumGroup.add(pole, bank);
    });

    // Signature 3D Stadium Props behind North stands!
    buildSignatureProp3D(stadiumGroup, stadium);

    // 3D Weather (Snow or Rain)
    weatherPoints = null;
    weatherKind = null;
    if (stadium.turf === 'snow' || (stadium.sky === 'overcast' && stadium.prop === 'lighthouse')) {
      weatherKind = stadium.turf === 'snow' ? 'snow' : 'rain';
      const wCount = 260;
      const positions = new Float32Array(wCount * 3);
      for (let i = 0; i < wCount; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 24;
        positions[i * 3 + 1] = Math.random() * 12;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 24;
      }
      const wGeo = new T.BufferGeometry();
      wGeo.setAttribute('position', new T.BufferAttribute(positions, 3));
      const wMat = new T.PointsMaterial({
        color: weatherKind === 'snow' ? 0xFFFFFF : 0x93C5FD,
        size: weatherKind === 'snow' ? 0.18 : 0.14,
        transparent: true,
        opacity: 0.78
      });
      weatherPoints = new T.Points(wGeo, wMat);
      stadiumGroup.add(weatherPoints);
    }

    return stadium;
  }

  function buildSignatureProp3D(parent, stadium) {
    const T = global.THREE;
    const p = stadium.prop;
    const zBack = -15.5;

    if (p === 'bridge') {
      const mat = new T.MeshLambertMaterial({ color: stadium.wall || '#166534' });
      const deck = new T.Mesh(new T.BoxGeometry(26, 0.5, 1.2), mat);
      deck.position.set(0, 5.2, zBack);
      const t1 = new T.Mesh(new T.BoxGeometry(0.8, 9, 0.8), mat); t1.position.set(-6, 5.5, zBack);
      const t2 = new T.Mesh(new T.BoxGeometry(0.8, 9, 0.8), mat); t2.position.set(6, 5.5, zBack);
      parent.add(deck, t1, t2);
    } else if (p === 'water_tower' || p === 'mesa') {
      const mesaMat = new T.MeshLambertMaterial({ color: 0x7C2D12 });
      const m1 = new T.Mesh(new T.BoxGeometry(8, 5, 4), mesaMat); m1.position.set(-7, 2.5, zBack - 2);
      const m2 = new T.Mesh(new T.BoxGeometry(7, 6.2, 4), mesaMat); m2.position.set(7.5, 3.1, zBack - 2);
      parent.add(m1, m2);
      if (p === 'water_tower') {
        const wood = new T.MeshLambertMaterial({ color: 0x5C3A21 });
        const tank = new T.Mesh(new T.CylinderGeometry(1.4, 1.4, 2.2, 10), wood);
        tank.position.set(2.5, 6.6, zBack);
        const roof = new T.Mesh(new T.ConeGeometry(1.6, 1.2, 10), new T.MeshLambertMaterial({ color: 0x2A1810 }));
        roof.position.set(2.5, 8.3, zBack);
        const legs = new T.Mesh(new T.CylinderGeometry(0.6, 1.2, 4.5, 6), wood);
        legs.position.set(2.5, 3.3, zBack);
        parent.add(tank, roof, legs);
      }
    } else if (p === 'smokestacks' || p === 'foundry' || p === 'milltowers') {
      const iron = new T.MeshLambertMaterial({ color: 0x27272A });
      [-5, 0, 5].forEach((x, i) => {
        const st = new T.Mesh(new T.CylinderGeometry(0.45, 0.7, 7 + i * 1.2, 8), iron);
        st.position.set(x, 4.5, zBack);
        parent.add(st);
      });
    } else if (p === 'ferris') {
      const wheel = new T.Mesh(new T.TorusGeometry(3.2, 0.22, 8, 18), new T.MeshBasicMaterial({ color: 0xFACC15 }));
      wheel.position.set(2, 7.2, zBack);
      parent.add(wheel);
    } else if (p === 'lighthouse' || p === 'harbor_cranes') {
      const lh = new T.Mesh(new T.CylinderGeometry(0.65, 1.1, 8.5, 10), new T.MeshLambertMaterial({ color: 0xE2E8F0 }));
      lh.position.set(5, 4.25, zBack);
      const lamp = new T.Mesh(new T.SphereGeometry(0.6, 8, 8), new T.MeshBasicMaterial({ color: 0xFEF08A }));
      lamp.position.set(5, 8.8, zBack);
      parent.add(lh, lamp);
    } else if (p === 'dome_ribs' || p === 'neon_dome') {
      const ribMat = new T.MeshLambertMaterial({ color: stadium.wallTrim || '#E2E8F0' });
      for (let i = -2; i <= 2; i++) {
        const arch = new T.Mesh(new T.TorusGeometry(13, 0.22, 6, 20, Math.PI), ribMat);
        arch.position.set(0, 1.5, i * 4.5);
        parent.add(arch);
      }
    } else {
      // Classic giant Jumbotron scoreboard tower behind North stands
      const jb = new T.Mesh(new T.BoxGeometry(8, 3.2, 0.8), new T.MeshLambertMaterial({ color: 0x0F172A }));
      jb.position.set(0, 6.8, zBack + 1.5);
      const frame = new T.Mesh(new T.BoxGeometry(8.3, 3.5, 0.6), new T.MeshLambertMaterial({ color: stadium.wallTrim || '#FACC15' }));
      frame.position.set(0, 6.8, zBack + 1.3);
      parent.add(frame, jb);
    }
  }

  // ==================== SMOOTH CEL-SHADED HALO/STORMTROOPER PLAYER MODEL ====================
  function addInkedMesh(parent, geo, mat, scaleOut) {
    const T = global.THREE;
    const mesh = new T.Mesh(geo, mat);
    parent.add(mesh);
    if (scaleOut) {
      const out = new T.Mesh(geo, getOutlineMat());
      out.scale.setScalar(scaleOut);
      mesh.add(out);
    }
    return mesh;
  }

  function createPlayerModel(pc, tm) {
    const T = global.THREE;
    initSharedGeos();
    const g = new T.Group();
    const isGoalie = pc.pos === 'G';

    const priMat = getToonMat(tm.primary || '#1D4ED8');
    const secMat = getToonMat(tm.secondary || '#E2E8F0');
    const accMat = getToonMat(tm.accent || '#FACC15');
    const darkMat = getToonMat('#18181B');
    const visorMat = new T.MeshStandardMaterial({
      color: tm.isUser ? 0x38BDF8 : 0xFACC15,
      emissive: tm.isUser ? 0x0284C7 : 0xB45309,
      emissiveIntensity: 0.45,
      metalness: 0.88,
      roughness: 0.14
    });
    const bladeMat = new T.MeshStandardMaterial({ color: 0xF1F5F9, metalness: 0.9, roughness: 0.18 });

    // Ground contact shadow
    const sh = new T.Mesh(sharedGeos.shadow, new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42 }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02;
    g.add(sh);

    // Selection & Surge rings
    const selRing = new T.Mesh(sharedGeos.ring, new T.MeshBasicMaterial({ color: 0x38BDF8, side: T.DoubleSide }));
    selRing.rotation.x = -Math.PI / 2; selRing.position.y = 0.05; selRing.visible = false;
    g.add(selRing);

    const surgeRing = new T.Mesh(sharedGeos.ring, new T.MeshBasicMaterial({ color: 0xFACC15, side: T.DoubleSide }));
    surgeRing.rotation.x = -Math.PI / 2; surgeRing.position.y = 0.06; surgeRing.scale.set(1.22, 1.22, 1); surgeRing.visible = false;
    g.add(surgeRing);

    const body = new T.Group();
    g.add(body);

    // Articulated Left & Right Armored Legs (CapsuleGeometry!)
    const legLPivot = new T.Group(); legLPivot.position.set(-0.13, 0.42, 0);
    const legL = addInkedMesh(legLPivot, sharedGeos.limb, secMat, 1.09); legL.position.y = -0.20;
    const legRPivot = new T.Group(); legRPivot.position.set(0.13, 0.42, 0);
    const legR = addInkedMesh(legRPivot, sharedGeos.limb, secMat, 1.09); legR.position.y = -0.20;
    body.add(legLPivot, legRPivot);

    // Sculpted Tapered Armored Torso (CylinderGeometry + Ink Outline)
    const torso = addInkedMesh(body, sharedGeos.torso, priMat, 1.07);
    torso.position.y = 0.70;
    if (isGoalie) torso.scale.set(1.16, 1.06, 1.12);

    // Crisp Readable Jersey Numbers on BOTH Chest & Back!
    const numStr = String(pc.player && pc.player.num !== undefined ? pc.player.num : 0);
    const jTex = getJerseyTexture(tm.primary, tm.accent || tm.secondary, numStr);
    const jMat = new T.MeshBasicMaterial({ map: jTex });
    const frontNum = new T.Mesh(sharedGeos.chestPlate, jMat);
    frontNum.position.set(0, 0.71, 0.255);
    const backNum = new T.Mesh(sharedGeos.chestPlate, jMat);
    backNum.position.set(0, 0.71, -0.255);
    backNum.rotation.y = Math.PI;
    body.add(frontNum, backNum);

    // Shaped Dome Shoulder Pauldrons
    const pL = addInkedMesh(body, sharedGeos.pauldron, isGoalie ? accMat : secMat, 1.08);
    pL.position.set(-0.31, 0.88, 0); pL.rotation.z = 0.35;
    const pR = addInkedMesh(body, sharedGeos.pauldron, isGoalie ? accMat : secMat, 1.08);
    pR.position.set(0.31, 0.88, 0); pR.rotation.z = -0.35;

    // Articulated Left & Right Arms
    const armLPivot = new T.Group(); armLPivot.position.set(-0.33, 0.84, 0);
    const armL = addInkedMesh(armLPivot, sharedGeos.arm, darkMat, 1.08); armL.position.y = -0.18;
    const armRPivot = new T.Group(); armRPivot.position.set(0.33, 0.84, 0);
    const armR = addInkedMesh(armRPivot, sharedGeos.arm, darkMat, 1.08); armR.position.y = -0.18;

    // Curved Bladed Jai Alai Cesta Scoop Stick attached to Right Arm!
    const cesta = new T.Group();
    const arc = addInkedMesh(cesta, sharedGeos.cestaArc, priMat, 1.08);
    arc.rotation.y = Math.PI / 2;
    const blade = new T.Mesh(sharedGeos.cestaBlade, bladeMat);
    blade.position.set(0.05, 0.08, 0.18);
    cesta.add(blade);
    cesta.position.set(0.04, -0.28, 0.18);
    cesta.rotation.x = 0.45;
    armRPivot.add(cesta);
    body.add(armLPivot, armRPivot);

    // Rounded Halo/Stormtrooper Helmet + Chin Guard + Glossy Curved Visor!
    const helm = addInkedMesh(body, sharedGeos.helmet, isGoalie ? secMat : priMat, 1.08);
    helm.position.y = 1.15;
    const chin = new T.Mesh(sharedGeos.chinGuard, darkMat);
    chin.position.set(0, 1.02, 0.04);
    const visor = new T.Mesh(sharedGeos.visor, visorMat);
    visor.position.set(0, 1.15, 0.01);
    body.add(chin, visor);

    // Rounded Twin-Thruster Jetpack on Back
    const jp = addInkedMesh(body, sharedGeos.jetpack, darkMat, 1.07);
    jp.position.set(0, 0.74, -0.30);
    const thL = new T.Mesh(sharedGeos.thruster, secMat); thL.position.set(-0.09, 0.56, -0.31);
    const thR = new T.Mesh(sharedGeos.thruster, secMat); thR.position.set(0.09, 0.56, -0.31);
    const flameMat = new T.MeshBasicMaterial({ color: 0xFB923C });
    const flL = new T.Mesh(sharedGeos.flame, flameMat); flL.rotation.x = Math.PI; flL.position.set(-0.09, 0.30, -0.31); flL.visible = false;
    const flR = new T.Mesh(sharedGeos.flame, flameMat); flR.rotation.x = Math.PI; flR.position.set(0.09, 0.30, -0.31); flR.visible = false;
    body.add(thL, thR, flL, flR);

    const wp = tileToWorld(pc.x, pc.y);
    g.position.set(wp.x, 0, wp.z);
    g.lookAt(0, 0, 0);

    return {
      group: g,
      body,
      legLPivot,
      legRPivot,
      armLPivot,
      armRPivot,
      selRing,
      surgeRing,
      flames: [flL, flR],
      visualPos: new T.Vector3(wp.x, 0, wp.z),
      targetPos: new T.Vector3(wp.x, 0, wp.z),
      phase: (pc.teamSlot * 1.3 + (pc.player.num || 0) * 0.37) % 6.28,
      jumpTimer: 0,
      slashTimer: 0
    };
  }

  // ==================== PARTICLES (BLOOD SPRAYS & ARMOR SPARKS) ====================
  function spawnBurst(wx, wz, kind) {
    const T = global.THREE;
    initSharedGeos();
    const count = kind === 'ko' ? 28 : kind === 'blood' ? 18 : 12;
    for (let i = 0; i < count; i++) {
      const isBlood = (kind === 'blood' || kind === 'ko') && (i % 3 !== 0);
      const col = isBlood ? 0xDC2626 : (i % 2 === 0 ? 0xFACC15 : 0xFB923C);
      const m = new T.Mesh(sharedGeos.particle, new T.MeshBasicMaterial({ color: col }));
      m.position.set(wx, 0.75, wz);
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 3.4;
      scene.add(m);
      particles.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 2.2 + Math.random() * 3.5,
        vz: Math.sin(ang) * spd,
        life: 0.75 + Math.random() * 0.45
      });
    }
  }

  // ==================== TACTICAL HIGHLIGHT TILES ====================
  function rebuildHighlights(match) {
    const T = global.THREE;
    const BT = global.BattleTactics;
    if (!highlightGroup || !BT) return;
    while (highlightGroup.children.length) highlightGroup.remove(highlightGroup.children[0]);

    if (!BT.isHumanTurn(match) || !match.selectedId) return;
    const pc = match.pieces.find(p => p.id === match.selectedId && !p.ko);
    if (!pc || pc.teamSlot !== match.activeSlot) return;

    const addTile = (gx, gy, colorHex, opacity) => {
      const wp = tileToWorld(gx, gy);
      const m = new T.Mesh(
        sharedGeos.tileHL,
        new T.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: opacity || 0.46, depthWrite: false })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(wp.x, 0.035, wp.z);
      highlightGroup.add(m);
    };

    const mode = match.actionMode || 'move';
    if (mode === 'move') {
      BT.getReachableMoveTiles(match, pc).forEach(t => addTile(t.x, t.y, 0x22C55E, 0.42));
    } else if (mode === 'jetpack') {
      BT.getJetpackTiles(match, pc).forEach(t => addTile(t.x, t.y, 0xFACC15, 0.56));
    } else if (mode === 'blade' || mode === 'tackle') {
      BT.getAdjacentEnemies(match, pc).forEach(e => addTile(e.x, e.y, 0xEF4444, 0.65));
    } else if (mode === 'scoop') {
      BT.getScoopTargets(match, pc).forEach(t => addTile(t.x, t.y, 0x38BDF8, 0.62));
    } else if (mode === 'throw') {
      BT.getThrowTargets(match, pc).forEach(t => {
        if (t.kind === 'goal') {
          t.goal.cells.forEach(([cx, cy]) => addTile(cx, cy, 0xFACC15, 0.70));
        } else {
          addTile(t.x, t.y, 0x38BDF8, 0.60);
        }
      });
    }
  }

  // ==================== SYNC MATCH STATE TO 3D SCENE ====================
  function syncMatch(match) {
    if (!match || !scene) return;
    currentMatch = match;
    const T = global.THREE;
    initSharedGeos();
    buildStadium3D(match);

    // Sync pieces
    const liveIds = new Set();
    match.pieces.forEach(pc => {
      liveIds.add(pc.id);
      const tm = match.teams[pc.teamSlot];
      let entry = pieceMeshes.get(pc.id);
      if (!entry) {
        entry = createPlayerModel(pc, tm);
        scene.add(entry.group);
        pieceMeshes.set(pc.id, entry);
      }
      const wp = tileToWorld(pc.x, pc.y);
      entry.targetPos.set(wp.x, 0, wp.z);
      entry.selRing.visible = !pc.ko && (pc.id === match.selectedId);
      entry.surgeRing.visible = !pc.ko && pc.surgeTurns > 0;
      if (pc.ko) {
        entry.body.rotation.x = Math.PI / 2;
        entry.body.position.y = 0.16;
        entry.group.visible = false; // Stretchered off the field!
      } else {
        entry.group.visible = true;
        entry.body.rotation.x = 0;
      }
    });
    for (const [id, entry] of pieceMeshes.entries()) {
      if (!liveIds.has(id)) {
        scene.remove(entry.group);
        pieceMeshes.delete(id);
      }
    }

    // Sync 3 Gold Balls
    while (ballMeshes.length < 3) {
      const bm = new T.Group();
      const sphere = new T.Mesh(
        sharedGeos.ball,
        new T.MeshStandardMaterial({ color: 0xFFD700, emissive: 0xB45309, emissiveIntensity: 0.45, metalness: 0.85, roughness: 0.18 })
      );
      const halo = new T.Mesh(
        sharedGeos.ballHalo,
        new T.MeshBasicMaterial({ color: 0xFDE047, transparent: true, opacity: 0.65, side: T.DoubleSide })
      );
      halo.rotation.x = -Math.PI / 2; halo.position.y = 0.04;
      bm.add(sphere, halo);
      scene.add(bm);
      ballMeshes.push({ group: bm, sphere, halo });
    }
    (match.balls || []).forEach((b, i) => {
      const bm = ballMeshes[i];
      if (!bm) return;
      if (b.holderId) {
        const pe = pieceMeshes.get(b.holderId);
        if (pe && pe.group.visible) {
          bm.group.position.set(pe.targetPos.x + 0.35, 0.85, pe.targetPos.z + 0.2);
          bm.halo.visible = false;
        }
      } else {
        const wp = tileToWorld(b.x, b.y);
        bm.group.position.set(wp.x, 0.28, wp.z);
        bm.halo.visible = true;
      }
    });

    // Process new effects for particles, animations, and 2D d20 popups
    (match.effects || []).forEach(ef => {
      if (!ef.id || seenEffectIds.has(ef.id)) return;
      seenEffectIds.add(ef.id);
      const wp = tileToWorld(ef.x !== undefined ? ef.x : (ef.x2 || 7), ef.y !== undefined ? ef.y : (ef.y2 || 7));
      if (ef.type === 'blood' || ef.type === 'ko' || ef.type === 'spark') {
        spawnBurst(wp.x, wp.z, ef.type);
      }
      if (ef.type === 'goal') {
        crowdCheerTimer = 2.0;
        spawnBurst(wp.x, wp.z, 'spark');
      }
      if (ef.type === 'jetpack' && ef.pieceId && pieceMeshes.has(ef.pieceId)) {
        pieceMeshes.get(ef.pieceId).jumpTimer = 0.65;
      }
      if (ef.text) {
        floatingPopups.push({
          wx: wp.x, wy: 1.8, wz: wp.z,
          text: ef.text,
          type: ef.type,
          life: 1.75
        });
      }
    });

    rebuildHighlights(match);
  }

  // ==================== NCAA 2004-STYLE OVERLAY HUD + d20 POPUPS ====================
  function drawOverlayHUD(dt) {
    if (!hudCtx || !hudCanvas || !currentMatch || !camera) return;
    const W = hudCanvas.width;
    const H = hudCanvas.height;
    hudCtx.clearRect(0, 0, W, H);

    const match = currentMatch;
    const stadium = global.BattleStadiums ? global.BattleStadiums.getStadiumForMatch(match) : { name: 'ICBL ARENA' };
    const activeTm = match.teams[match.activeSlot];

    // 1. Top-Left NCAA 2004-Style Metallic Blue Bevel Scoreboard
    const pad = 8;
    const boxW = Math.min(184, Math.round(W * 0.34));
    const hdrH = 22;
    const rowH = 18;
    const ftrH = 17;
    const boxH = hdrH + match.teams.length * rowH + ftrH;

    hudCtx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    hudCtx.fillRect(pad + 3, pad + 3, boxW, boxH);

    const hg = hudCtx.createLinearGradient(0, pad, 0, pad + hdrH);
    hg.addColorStop(0, '#2563EB'); hg.addColorStop(1, '#1E3A8A');
    hudCtx.fillStyle = hg;
    hudCtx.fillRect(pad, pad, boxW, hdrH);
    hudCtx.strokeStyle = '#93C5FD'; hudCtx.lineWidth = 1.5;
    hudCtx.strokeRect(pad, pad, boxW, hdrH);

    // OSN bug + Round + 3 Gold Balls icon
    hudCtx.fillStyle = '#DC2626';
    hudCtx.fillRect(pad + 4, pad + 4, 28, hdrH - 8);
    hudCtx.fillStyle = '#FFFFFF';
    hudCtx.font = '900 9px monospace';
    hudCtx.textAlign = 'center'; hudCtx.textBaseline = 'middle';
    hudCtx.fillText('OSN', pad + 18, pad + hdrH * 0.53);

    hudCtx.fillStyle = '#FDE047';
    hudCtx.font = '900 11px monospace';
    hudCtx.textAlign = 'left';
    hudCtx.fillText('R' + match.bout + '/' + match.maxBouts, pad + 38, pad + hdrH * 0.53);

    hudCtx.fillStyle = '#FDE047';
    hudCtx.textAlign = 'right';
    hudCtx.fillText('🟡×3', pad + boxW - 6, pad + hdrH * 0.53);

    // Team rows
    match.teams.forEach((tm, idx) => {
      const ry = pad + hdrH + idx * rowH;
      const isTurn = idx === match.activeSlot && !match.finished;
      hudCtx.fillStyle = isTurn ? 'rgba(30, 64, 175, 0.92)' : 'rgba(9, 15, 29, 0.86)';
      hudCtx.fillRect(pad, ry, boxW, rowH);
      hudCtx.fillStyle = tm.primary;
      hudCtx.fillRect(pad + 3, ry + 3, 5, rowH - 6);
      hudCtx.fillStyle = isTurn ? '#FDE047' : (tm.isUser ? '#93C5FD' : '#F8FAFC');
      hudCtx.font = '900 11px monospace';
      hudCtx.textAlign = 'left';
      hudCtx.fillText((isTurn ? '▶' : '') + tm.abbr + (tm.onFire ? '🔥' : ''), pad + 11, ry + rowH * 0.54);
      hudCtx.fillStyle = '#FFFFFF';
      hudCtx.font = '900 12px monospace';
      hudCtx.textAlign = 'right';
      hudCtx.fillText(String(tm.goals), pad + boxW - 7, ry + rowH * 0.54);
    });

    // Stadium footer strip
    const fy = pad + hdrH + match.teams.length * rowH;
    hudCtx.fillStyle = '#1D4ED8';
    hudCtx.fillRect(pad, fy, boxW, ftrH);
    hudCtx.fillStyle = '#FFFFFF';
    hudCtx.font = '900 9px monospace';
    hudCtx.textAlign = 'center';
    hudCtx.fillText((stadium.name || 'ICBL ARENA').toUpperCase().slice(0, 22), pad + boxW * 0.5, fy + ftrH * 0.54);
    hudCtx.strokeStyle = '#60A5FA'; hudCtx.lineWidth = 1.5;
    hudCtx.strokeRect(pad, pad, boxW, boxH);

    // 2. Top-Right Turn & Last d20 Roll Pill
    if (activeTm && !match.finished) {
      const turnTxt = activeTm.isUser && !match.autoPlay ? ('⭐ YOUR TURN (' + activeTm.abbr + ')') : ('🤖 ' + activeTm.abbr + ' TURN');
      hudCtx.font = '900 11px monospace';
      const tw = hudCtx.measureText(turnTxt).width + 16;
      hudCtx.fillStyle = activeTm.isUser && !match.autoPlay ? 'rgba(20, 83, 45, 0.92)' : 'rgba(15, 23, 42, 0.88)';
      hudCtx.fillRect(W - tw - 8, 8, tw, 22);
      hudCtx.strokeStyle = activeTm.isUser && !match.autoPlay ? '#4ADE80' : '#64748B';
      hudCtx.lineWidth = 1.5;
      hudCtx.strokeRect(W - tw - 8, 8, tw, 22);
      hudCtx.fillStyle = '#FFFFFF';
      hudCtx.textAlign = 'center';
      hudCtx.fillText(turnTxt, W - tw * 0.5 - 8, 20);
    }

    // 3. Selected Warrior Floating Label (projected from 3D)
    if (match.selectedId) {
      const pc = match.pieces.find(p => p.id === match.selectedId && !p.ko);
      const pe = pc && pieceMeshes.get(pc.id);
      if (pc && pe) {
        const v = pe.visualPos.clone();
        v.y += 1.65;
        v.project(camera);
        if (v.z < 1) {
          const sx = (v.x * 0.5 + 0.5) * W;
          const sy = (-v.y * 0.5 + 0.5) * H;
          const lbl = pc.pos + ' #' + pc.player.num + ' · MP ' + pc.mp + ' · AP ' + pc.ap + ' · HP ' + pc.hp + '/' + pc.maxHp;
          hudCtx.font = '900 10px monospace';
          const tw = hudCtx.measureText(lbl).width + 10;
          hudCtx.fillStyle = 'rgba(5, 10, 22, 0.90)';
          hudCtx.fillRect(sx - tw / 2, sy - 10, tw, 18);
          hudCtx.strokeStyle = '#38BDF8'; hudCtx.lineWidth = 1.2;
          hudCtx.strokeRect(sx - tw / 2, sy - 10, tw, 18);
          hudCtx.fillStyle = '#FFFFFF';
          hudCtx.textAlign = 'center';
          hudCtx.fillText(lbl, sx, sy);
        }
      }
    }

    // 4. Floating 3D-Projected d20 Roll & Gore Popups
    for (let i = floatingPopups.length - 1; i >= 0; i--) {
      const fp = floatingPopups[i];
      fp.life -= dt;
      fp.wy += dt * 0.85;
      if (fp.life <= 0) { floatingPopups.splice(i, 1); continue; }
      const v = new global.THREE.Vector3(fp.wx, fp.wy, fp.wz);
      v.project(camera);
      if (v.z > 1) continue;
      const sx = (v.x * 0.5 + 0.5) * W;
      const sy = (-v.y * 0.5 + 0.5) * H;
      hudCtx.save();
      hudCtx.globalAlpha = Math.min(1, fp.life * 1.4);
      hudCtx.font = '900 14px monospace';
      hudCtx.textAlign = 'center';
      hudCtx.lineWidth = 4;
      hudCtx.strokeStyle = '#000000';
      hudCtx.strokeText(fp.text, sx, sy);
      hudCtx.fillStyle = fp.type === 'blood' || fp.type === 'ko' ? '#F87171' : fp.type === 'goal' || fp.type === 'surge' ? '#FDE047' : '#FFFFFF';
      hudCtx.fillText(fp.text, sx, sy);
      hudCtx.restore();
    }
  }

  // ==================== ANIMATION LOOP ====================
  function animate(now) {
    animId = requestAnimationFrame(animate);
    if (!renderer || !scene || !camera) return;
    const dt = Math.min(0.05, (now - (lastTime || now)) / 1000);
    lastTime = now;

    // Smooth camera tracking
    if (currentMatch && camLookTarget && camPosTarget) {
      let focusX = 0, focusZ = 0;
      const sel = currentMatch.selectedId && pieceMeshes.get(currentMatch.selectedId);
      if (sel && sel.group.visible) {
        focusX = sel.visualPos.x * 0.45;
        focusZ = sel.visualPos.z * 0.45;
      }
      if (camMode === 'topdown') {
        camLookTarget.set(0, 0, 0);
        camPosTarget.set(0, 19.5, 5.2);
      } else {
        // Low behind-the-field PS2 NCAA 2004 angle!
        camLookTarget.set(focusX, 0.4, focusZ - 0.8);
        camPosTarget.set(focusX * 0.75, 9.8, 12.6 + focusZ * 0.25);
      }
      camera.position.lerp(camPosTarget, Math.min(1, dt * 4.5));
      camera.lookAt(camLookTarget);
    }

    // Animate smooth run cycle, facing direction, subtle idle bob & jetpack knight-jump flames
    for (const [, entry] of pieceMeshes.entries()) {
      const dx = entry.targetPos.x - entry.visualPos.x;
      const dz = entry.targetPos.z - entry.visualPos.z;
      const distSq = dx * dx + dz * dz;
      const moving = distSq > 0.0015;
      if (distSq > 0.0003) {
        entry.visualPos.lerp(entry.targetPos, Math.min(1, dt * 8.5));
        entry.group.position.x = entry.visualPos.x;
        entry.group.position.z = entry.visualPos.z;
        if (moving) {
          const targetYaw = Math.atan2(dx, dz);
          entry.group.rotation.y = targetYaw;
        }
      }
      if (entry.jumpTimer > 0) {
        entry.jumpTimer = Math.max(0, entry.jumpTimer - dt);
        const arc = Math.sin((entry.jumpTimer / 0.65) * Math.PI) * 2.6;
        entry.body.position.y = arc;
        entry.body.rotation.x = 0.22;
        entry.flames.forEach(f => { f.visible = true; f.scale.y = 0.85 + Math.random() * 0.65; });
      } else if (entry.group.visible) {
        entry.body.rotation.x = 0;
        entry.flames.forEach(f => { f.visible = false; });
        if (moving) {
          const stride = Math.sin(now * 0.022 + entry.phase);
          entry.body.position.y = Math.abs(stride) * 0.14;
          entry.legLPivot.rotation.x = stride * 0.72;
          entry.legRPivot.rotation.x = -stride * 0.72;
          entry.armLPivot.rotation.x = -stride * 0.55;
          entry.armRPivot.rotation.x = stride * 0.45;
        } else {
          const idle = Math.sin(now * 0.004 + entry.phase);
          entry.body.position.y = idle * 0.032;
          entry.legLPivot.rotation.x = 0;
          entry.legRPivot.rotation.x = 0;
          entry.armLPivot.rotation.x = idle * 0.08;
          entry.armRPivot.rotation.x = -0.15 + idle * 0.06;
        }
      }
    }

    // Spin & bob gold balls
    ballMeshes.forEach((bm, idx) => {
      bm.sphere.rotation.y += dt * 2.5;
      if (bm.halo.visible) bm.sphere.position.y = Math.sin(now * 0.005 + idx) * 0.08;
      else bm.sphere.position.y = 0;
    });

    // Update blood & armor spark particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        scene.remove(pt.mesh);
        particles.splice(i, 1);
        continue;
      }
      pt.vy -= 9.8 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      if (pt.mesh.position.y < 0.05) {
        pt.mesh.position.y = 0.05;
        pt.vy *= -0.35;
        pt.vx *= 0.6;
        pt.vz *= 0.6;
      }
    }

    // Weather particles
    if (weatherPoints) {
      const arr = weatherPoints.geometry.attributes.position.array;
      const spdY = weatherKind === 'snow' ? 1.6 : 9.5;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] -= spdY * dt;
        if (arr[i + 1] < 0) arr[i + 1] = 12;
      }
      weatherPoints.geometry.attributes.position.needsUpdate = true;
    }

    // Crowd cheer bounce on goals
    if (crowdMesh && crowdCheerTimer > 0) {
      crowdCheerTimer = Math.max(0, crowdCheerTimer - dt);
      crowdMesh.position.y = Math.abs(Math.sin(now * 0.02)) * 0.25;
    } else if (crowdMesh) {
      crowdMesh.position.y = 0;
    }

    renderer.render(scene, camera);
    drawOverlayHUD(dt);
  }

  // ==================== MOUNT / UNMOUNT / RAYCAST ====================
  function mount(containerEl, match) {
    if (!checkWebGL() || !containerEl) return false;
    const T = global.THREE;

    if (mountEl === containerEl && renderer) {
      syncMatch(match);
      return true;
    }
    unmount();
    mountEl = containerEl;
    mountEl.innerHTML = '';

    const rect = mountEl.getBoundingClientRect();
    const w = Math.max(300, Math.round(rect.width || 480));
    const h = Math.max(300, Math.round(rect.height || 480));

    renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    mountEl.appendChild(renderer.domElement);

    hudCanvas = document.createElement('canvas');
    hudCanvas.width = w;
    hudCanvas.height = h;
    hudCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
    mountEl.appendChild(hudCanvas);
    hudCtx = hudCanvas.getContext('2d');

    scene = new T.Scene();
    camera = new T.PerspectiveCamera(46, w / h, 0.5, 100);
    camera.position.set(0, 9.8, 12.6);
    camera.lookAt(0, 0, 0);

    camLookTarget = new T.Vector3(0, 0, 0);
    camPosTarget = new T.Vector3(0, 9.8, 12.6);
    raycaster = new T.Raycaster();
    groundPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);

    highlightGroup = new T.Group();
    scene.add(highlightGroup);
    builtStadiumKey = null;
    seenEffectIds.clear();
    floatingPopups.length = 0;

    syncMatch(match);
    lastTime = performance.now();
    animate(lastTime);
    return true;
  }

  function unmount() {
    if (animId) { cancelAnimationFrame(animId); animId = null; }
    if (renderer) {
      try { renderer.dispose(); } catch (_) {}
      renderer = null;
    }
    scene = null;
    camera = null;
    hudCanvas = null;
    hudCtx = null;
    mountEl = null;
    stadiumGroup = null;
    highlightGroup = null;
    crowdMesh = null;
    weatherPoints = null;
    pieceMeshes.clear();
    ballMeshes.length = 0;
    particles.length = 0;
    builtStadiumKey = null;
  }

  function handleTap(clientX, clientY) {
    if (!renderer || !camera || !raycaster || !currentMatch) return null;
    const rect = renderer.domElement.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera({ x: nx, y: ny }, camera);
    const hitPt = new global.THREE.Vector3();
    if (!raycaster.ray.intersectPlane(groundPlane, hitPt)) return null;
    const { gx, gy } = worldToTile(hitPt.x, hitPt.z);
    if (gx < 0 || gx >= GRID || gy < 0 || gy >= GRID) return null;
    const pc = global.BattleTactics ? global.BattleTactics.getPieceAt(currentMatch, gx, gy) : null;
    return { gx, gy, piece: pc };
  }

  function getCameraMode() { return camMode; }
  function setCameraMode(mode) {
    camMode = (mode === 'topdown') ? 'topdown' : 'action';
    return camMode;
  }
  function toggleCameraMode() {
    return setCameraMode(camMode === 'action' ? 'topdown' : 'action');
  }

  const Scene3D = {
    checkWebGL,
    mount,
    unmount,
    syncMatch,
    handleTap,
    getCameraMode,
    setCameraMode,
    toggleCameraMode
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Scene3D;
  else global.BattleScene3D = Scene3D;
})(typeof window !== 'undefined' ? window : globalThis);
