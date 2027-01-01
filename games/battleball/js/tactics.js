/* ============================================================================
   ICBL BATTLEBALL v3 — 16x16 TURN-BASED TACTICAL ENGINE
   Chess-like MP/AP · Knight-Jump Jetpacks · 3 Gold Balls · Bladed Cestas
   Baldur's Gate d20 Rolls · Cartoon Gore & KOs · 26 Surge & Star Powers
   ============================================================================ */
(function (global) {
  'use strict';

  const GRID = 16;
  const GOAL_SIDES = [
    { side: 0, label: 'NORTH', x: 7, y: 0,  cells: [[6,0],[7,0],[8,0],[9,0]],   crease: [5,0,10,2]  },
    { side: 1, label: 'EAST',  x: 15, y: 7, cells: [[15,6],[15,7],[15,8],[15,9]], crease: [13,5,15,10] },
    { side: 2, label: 'SOUTH', x: 7, y: 15, cells: [[6,15],[7,15],[8,15],[9,15]], crease: [5,13,10,15] },
    { side: 3, label: 'WEST',  x: 0, y: 7,  cells: [[0,6],[0,7],[0,8],[0,9]],    crease: [0,5,2,10]  }
  ];

  const KNIGHT_DELTAS = [
    [2,1],[2,-1],[-2,1],[-2,-1],[1,2],[1,-2],[-1,2],[-1,-2]
  ];

  const INJURY_LINES = [
    'visor shattered in a shower of sparks — med-droids haul them off on a hover-stretcher!',
    'armored shoulder plate sheared clean off — crimson mist on the turf, carried to the tunnel!',
    'took a bladed cesta right across the chest plate — OUT COLD and stretchered off!',
    'jetpack tank ruptured on impact — spinning into the boards, medics rush the field!',
    'helmet popped off like a bottle cap — cartoon stars spinning, DONE FOR THE MATCH!'
  ];

  function randInt(lo, hi) { return lo + Math.floor(Math.random() * (hi - lo + 1)); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function dist(x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1); }
  function cheb(x1, y1, x2, y2) { return Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)); }

  function hasStar(pc, id) { return !!(pc.player && pc.player.stars && pc.player.stars.includes(id)); }
  function surgeActive(pc, id) { return !!(pc.surgeTurns > 0 && pc.player && pc.player.surge === id); }

  function addLog(match, text, voice) {
    match.log.unshift({ tick: match.actionSeq++, bout: match.bout, text, voice: voice || 'play' });
    if (match.log.length > 80) match.log.pop();
  }

  function pushEffect(match, ef) {
    ef.id = ++match.effectSeq;
    ef.ttl = ef.ttl || 4;
    match.effects.push(ef);
    if (match.effects.length > 18) match.effects.shift();
  }

  function rollD20(match, pc, mod, dc, label) {
    const nat = randInt(1, 20);
    let bonus = mod || 0;
    // Field General: adjacent friendly teammate grants +1
    const adjAlly = match.pieces.some(o => !o.ko && o.id !== pc.id && o.teamSlot === pc.teamSlot && hasStar(o, 'field_general') && cheb(pc.x, pc.y, o.x, o.y) <= 1);
    if (adjAlly) bonus += 1;
    // Clutch Gene: +2 in Round 4+ or Crown Clash
    if (hasStar(pc, 'clutch_gene') && (match.bout >= 4 || match.isCrownClash)) bonus += 2;
    // Crown Focus Surge: +3 all d20
    if (surgeActive(pc, 'crown_focus')) bonus += 3;

    const total = nat + bonus;
    const crit = nat === 20;
    const fumble = nat === 1;
    const success = crit ? true : fumble ? false : (total >= dc);

    // Update Surge streak (2 straight successes activates Surge for 3 turns!)
    if (success) {
      pc.streak = (pc.streak || 0) + 1;
      if (pc.player && pc.player.surge && pc.surgeTurns <= 0 && (pc.streak >= 2 || crit)) {
        pc.surgeTurns = 3;
        pc.streak = 0;
        const pObj = global.BattlePowers ? global.BattlePowers.getPower(pc.player.surge) : null;
        const pName = pObj ? (pObj.icon + ' ' + pObj.name) : pc.player.surge;
        addLog(match, '⚡ SURGE ACTIVATED! ' + pc.player.name + ' ignites ' + pName + ' for 3 turns!', 'fire');
        pushEffect(match, { type: 'surge', x: pc.x, y: pc.y, text: '⚡ ' + (pObj ? pObj.name.toUpperCase() : 'SURGE') + '!' });
      }
    } else {
      pc.streak = 0;
    }

    const sign = bonus >= 0 ? '+' + bonus : String(bonus);
    if (crit && pc && match.teams[pc.teamSlot]) { match.lastSplash = { id: ++match.splashSeq, piece: pc, team: match.teams[pc.teamSlot], tag: '🎲 NAT 20 CRIT!' }; }
    const shortStr = '🎲 ' + nat + sign + '=' + total + (crit ? ' CRIT!' : fumble ? ' FUMBLE!' : (success ? ' HIT!' : ' MISS'));
    return { nat, bonus, total, dc, crit, fumble, success, shortStr, label };
  }

  function getPieceAt(match, x, y) {
    return match.pieces.find(p => !p.ko && p.x === x && p.y === y) || null;
  }

  function getLooseBallsAt(match, x, y) {
    return match.balls.filter(b => !b.holderId && b.x === x && b.y === y);
  }

  function getBallById(match, id) {
    return match.balls.find(b => b.id === id) || null;
  }

  function getCarrierBall(match, pc) {
    if (!pc.hasBallId) return null;
    return getBallById(match, pc.hasBallId);
  }

  function dropBall(match, pc, scatter) {
    const b = getCarrierBall(match, pc);
    if (!b) return null;
    b.holderId = null;
    pc.hasBallId = null;
    pc.hasBall = false;
    if (scatter) {
      const dx = randInt(-1, 1), dy = randInt(-1, 1);
      b.x = clamp(pc.x + dx, 1, GRID - 2);
      b.y = clamp(pc.y + dy, 1, GRID - 2);
    } else {
      b.x = pc.x;
      b.y = pc.y;
    }
    return b;
  }

  function respawnBallCenter(match, ball) {
    const spots = [[7,7],[8,7],[7,8],[8,8],[6,7],[9,8],[7,6],[8,9]];
    for (const [sx, sy] of spots) {
      if (!getPieceAt(match, sx, sy) && !getLooseBallsAt(match, sx, sy).length) {
        ball.x = sx; ball.y = sy; ball.holderId = null;
        return;
      }
    }
    ball.x = 7; ball.y = 7; ball.holderId = null;
  }

  function spawnTacticalPieces(match, isCrownClash) {
    const pieces = [];
    const BP = global.BattlePowers;

    match.teams.forEach(tm => {
      // Pick 5 active warriors in 4-team (1 G, 1 D, 1 F, 1 W, 1 S) or 6 in Crown Clash (2 G, 1 D, 1 F, 1 W, 1 S)
      const wantG = isCrownClash ? 2 : 1;
      const picked = [];
      const addByPos = (pos, count) => {
        const cands = tm.lineup.filter(p => p.pos === pos && !picked.includes(p));
        for (let i = 0; i < count && i < cands.length; i++) picked.push(cands[i]);
      };
      addByPos('G', wantG);
      addByPos('D', 1);
      addByPos('F', 1);
      addByPos('W', 1);
      addByPos('S', 1);
      // Fill any shortage from lineup
      for (const p of tm.lineup) {
        if (picked.length >= (isCrownClash ? 6 : 5)) break;
        if (!picked.includes(p)) picked.push(p);
      }

      let gIdx = 0;
      picked.forEach((p, idx) => {
        if (BP) BP.ensurePlayerV3(p, false);
        const posCoords = getStartCoord(tm, p, idx, gIdx, isCrownClash);
        if (p.pos === 'G') gIdx++;
        pieces.push({
          id: p.id,
          player: p,
          teamSlot: tm.slot,
          teamId: tm.id,
          pos: p.pos,
          x: posCoords.x,
          y: posCoords.y,
          mp: p.mp || 4,
          maxMp: p.mp || 4,
          ap: p.ap || 2,
          maxAp: p.ap || 2,
          hp: p.hp || 3,
          maxHp: p.hp || 3,
          ac: p.ac || 12,
          fuel: p.fuel || 2,
          maxFuel: p.fuel || 2,
          hasBall: false,
          hasBallId: null,
          ko: false,
          stun: 0,
          streak: 0,
          surgeTurns: 0,
          overclockUsed: false,
          spinUsed: false
        });
      });
    });

    return pieces;
  }

  function getStartCoord(tm, p, idx, gIdx, isCrownClash) {
    if (isCrownClash) {
      if (p.pos === 'G') {
        const gSide = tm.goalSides[gIdx % tm.goalSides.length];
        if (gSide === 0) return { x: 7, y: 1 };
        if (gSide === 3) return { x: 1, y: 7 };
        if (gSide === 2) return { x: 8, y: 14 };
        return { x: 14, y: 8 };
      }
      const c0 = [{ x: 4, y: 4 }, { x: 6, y: 5 }, { x: 5, y: 6 }, { x: 6, y: 6 }];
      const c1 = [{ x: 11, y: 11 }, { x: 9, y: 10 }, { x: 10, y: 9 }, { x: 9, y: 9 }];
      const arr = tm.slot === 0 ? c0 : c1;
      return arr[(idx - 2 + arr.length) % arr.length];
    }

    // 4-team standard 16x16 layout
    const slotLayouts = {
      0: { G: [7, 1],  D: [8, 3],  F: [6, 4],  W: [10, 4], S: [7, 5]  }, // North
      1: { G: [14, 7], D: [12, 8], F: [11, 6], W: [11, 10], S: [10, 7] }, // East
      2: { G: [8, 14], D: [7, 12], F: [9, 11], W: [5, 11], S: [8, 10] }, // South
      3: { G: [1, 8],  D: [3, 7],  F: [4, 9],  W: [4, 5],  S: [5, 8]  }  // West
    };
    const map = slotLayouts[tm.slot] || slotLayouts[0];
    const pt = map[p.pos] || map.F;
    return { x: pt[0], y: pt[1] };
  }

  function initTacticalMatch(match) {
    match.isV3 = true;
    match.gridSize = GRID;
    match.maxBouts = match.isCrownClash ? 8 : 6; // 6 tactical rounds (~3-5 min)
    match.bout = 1;
    match.activeSlot = 0;
    match.actionSeq = 0;
    match.effectSeq = 0;
    match.selectedId = null;
    match.actionMode = 'move'; // 'move' | 'jetpack' | 'blade' | 'tackle' | 'scoop' | 'throw'
    match.autoPlay = false;
    match.lastRoll = null;
    match.lastSplash = null;
    match.splashSeq = 0;
    match.pieces = spawnTacticalPieces(match, !!match.isCrownClash);
    match.balls = [
      { id: 'gold1', x: 7, y: 7, holderId: null },
      { id: 'gold2', x: 8, y: 7, holderId: null },
      { id: 'gold3', x: 7, y: 8, holderId: null }
    ];
    match.ball = match.balls[0];
    match.effects = [];
    match.log = [];
    match.teams.forEach(tm => { tm.kos = 0; });

    // Start on human team's turn immediately if human is in the match, else slot 0
    const userIdx = match.teams.findIndex(t => t.isUser);
    match.startSlot = userIdx >= 0 ? userIdx : 0;
    match.activeSlot = match.startSlot;
    match.turnsTakenInRound = 0;
    refreshTeamTurn(match, match.activeSlot);

    addLog(match, '🏟️ BATTLEBALL v3 KICKOFF! 16×16 Tactical Grid · 3 GOLD BALLS in play · Baldur\'s Gate d20 Rules!', 'dia');
    const activeTm = match.teams[match.activeSlot];
    if (activeTm && activeTm.isUser) {
      const firstP = match.pieces.find(p => p.teamSlot === activeTm.slot && !p.ko && p.pos !== 'G') || match.pieces.find(p => p.teamSlot === activeTm.slot && !p.ko);
      if (firstP) match.selectedId = firstP.id;
      addLog(match, '⭐ YOUR TURN (' + activeTm.abbr + ')! Tap a warrior, then tap green squares to move or pick Jetpack, Blade, Scoop, or Throw.', 'dia');
    }
    return match;
  }

  function refreshTeamTurn(match, slot) {
    match.pieces.forEach(p => {
      if (p.teamSlot !== slot || p.ko) return;
      if (p.stun > 0) {
        p.stun--;
        p.mp = 0;
        p.ap = 0;
      } else {
        p.mp = p.maxMp;
        p.ap = p.maxAp + (surgeActive(p, 'crown_focus') ? 1 : 0);
      }
      p.overclockUsed = false;
      p.spinUsed = false;
      if (p.surgeTurns > 0) p.surgeTurns--;
    });
  }

  function isHumanTurn(match) {
    if (!match || match.finished || match.autoPlay) return false;
    const tm = match.teams[match.activeSlot];
    return !!(tm && tm.isUser);
  }

  function endCurrentTurn(match) {
    if (match.finished) return;
    match.selectedId = null;
    match.actionMode = 'move';
    match.turnsTakenInRound = (match.turnsTakenInRound || 0) + 1;

    if (match.turnsTakenInRound >= match.teams.length) {
      match.turnsTakenInRound = 0;
      match.bout++;
      if (match.bout > match.maxBouts) {
        finishTacticalMatch(match);
        return;
      }
      addLog(match, '🔔 ROUND ' + match.bout + ' OF ' + match.maxBouts + ' BEGINS!', 'dia');
    }

    match.activeSlot = (match.activeSlot + 1) % match.teams.length;
    refreshTeamTurn(match, match.activeSlot);

    const tm = match.teams[match.activeSlot];
    if (tm && tm.isUser && !match.autoPlay) {
      const firstP = match.pieces.find(p => p.teamSlot === tm.slot && !p.ko && p.mp + p.ap > 0 && p.pos !== 'G')
        || match.pieces.find(p => p.teamSlot === tm.slot && !p.ko && p.mp + p.ap > 0);
      if (firstP) match.selectedId = firstP.id;
      addLog(match, '⭐ YOUR TURN (' + tm.abbr + ') — Round ' + match.bout + '/' + match.maxBouts + '!', 'dia');
    }
  }

  function finishTacticalMatch(match) {
    if (match.finished) return;
    match.finished = true;
    const ranked = match.teams.slice().sort((a, b) =>
      b.goals - a.goals ||
      (b.goals - b.ga) - (a.goals - a.ga) ||
      (b.kos || 0) - (a.kos || 0) ||
      b.shots - a.shots
    );
    match.rankings = ranked;
    const ptsTable = match.isCrownClash ? [4, 0] : [4, 2, 1, 0];
    ranked.forEach((tm, idx) => { tm.place = idx + 1; tm.ptsAwarded = ptsTable[idx] || 0; tm.ptsEarned = tm.ptsAwarded; tm.gd = tm.goals - tm.ga; });
    addLog(match, '🏁 FINAL HORN! 1st: ' + ranked[0].abbr + ' (' + ranked[0].goals + 'G) · ' + ranked.slice(1).map((t, i) => (i + 2) + 'th ' + t.abbr + ' ' + t.goals + 'G').join(' · '), 'dia');
  }

  // ==================== MOVE & JETPACK RANGE QUERIES ====================
  function getReachableMoveTiles(match, pc) {
    if (!pc || pc.ko || pc.mp <= 0) return [];
    const visited = new Map();
    const queue = [{ x: pc.x, y: pc.y, cost: 0 }];
    visited.set(pc.x + ',' + pc.y, 0);
    const out = [];

    while (queue.length) {
      const cur = queue.shift();
      if (cur.cost >= pc.mp) continue;
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          if (dx === 0 && dy === 0) continue;
          const nx = cur.x + dx, ny = cur.y + dy;
          if (nx < 0 || nx >= GRID || ny < 0 || ny >= GRID) continue;
          const key = nx + ',' + ny;
          const nc = cur.cost + 1;
          if (visited.has(key) && visited.get(key) <= nc) continue;
          if (getPieceAt(match, nx, ny)) continue;
          visited.set(key, nc);
          out.push({ x: nx, y: ny, cost: nc });
          queue.push({ x: nx, y: ny, cost: nc });
        }
      }
    }
    return out;
  }

  function getJetpackTiles(match, pc) {
    if (!pc || pc.ko) return [];
    const freeJump = surgeActive(pc, 'overclock') && !pc.overclockUsed;
    if (!freeJump && (pc.fuel <= 0 || pc.ap <= 0)) return [];
    const out = [];
    for (const [dx, dy] of KNIGHT_DELTAS) {
      const nx = pc.x + dx, ny = pc.y + dy;
      if (nx < 0 || nx >= GRID || ny < 0 || ny >= GRID) continue;
      if (getPieceAt(match, nx, ny)) continue;
      out.push({ x: nx, y: ny });
    }
    return out;
  }

  function getAdjacentEnemies(match, pc) {
    if (!pc || pc.ko || pc.ap <= 0) return [];
    return match.pieces.filter(o => !o.ko && o.teamSlot !== pc.teamSlot && cheb(pc.x, pc.y, o.x, o.y) <= 1);
  }

  function getScoopTargets(match, pc) {
    if (!pc || pc.ko || pc.ap <= 0 || pc.hasBallId) return [];
    const maxR = surgeActive(pc, 'vulture') ? 3 : 1;
    const targets = [];
    match.balls.forEach(b => {
      if (!b.holderId && cheb(pc.x, pc.y, b.x, b.y) <= maxR) {
        targets.push({ kind: 'ball', ball: b, x: b.x, y: b.y });
      } else if (b.holderId) {
        const holder = match.pieces.find(p => p.id === b.holderId);
        if (holder && !holder.ko && holder.teamSlot !== pc.teamSlot && cheb(pc.x, pc.y, holder.x, holder.y) <= maxR) {
          targets.push({ kind: 'steal', ball: b, holder, x: holder.x, y: holder.y });
        }
      }
    });
    return targets;
  }

  function getThrowRange(pc) {
    let range = 6 + (hasStar(pc, 'rocket_arm') ? 4 : 0);
    if (surgeActive(pc, 'rail_cannon')) range *= 2;
    return range;
  }

  function getThrowTargets(match, pc) {
    if (!pc || pc.ko || pc.ap <= 0 || !pc.hasBallId) return [];
    const range = getThrowRange(pc);
    const out = [];
    // Enemy goals in range
    match.teams.forEach(tm => {
      if (tm.slot === pc.teamSlot) return;
      tm.goalSides.forEach(gSide => {
        const g = GOAL_SIDES[gSide];
        const d = dist(pc.x, pc.y, g.x, g.y);
        if (d <= range) {
          out.push({ kind: 'goal', team: tm, goal: g, x: g.x, y: g.y, dist: d });
        }
      });
    });
    // Teammates in range (not already holding a ball)
    match.pieces.forEach(ally => {
      if (ally.ko || ally.teamSlot !== pc.teamSlot || ally.id === pc.id || ally.hasBallId) return;
      const d = dist(pc.x, pc.y, ally.x, ally.y);
      if (d <= range) {
        out.push({ kind: 'pass', ally, x: ally.x, y: ally.y, dist: d });
      }
    });
    return out;
  }

  // ==================== ACTION EXECUTION (d20 + GORE + VFX) ====================
  function movePiece(match, pc, tx, ty) {
    const tiles = getReachableMoveTiles(match, pc);
    const found = tiles.find(t => t.x === tx && t.y === ty);
    if (!found) return false;
    const fromX = pc.x, fromY = pc.y;
    pc.x = tx; pc.y = ty;
    pc.mp = Math.max(0, pc.mp - found.cost);
    const b = getCarrierBall(match, pc);
    if (b) { b.x = tx; b.y = ty; }

    pushEffect(match, { type: 'move', x1: fromX, y1: fromY, x2: tx, y2: ty, pieceId: pc.id });

    // Auto-scoop loose gold ball on landing tile if hands free!
    if (!pc.hasBallId) {
      const loose = getLooseBallsAt(match, tx, ty);
      if (loose.length) {
        const ball = loose[0];
        let mod = (pc.player.mods ? pc.player.mods.cat : 1) + (hasStar(pc, 'ball_hawk') ? 3 : 0);
        // Lockdown penalty from adjacent enemy
        if (match.pieces.some(o => !o.ko && o.teamSlot !== pc.teamSlot && surgeActive(o, 'lockdown') && cheb(pc.x, pc.y, o.x, o.y) <= 1)) mod -= 3;
        const r = rollD20(match, pc, mod, 8, 'Scoop');
        match.lastRoll = r;
        if (r.success || surgeActive(pc, 'sure_hands')) {
          ball.holderId = pc.id;
          pc.hasBallId = ball.id;
          pc.hasBall = true;
          addLog(match, '🟡 ' + pc.player.name + ' scoops a Gold Ball: ' + r.shortStr + ' vs DC 8!', 'play');
          pushEffect(match, { type: 'roll', x: tx, y: ty, text: '🟡 SCOOP! ' + r.nat + (r.bonus >= 0 ? '+' + r.bonus : r.bonus) });
        } else {
          addLog(match, '💨 ' + pc.player.name + ' bobbles the Gold Ball (' + r.shortStr + ' vs DC 8)!', 'play');
          pushEffect(match, { type: 'roll', x: tx, y: ty, text: 'FUMBLE!' });
        }
      }
    }
    return true;
  }

  function jetpackJump(match, pc, tx, ty) {
    const tiles = getJetpackTiles(match, pc);
    if (!tiles.some(t => t.x === tx && t.y === ty)) return false;
    const freeJump = surgeActive(pc, 'overclock') && !pc.overclockUsed;
    if (freeJump) {
      pc.overclockUsed = true;
    } else {
      pc.fuel = Math.max(0, pc.fuel - 1);
      pc.ap = Math.max(0, pc.ap - 1);
    }

    const fromX = pc.x, fromY = pc.y;
    const mod = (pc.player.mods ? pc.player.mods.ddg : 1) + (hasStar(pc, 'acrobat') ? 2 : 0);
    const r = rollD20(match, pc, mod, 9, 'Jetpack');
    match.lastRoll = r;

    pc.x = tx; pc.y = ty;
    const b = getCarrierBall(match, pc);
    if (b) { b.x = tx; b.y = ty; }

    pushEffect(match, { type: 'jetpack', x1: fromX, y1: fromY, x2: tx, y2: ty, pieceId: pc.id, text: '🚀 KNIGHT JUMP!' });

    if (r.fumble) {
      pc.mp = 0;
      if (pc.hasBallId && !surgeActive(pc, 'sure_hands')) dropBall(match, pc, true);
      addLog(match, '🚀💥 ' + pc.player.name + ' thruster-stumbles on landing (' + r.shortStr + ' vs DC 9)! Loses footing!', 'play');
    } else {
      addLog(match, '🚀 ' + pc.player.name + ' fires JETPACK knight-jump to (' + tx + ',' + ty + '): ' + r.shortStr + ' vs DC 9!', 'play');
      // Auto-scoop loose ball on landing square
      if (!pc.hasBallId) {
        const loose = getLooseBallsAt(match, tx, ty);
        if (loose.length) {
          loose[0].holderId = pc.id; pc.hasBallId = loose[0].id; pc.hasBall = true;
          addLog(match, '🟡 ' + pc.player.name + ' snatches the Gold Ball mid-landing!', 'play');
        }
      }
    }
    return true;
  }

  function bladeStrike(match, pc, target) {
    if (!pc || !target || pc.ko || target.ko || pc.ap <= 0) return false;
    if (cheb(pc.x, pc.y, target.x, target.y) > 1) return false;
    pc.ap--;

    const attTm = match.teams[pc.teamSlot];
    const defTm = match.teams[target.teamSlot];

    // Ghost Step Surge auto-dodges!
    if (surgeActive(target, 'ghost_step')) {
      target.surgeTurns = 0;
      addLog(match, '👻 GHOST STEP! ' + target.player.name + ' phases past ' + pc.player.name + '\'s bladed cesta!', 'play');
      pushEffect(match, { type: 'roll', x: target.x, y: target.y, text: '👻 DODGED!' });
      return true;
    }

    const mod = (pc.player.mods ? pc.player.mods.bld : 1) + (surgeActive(pc, 'blood_frenzy') ? 3 : 0);
    const r = rollD20(match, pc, mod, target.ac || 12, 'Blade');
    match.lastRoll = r;

    const autoWin = surgeActive(pc, 'juggernaut');
    const isCrit = r.crit || (autoWin && r.nat >= 18);
    const hit = autoWin || r.success;

    // Spin Cycle: allow target to reroll 1 failed dodge per turn
    if (hit && !isCrit && hasStar(target, 'spin_cycle') && !target.spinUsed) {
      target.spinUsed = true;
      const dodgeRoll = randInt(1, 20) + (target.player.mods ? target.player.mods.ddg : 1);
      if (dodgeRoll >= r.total) {
        addLog(match, '🌀 SPIN CYCLE! ' + target.player.name + ' spins away from ' + pc.player.name + '\'s blade (Dodge ' + dodgeRoll + ' vs ' + r.total + ')!', 'play');
        pushEffect(match, { type: 'roll', x: target.x, y: target.y, text: '🌀 SPIN DODGE!' });
        return true;
      }
    }

    if (hit) {
      let dmg = isCrit ? 2 : 1;
      if (surgeActive(pc, 'avalanche')) dmg += 1;
      if (isCrit && hasStar(pc, 'bladedancer')) dmg += 1;
      target.hp = Math.max(0, target.hp - dmg);
      attTm.crushes = (attTm.crushes || 0) + 1;
      if (attTm.playerStats[pc.id]) attTm.playerStats[pc.id].crushes++;

      // Cartoon blood spray & armor sparks!
      pushEffect(match, {
        type: 'blood',
        x: target.x,
        y: target.y,
        x1: pc.x,
        y1: pc.y,
        text: isCrit ? ('🩸 CRIT -' + dmg + 'HP!') : ('⚔️ HIT -' + dmg + 'HP!')
      });

      // Force fumble if carrying gold ball
      if (target.hasBallId && !surgeActive(target, 'sure_hands')) {
        dropBall(match, target, true);
        addLog(match, '🟡 GOLD BALL LOOSE! ' + target.player.name + ' drops it on impact!', 'play');
      }

      if (surgeActive(pc, 'blood_frenzy')) pc.mp += 2;

      if (target.hp <= 0) {
        target.ko = true;
        target.mp = 0;
        target.ap = 0;
        attTm.kos = (attTm.kos || 0) + 1;
        const goreLine = INJURY_LINES[randInt(0, INJURY_LINES.length - 1)];
        addLog(match, '💀🩸 KO! ' + pc.player.name + ' (' + attTm.abbr + ') slashes ' + target.player.name + ' (' + defTm.abbr + '): ' + r.shortStr + ' vs AC ' + target.ac + ' — ' + goreLine, 'fire');
        pushEffect(match, { type: 'ko', x: target.x, y: target.y, text: '💀 KO! STRETCHER!' });
      } else {
        addLog(match, '⚔️🩸 ' + pc.player.name + ' (' + attTm.abbr + ') blade-strikes ' + target.player.name + ': ' + r.shortStr + ' vs AC ' + target.ac + ' (-' + dmg + ' HP, ' + target.hp + '/' + target.maxHp + ' left)!', 'play');
      }
    } else {
      addLog(match, '🛡️ ' + pc.player.name + ' swings bladed cesta at ' + target.player.name + ': ' + r.shortStr + ' vs AC ' + target.ac + ' — CLANGS OFF ARMOR!', 'play');
      pushEffect(match, { type: 'spark', x: target.x, y: target.y, text: '🛡️ CLANG!' });
    }
    return true;
  }

  function tackleTarget(match, pc, target) {
    if (!pc || !target || pc.ko || target.ko || pc.ap <= 0) return false;
    if (cheb(pc.x, pc.y, target.x, target.y) > 1) return false;
    pc.ap--;

    const attTm = match.teams[pc.teamSlot];
    const mod = pc.player.mods ? pc.player.mods.tkl : 1;
    const r = rollD20(match, pc, mod, target.ac || 12, 'Tackle');
    match.lastRoll = r;

    if (r.success || surgeActive(pc, 'juggernaut')) {
      attTm.crushes = (attTm.crushes || 0) + 1;
      if (attTm.playerStats[pc.id]) attTm.playerStats[pc.id].crushes++;
      if (!hasStar(target, 'medic_gel')) target.stun = 1;
      // Knockback 1 tile
      const dx = Math.sign(target.x - pc.x), dy = Math.sign(target.y - pc.y);
      const kx = clamp(target.x + dx, 0, GRID - 1), ky = clamp(target.y + dy, 0, GRID - 1);
      if (!getPieceAt(match, kx, ky)) { target.x = kx; target.y = ky; }
      if (target.hasBallId && !surgeActive(target, 'sure_hands')) {
        dropBall(match, target, true);
      }
      if (surgeActive(pc, 'avalanche') || r.crit) {
        target.hp = Math.max(0, target.hp - 1);
        if (target.hp <= 0) {
          target.ko = true;
          attTm.kos = (attTm.kos || 0) + 1;
        }
      }
      addLog(match, '💥 ' + pc.player.name + ' CRUSH-TACKLES ' + target.player.name + ': ' + r.shortStr + ' vs AC ' + target.ac + ' — STUNNED & BALL LOOSE!', 'play');
      pushEffect(match, { type: 'spark', x: target.x, y: target.y, text: '💥 CRUSH!' });
    } else {
      addLog(match, '💨 ' + pc.player.name + ' whiffs tackle on ' + target.player.name + ' (' + r.shortStr + ' vs AC ' + target.ac + ')!', 'play');
      pushEffect(match, { type: 'roll', x: target.x, y: target.y, text: 'MISS!' });
    }
    return true;
  }

  function scoopOrSteal(match, pc, tx, ty) {
    const targets = getScoopTargets(match, pc);
    const t = targets.find(item => item.x === tx && item.y === ty);
    if (!t) return false;
    pc.ap--;
    const attTm = match.teams[pc.teamSlot];

    if (t.kind === 'ball') {
      const mod = (pc.player.mods ? pc.player.mods.cat : 1) + (hasStar(pc, 'ball_hawk') ? 3 : 0);
      const r = rollD20(match, pc, mod, 9, 'Scoop');
      match.lastRoll = r;
      if (r.success || surgeActive(pc, 'sure_hands')) {
        t.ball.holderId = pc.id;
        t.ball.x = pc.x; t.ball.y = pc.y;
        pc.hasBallId = t.ball.id; pc.hasBall = true;
        addLog(match, '🥍🟡 ' + pc.player.name + ' scoops Gold Ball with cesta: ' + r.shortStr + ' vs DC 9!', 'play');
        pushEffect(match, { type: 'roll', x: pc.x, y: pc.y, text: '🟡 SCOOPED!' });
      } else {
        addLog(match, '💨 ' + pc.player.name + ' misses scoop (' + r.shortStr + ' vs DC 9)!', 'play');
        pushEffect(match, { type: 'roll', x: pc.x, y: pc.y, text: 'MISS!' });
      }
      return true;
    } else {
      // Steal from enemy carrier
      const mod = (pc.player.mods ? pc.player.mods.cat : 1) + (hasStar(pc, 'pickpocket') ? 2 : 0) + (surgeActive(pc, 'vulture') ? 3 : 0);
      const dc = (t.holder.ac || 12) + (surgeActive(t.holder, 'sure_hands') ? 4 : 0);
      const r = rollD20(match, pc, mod, dc, 'Steal');
      match.lastRoll = r;
      if (r.success) {
        t.holder.hasBallId = null; t.holder.hasBall = false;
        t.ball.holderId = pc.id; t.ball.x = pc.x; t.ball.y = pc.y;
        pc.hasBallId = t.ball.id; pc.hasBall = true;
        attTm.steals = (attTm.steals || 0) + 1;
        if (attTm.playerStats[pc.id]) attTm.playerStats[pc.id].steals++;
        addLog(match, '🖐️🟡 ' + pc.player.name + ' RIPS the Gold Ball from ' + t.holder.player.name + ': ' + r.shortStr + ' vs DC ' + dc + '!', 'play');
        pushEffect(match, { type: 'roll', x: pc.x, y: pc.y, text: '🖐️ STEAL!' });
      } else {
        addLog(match, '🛡️ ' + t.holder.player.name + ' fends off ' + pc.player.name + '\'s steal (' + r.shortStr + ' vs DC ' + dc + ')!', 'play');
        pushEffect(match, { type: 'roll', x: t.holder.x, y: t.holder.y, text: 'DENIED!' });
      }
      return true;
    }
  }

  function throwOrShoot(match, pc, tx, ty) {
    const targets = getThrowTargets(match, pc);
    // Match nearest goal cell or teammate cell
    let t = targets.find(item => item.x === tx && item.y === ty);
    if (!t) {
      t = targets.find(item => item.kind === 'goal' && item.goal.cells.some(([cx, cy]) => cx === tx && cy === ty));
    }
    if (!t) return false;
    pc.ap--;

    const attTm = match.teams[pc.teamSlot];
    const ball = getCarrierBall(match, pc);
    if (!ball) return false;

    let mod = (pc.player.mods ? pc.player.mods.thr : 1) + (surgeActive(pc, 'rail_cannon') ? 3 : 0);
    if (match.pieces.some(o => !o.ko && o.teamSlot !== pc.teamSlot && surgeActive(o, 'lockdown') && cheb(pc.x, pc.y, o.x, o.y) <= 1)) mod -= 3;

    if (t.kind === 'pass') {
      const dc = 10 + Math.floor(t.dist / 5);
      const r = rollD20(match, pc, mod, dc, 'Pass');
      match.lastRoll = r;
      pushEffect(match, { type: 'pass', x1: pc.x, y1: pc.y, x2: t.ally.x, y2: t.ally.y, color: '#FDE047' });

      pc.hasBallId = null; pc.hasBall = false;
      if (r.success) {
        ball.holderId = t.ally.id; ball.x = t.ally.x; ball.y = t.ally.y;
        t.ally.hasBallId = ball.id; t.ally.hasBall = true;
        if (attTm.playerStats[pc.id]) attTm.playerStats[pc.id].yards += Math.round(t.dist * 3);
        addLog(match, '🥍 ' + pc.player.name + ' flings Gold Ball to ' + t.ally.player.name + ': ' + r.shortStr + ' vs DC ' + dc + ' — CAUGHT!', 'play');
        pushEffect(match, { type: 'roll', x: t.ally.x, y: t.ally.y, text: '🥍 CAUGHT!' });
      } else {
        ball.holderId = null;
        ball.x = clamp(Math.round((pc.x + t.ally.x) / 2), 1, GRID - 2);
        ball.y = clamp(Math.round((pc.y + t.ally.y) / 2), 1, GRID - 2);
        addLog(match, '💨 ' + pc.player.name + '\'s cesta pass sails wide (' + r.shortStr + ' vs DC ' + dc + ') — loose Gold Ball!', 'play');
        pushEffect(match, { type: 'roll', x: ball.x, y: ball.y, text: 'WILD PASS!' });
      }
      return true;
    }

    // GOAL SHOT!
    const defTm = t.team;
    const goalie = match.pieces.find(p => !p.ko && p.teamSlot === defTm.slot && p.pos === 'G');
    const shotMod = mod + (hasStar(pc, 'sharpshooter') ? 2 : 0);
    const goalieDc = goalie ? (12 + (goalie.player.mods ? goalie.player.mods.sav : 2) + Math.floor(t.dist / 4)) : (10 + Math.floor(t.dist / 4));
    const r = rollD20(match, pc, shotMod, goalieDc, 'Goal Shot');
    match.lastRoll = r;

    attTm.shots = (attTm.shots || 0) + 1;
    if (attTm.playerStats[pc.id]) attTm.playerStats[pc.id].shots++;

    pushEffect(match, { type: 'pass', x1: pc.x, y1: pc.y, x2: t.goal.x, y2: t.goal.y, color: '#FACC15' });
    pc.hasBallId = null; pc.hasBall = false;

    if (r.success) {
      attTm.goals++;
      defTm.ga++;
      attTm.streak = (attTm.streak || 0) + 1;
      if (attTm.streak >= 3) attTm.onFire = true;
      defTm.streak = 0; defTm.onFire = false;
      if (attTm.playerStats[pc.id]) attTm.playerStats[pc.id].goals++;
      if (goalie && defTm.playerStats[goalie.id]) defTm.playerStats[goalie.id].ga++;
      addLog(match, '🚨🟡 GOAL! ' + pc.player.name + ' (' + attTm.abbr + ') rifles a Gold Ball into ' + defTm.abbr + '\'s net: ' + r.shortStr + ' vs DC ' + goalieDc + '!', 'goal');
      pushEffect(match, { type: 'goal', x: t.goal.x, y: t.goal.y, text: r.crit ? '🚨 CRIT GOAL!' : '🚨 GOAL! 🟡' });
      match.lastSplash = { id: ++match.splashSeq, piece: pc, team: attTm, tag: r.crit ? '🚨 CRIT GOAL!' : '🚨 GOAL!' };
      respawnBallCenter(match, ball);
    } else {
      defTm.saves = (defTm.saves || 0) + 1;
      if (goalie && defTm.playerStats[goalie.id]) defTm.playerStats[goalie.id].saves++;
      ball.holderId = null;
      ball.x = clamp(t.goal.x + (t.goal.x === 0 ? 2 : t.goal.x === 15 ? -2 : randInt(-1, 1)), 1, GRID - 2);
      ball.y = clamp(t.goal.y + (t.goal.y === 0 ? 2 : t.goal.y === 15 ? -2 : randInt(-1, 1)), 1, GRID - 2);
      addLog(match, '🧤 SAVE! ' + (goalie ? goalie.player.name : defTm.abbr) + ' stones ' + pc.player.name + ' (' + r.shortStr + ' vs DC ' + goalieDc + ')!', 'play');
      pushEffect(match, { type: 'roll', x: t.goal.x, y: t.goal.y, text: '🧤 SAVE!' });
    }
    return true;
  }

  // ==================== SMART TACTICAL AI (1 STEP PER TICK) ====================
  function stepAITurn(match) {
    if (!match || match.finished) return false;
    const slot = match.activeSlot;
    const activePieces = match.pieces.filter(p => p.teamSlot === slot && !p.ko && (p.mp > 0 || p.ap > 0));
    if (!activePieces.length) {
      endCurrentTurn(match);
      return true;
    }

    // Prioritize ball carriers first, then outfielders, then goalie
    activePieces.sort((a, b) => (b.hasBallId ? 2 : 0) - (a.hasBallId ? 2 : 0) || (a.pos === 'G' ? 1 : 0) - (b.pos === 'G' ? 1 : 0));
    const pc = activePieces[0];
    match.selectedId = pc.id;

    // 1. If carrying a gold ball: shoot at nearest enemy goal if in range!
    if (pc.hasBallId && pc.ap > 0) {
      const targets = getThrowTargets(match, pc);
      const goals = targets.filter(t => t.kind === 'goal').sort((a, b) => a.dist - b.dist);
      if (goals.length && goals[0].dist <= getThrowRange(pc)) {
        throwOrShoot(match, pc, goals[0].x, goals[0].y);
        return true;
      }
      // Jetpack closer to enemy goal!
      const jp = getJetpackTiles(match, pc);
      const enemyGoals = [];
      match.teams.forEach(tm => { if (tm.slot !== slot) tm.goalSides.forEach(s => enemyGoals.push(GOAL_SIDES[s])); });
      const targetGoal = enemyGoals[0] || GOAL_SIDES[0];
      if (jp.length && Math.random() < 0.65) {
        jp.sort((a, b) => dist(a.x, a.y, targetGoal.x, targetGoal.y) - dist(b.x, b.y, targetGoal.x, targetGoal.y));
        if (dist(jp[0].x, jp[0].y, targetGoal.x, targetGoal.y) < dist(pc.x, pc.y, targetGoal.x, targetGoal.y)) {
          jetpackJump(match, pc, jp[0].x, jp[0].y);
          return true;
        }
      }
      // Move toward enemy goal
      const moves = getReachableMoveTiles(match, pc);
      if (moves.length) {
        moves.sort((a, b) => dist(a.x, a.y, targetGoal.x, targetGoal.y) - dist(b.x, b.y, targetGoal.x, targetGoal.y));
        movePiece(match, pc, moves[0].x, moves[0].y);
        return true;
      }
    }

    // 2. If enemy adjacent & has AP: Blade Strike or Tackle!
    if (pc.ap > 0) {
      const enemies = getAdjacentEnemies(match, pc);
      if (enemies.length) {
        enemies.sort((a, b) => (b.hasBallId ? 3 : 0) - (a.hasBallId ? 3 : 0) || a.hp - b.hp);
        if (Math.random() < 0.72) bladeStrike(match, pc, enemies[0]);
        else tackleTarget(match, pc, enemies[0]);
        return true;
      }
      // Scoop loose ball or steal nearby
      const scoops = getScoopTargets(match, pc);
      if (scoops.length) {
        scoopOrSteal(match, pc, scoops[0].x, scoops[0].y);
        return true;
      }
    }

    // 3. Move or Jetpack toward nearest loose gold ball or enemy carrier (Goalies stay near crease!)
    if (pc.pos === 'G') {
      const myGoal = GOAL_SIDES[match.teams[slot].goalSides[0]];
      const moves = getReachableMoveTiles(match, pc).filter(m => dist(m.x, m.y, myGoal.x, myGoal.y) <= 3.2);
      if (moves.length && pc.mp > 0) {
        const b = match.balls[0];
        moves.sort((a, b2) => dist(a.x, a.y, b.x, b.y) - dist(b2.x, b2.y, b.x, b.y));
        movePiece(match, pc, moves[0].x, moves[0].y);
      }
      pc.mp = 0; pc.ap = 0;
      return true;
    }

    const nearestBall = match.balls.slice().sort((a, b) => dist(pc.x, pc.y, a.x, a.y) - dist(pc.x, pc.y, b.x, b.y))[0];
    if (nearestBall) {
      const jp = getJetpackTiles(match, pc);
      if (jp.length && dist(pc.x, pc.y, nearestBall.x, nearestBall.y) > 3.5 && Math.random() < 0.45) {
        jp.sort((a, b) => dist(a.x, a.y, nearestBall.x, nearestBall.y) - dist(b.x, b.y, nearestBall.x, nearestBall.y));
        jetpackJump(match, pc, jp[0].x, jp[0].y);
        return true;
      }
      const moves = getReachableMoveTiles(match, pc);
      if (moves.length) {
        moves.sort((a, b) => dist(a.x, a.y, nearestBall.x, nearestBall.y) - dist(b.x, b.y, nearestBall.x, nearestBall.y));
        if (dist(moves[0].x, moves[0].y, nearestBall.x, nearestBall.y) < dist(pc.x, pc.y, nearestBall.x, nearestBall.y)) {
          movePiece(match, pc, moves[0].x, moves[0].y);
          return true;
        }
      }
    }

    // Done with this piece for the turn
    pc.mp = 0;
    pc.ap = 0;
    return true;
  }

  function simRestOfMatch(match) {
    match.autoPlay = true;
    let guard = 0;
    while (!match.finished && guard < 1800) {
      stepAITurn(match);
      guard++;
    }
    if (!match.finished) finishTacticalMatch(match);
    return match;
  }

  const BattleTactics = {
    GRID,
    GOAL_SIDES,
    initTacticalMatch,
    isHumanTurn,
    endCurrentTurn,
    getReachableMoveTiles,
    getJetpackTiles,
    getAdjacentEnemies,
    getScoopTargets,
    getThrowTargets,
    getThrowRange,
    movePiece,
    jetpackJump,
    bladeStrike,
    tackleTarget,
    scoopOrSteal,
    throwOrShoot,
    stepAITurn,
    simRestOfMatch,
    getPieceAt
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = BattleTactics;
  else global.BattleTactics = BattleTactics;
})(typeof window !== 'undefined' ? window : globalThis);
