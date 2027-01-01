/* ============================================================================
   ICBL BATTLEBALL — 64x64 4-TEAM SIMULATOR, AI INTRIGUE & FRANCHISE ENGINE
   ============================================================================ */
(function (global) {
  'use strict';

  const D = (typeof module !== 'undefined' && module.exports) ? require('../data/league.js') : global.LEAGUE_DATA;

  const GOAL_COORDS = [
    { side: 'N', x: 32, y: 1,  creaseX: 32, creaseY: 4  },
    { side: 'E', x: 62, y: 32, creaseX: 59, creaseY: 32 },
    { side: 'S', x: 32, y: 62, creaseX: 32, creaseY: 59 },
    { side: 'W', x: 1,  y: 32, creaseX: 4,  creaseY: 32 }
  ];

  let uidCounter = 1;
  function uid(prefix) { return prefix + '_' + (uidCounter++); }
  function rand(min, max) { return min + Math.random() * (max - min); }
  function randInt(min, max) { return Math.floor(rand(min, max + 1)); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function emptyStats() {
    return { games: 0, goals: 0, assists: 0, shots: 0, saves: 0, ga: 0, crushes: 0, steals: 0, carries: 0, yards: 0, drops: 0 };
  }

  function makePlayer(pos, teamId, baseOvr, opts = {}) {
    const ovr = clamp(Math.round(opts.ovr || (baseOvr + randInt(-9, 8))), 58, 99);
    const spd = clamp(ovr + (pos === 'W' ? 6 : pos === 'S' ? 4 : pos === 'G' ? -6 : pos === 'D' ? -3 : 1) + randInt(-5, 5), 50, 99);
    const pwr = clamp(ovr + (pos === 'D' ? 7 : pos === 'S' ? 3 : pos === 'W' ? -4 : 0) + randInt(-5, 5), 50, 99);
    const skl = clamp(ovr + (pos === 'S' || pos === 'G' ? 6 : pos === 'F' ? 4 : 0) + randInt(-5, 5), 50, 99);
    const iq  = clamp(ovr + (pos === 'F' || pos === 'G' ? 5 : 0) + randInt(-6, 6), 50, 99);
    const traitObj = pick(D.traits);
    return {
      id: opts.id || uid('pl'),
      name: opts.name || (pick(D.firstNames) + ' ' + pick(D.lastNames)),
      pos,
      teamId,
      num: opts.num !== undefined ? opts.num : randInt(1, 99),
      age: opts.age || randInt(20, 32),
      exp: opts.exp || Math.max(1, (opts.age || 24) - 20),
      ovr,
      kicker: !!opts.kicker,
      starter: !!opts.starter,
      suspended: 0,
      hometown: opts.hometown || pick(D.hometowns),
      trait: opts.trait || traitObj.name,
      traitName: opts.trait || traitObj.name,
      bio: opts.bio || '',
      ratings: { spd, pwr, skl, iq },
      seasonStats: emptyStats(),
      careerStats: emptyStats(),
      awards: opts.awards ? opts.awards.slice() : [],
      story: opts.story ? opts.story.slice() : [],
      gameLogs: []
    };
    return (global.BattlePowers ? global.BattlePowers.ensurePlayerV3(pObj, false) : pObj);
  }

  function makeCoach(team) {
    const trees = ['Elena Duarte "No Shortcuts"', 'Tobias Vale "Napkin Trick"', 'Amos Kettering "Iron Trench"', 'Viktor Novak "Endgame Chess"', 'Teo Vasquez "Blitzkrieg"'];
    const ovr = clamp(team.baseOvr + randInt(-4, 6), 70, 96);
    return {
      id: uid('hc'),
      name: pick(D.firstNames) + ' ' + pick(D.lastNames),
      role: 'HC',
      teamId: team.id,
      age: randInt(36, 62),
      years: randInt(2, 18),
      ovr,
      atk: clamp(ovr + randInt(-5, 5), 65, 99),
      def: clamp(ovr + randInt(-5, 5), 65, 99),
      mid: clamp(ovr + randInt(-5, 5), 65, 99),
      style: team.defaultForm || 'Balanced',
      tree: pick(trees),
      firsts: 0,
      careerFirsts: randInt(4, 38),
      titles: team.tier === 'dynasty' ? 2 : (Math.random() < 0.25 ? 1 : 0),
      hometown: pick(D.hometowns),
      traitName: pick(D.traits).name,
      bio: 'Head Coach of the ' + team.city + ' ' + team.name + ', preaching ' + (team.defaultForm || 'Balanced') + ' Battleball.',
      story: ['2027: Leads ' + team.city + ' into the ICBL Centennial Season.']
    };
  }

  function buildTeamRoster(team) {
    // 21-man roster: 3 G, 5 D, 4 F, 5 W, 4 S (guarantees >= 2 Goalies and deep formation flexibility)
    const template = ['G','G','G','D','D','D','D','D','F','F','F','F','W','W','W','W','W','S','S','S','S'];
    const featured = D.featuredStars.filter(f => f.teamId === team.id);
    const players = [];
    const usedNums = new Set();

    // Place featured stars first
    featured.forEach(f => {
      const idx = template.indexOf(f.pos);
      if (idx !== -1) template.splice(idx, 1);
      usedNums.add(f.num);
      players.push(makePlayer(f.pos, team.id, team.baseOvr, {
        name: f.name, num: f.num, age: f.age, ovr: f.ovr, kicker: f.kicker,
        hometown: f.hometown, trait: f.trait, bio: f.bio, story: f.story
      }));
    });

    template.forEach((pos, idx) => {
      let num = randInt(1, 99);
      while (usedNums.has(num)) num = (num % 99) + 1;
      usedNums.add(num);
      const bump = idx < 7 ? 3 : -3;
      players.push(makePlayer(pos, team.id, team.baseOvr + bump, { num }));
    });

    // Ensure at least one Kicker specialist on roster
    if (!players.some(p => p.kicker)) {
      const cand = players.find(p => p.pos === 'S') || players.find(p => p.pos === 'F') || players[0];
      cand.kicker = true;
    }

    // Sort by OVR desc within positions & assign starters for default formation
    autoAssignStarters(players, team.defaultForm || 'Balanced');
    return players;
  }

  function autoAssignStarters(roster, formationId) {
    const form = D.formations[formationId] || D.formations.Balanced;
    roster.forEach(p => { p.starter = false; });
    const need = { ...form.counts };
    const avail = roster.filter(p => p.suspended === 0).sort((a, b) => b.ovr - a.ovr);
    ['G', 'D', 'F', 'W', 'S'].forEach(pos => {
      let count = need[pos] || 0;
      for (const p of avail) {
        if (count <= 0) break;
        if (p.pos === pos && !p.starter) { p.starter = true; count--; }
      }
    });
    // Fill any remaining up to 7
    let activeCount = roster.filter(p => p.starter).length;
    for (const p of avail) {
      if (activeCount >= 7) break;
      if (!p.starter) { p.starter = true; activeCount++; }
    }
  }

  function validateRoster(team) {
    const errors = [];
    const goalies = team.roster.filter(p => p.pos === 'G');
    const availGoalies = goalies.filter(p => p.suspended === 0);
    const kickers = team.roster.filter(p => p.kicker);
    const avail = team.roster.filter(p => p.suspended === 0);
    if (goalies.length < 2) errors.push('Roster must include at least 2 Goalies (currently ' + goalies.length + ').');
    if (availGoalies.length < 1) errors.push('Need at least 1 active (non-suspended) Goalie.');
    if (kickers.length < 1) errors.push('Roster must include at least 1 Kicker specialist.');
    if (avail.length < 7) errors.push('Need at least 7 available players to field a squad.');
    return { valid: errors.length === 0, errors };
  }

  function pickActiveLineup(team, formationId, isCrownClash) {
    const form = D.formations[formationId || team.formation || 'Balanced'] || D.formations.Balanced;
    const avail = team.roster.filter(p => p.suspended === 0);
    if (isCrownClash) {
      // 1v1 Crown Clash: DRESS BOTH GOALIES (2G) + 5 best outfielders!
      const gs = avail.filter(p => p.pos === 'G').sort((a, b) => b.ovr - a.ovr).slice(0, 2);
      const out = avail.filter(p => p.pos !== 'G').sort((a, b) => (b.starter ? 100 : 0) + b.ovr - ((a.starter ? 100 : 0) + a.ovr)).slice(0, 5);
      return gs.concat(out);
    }
    // Use team's chosen starters if valid (7 active with >=1 G), else auto-pick by formation
    const starters = avail.filter(p => p.starter);
    if (starters.length === 7 && starters.some(p => p.pos === 'G')) return starters;
    const need = { ...form.counts };
    const chosen = [];
    ['G', 'D', 'F', 'W', 'S'].forEach(pos => {
      let c = need[pos] || 0;
      avail.filter(p => p.pos === pos).sort((a, b) => b.ovr - a.ovr).forEach(p => {
        if (c > 0 && !chosen.includes(p)) { chosen.push(p); c--; }
      });
    });
    for (const p of avail.sort((a, b) => b.ovr - a.ovr)) {
      if (chosen.length >= 7) break;
      if (!chosen.includes(p)) chosen.push(p);
    }
    return chosen;
  }

  // ==================== COVERING 12-ROUND SCHEDULE GENERATOR ====================
  // 2 Division Wars (R1, R11) + 8 Crossroads (every team faces all 23 others >= 1x) + 2 Rivalry Rounds (R6, R12)
  function generateCrossroads8(teamIds, preCoveredPods) {
    const n = teamIds.length; // 24
    const idToIdx = {};
    teamIds.forEach((id, i) => { idToIdx[id] = i; });

    // First try pure 8-round Crossroads covering of all 23 opponents (with Division/Rivalry as tie-break bonus)
    let bestRounds = null, bestMissing = 9999;

    for (let attempt = 0; attempt < 40 && bestMissing > 0; attempt++) {
      const seen = Array.from({ length: n }, () => new Uint8Array(n));
      for (let i = 0; i < n; i++) seen[i][i] = 1;
      // Include pre-covered pods (Division Wars + Rivalry Weeks) so full 12-round season is 100% 23/23 guaranteed!
      if (preCoveredPods) {
        preCoveredPods.forEach(pod => {
          const idxs = pod.map(id => idToIdx[id]);
          for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) {
            seen[idxs[a]][idxs[b]]++; seen[idxs[b]][idxs[a]]++;
          }
        });
      }

      const rounds = [];
      for (let r = 0; r < 8; r++) {
        const used = new Uint8Array(n);
        const pods = [];
        const order = Array.from({ length: n }, (_, i) => i).sort(() => Math.random() - 0.5);
        for (let g = 0; g < 6; g++) {
          let first = -1, bestU = -1;
          for (const i of order) {
            if (used[i]) continue;
            let u = 0;
            for (let j = 0; j < n; j++) if (seen[i][j] === 0) u++;
            if (u > bestU) { bestU = u; first = i; }
          }
          const pod = [first]; used[first] = 1;
          while (pod.length < 4) {
            let best = -1, bestS = -1e9;
            for (const c of order) {
              if (used[c]) continue;
              let s = 0;
              for (const m of pod) s += seen[c][m] === 0 ? 120 : -25 * seen[c][m];
              if (s > bestS) { bestS = s; best = c; }
            }
            pod.push(best); used[best] = 1;
          }
          for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) { seen[pod[a]][pod[b]]++; seen[pod[b]][pod[a]]++; }
          pods.push(pod);
        }
        rounds.push(pods);
      }

      let missing = 0;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (seen[i][j] === 0) missing++;

      // Repair pass targeting missing === 0
      for (let step = 0; step < 5000 && missing > 0; step++) {
        const r = Math.floor(Math.random() * 8);
        const pods = rounds[r];
        const p1 = Math.floor(Math.random() * 6);
        let p2 = Math.floor(Math.random() * 5);
        if (p2 >= p1) p2++;
        const i1 = Math.floor(Math.random() * 4);
        const i2 = Math.floor(Math.random() * 4);
        const a = pods[p1][i1], b = pods[p2][i2];
        let delta = 0;
        for (let k = 0; k < 4; k++) {
          if (k !== i1) { const x = pods[p1][k]; if (seen[a][x] === 1) delta++; if (seen[b][x] === 0) delta--; }
          if (k !== i2) { const y = pods[p2][k]; if (seen[b][y] === 1) delta++; if (seen[a][y] === 0) delta--; }
        }
        if (delta < 0 || (delta === 0 && Math.random() < 0.25)) {
          for (let k = 0; k < 4; k++) {
            if (k !== i1) { const x = pods[p1][k]; seen[a][x]--; seen[x][a]--; seen[b][x]++; seen[x][b]++; }
            if (k !== i2) { const y = pods[p2][k]; seen[b][y]--; seen[y][b]--; seen[a][y]++; seen[y][a]++; }
          }
          pods[p1][i1] = b; pods[p2][i2] = a;
          missing += delta;
        }
      }
      if (missing < bestMissing) {
        bestMissing = missing;
        bestRounds = rounds.map(pods => pods.map(pod => pod.slice()));
      }
    }
    return bestRounds.map(pods => pods.map(pod => pod.map(idx => teamIds[idx])));
  }

  function generateSchedule(teams) {
    const byDiv = {};
    D.league.divisions.forEach(div => { byDiv[div] = teams.filter(t => t.division === div).map(t => t.id); });
    const divWarPods = () => D.league.divisions.map(div => byDiv[div].slice());

    const rivalryPods1 = [
      ['BSX', 'GSX', 'BKN', 'GMB'],
      ['BTO', 'FED', 'BND', 'OUT'],
      ['STM', 'FRG', 'LAN', 'BAR'],
      ['DOC', 'SOV', 'PEN', 'HAM'],
      ['CRN', 'INS', 'ROK', 'BRD'],
      ['PEA', 'ANV', 'PLG', 'RST']
    ];
    const rivalryPods2 = [
      ['BSX', 'GSX', 'PLG', 'BAR'],
      ['BTO', 'FED', 'BND', 'INS'],
      ['STM', 'FRG', 'ROK', 'BRD'],
      ['DOC', 'SOV', 'RST', 'HAM'],
      ['PEA', 'ANV', 'CRN', 'PEN'],
      ['BKN', 'GMB', 'OUT', 'LAN']
    ];

    const cross8 = generateCrossroads8(teams.map(t => t.id), divWarPods().concat(rivalryPods1, rivalryPods2));
    const schedule = [
      { round: 1,  type: 'Division War I',   pods: divWarPods() },
      { round: 2,  type: 'Crossroads',       pods: cross8[0] },
      { round: 3,  type: 'Crossroads',       pods: cross8[1] },
      { round: 4,  type: 'Crossroads',       pods: cross8[2] },
      { round: 5,  type: 'Crossroads',       pods: cross8[3] },
      { round: 6,  type: 'Rivalry Week I',   pods: rivalryPods1 },
      { round: 7,  type: 'Crossroads',       pods: cross8[4] },
      { round: 8,  type: 'Crossroads',       pods: cross8[5] },
      { round: 9,  type: 'Crossroads',       pods: cross8[6] },
      { round: 10, type: 'Crossroads',       pods: cross8[7] },
      { round: 11, type: 'Division War II',  pods: divWarPods() },
      { round: 12, type: 'Rivalry Finale',   pods: rivalryPods2 }
    ];
    return schedule;
  }

  // ==================== RIVALRY & INTRIGUE HELPERS ====================
  function getRivalry(idA, idB) {
    return D.rivalries.find(r => (r.a === idA && r.b === idB) || (r.a === idB && r.b === idA)) || null;
  }

  function sortStandings(teams) {
    return teams.slice().sort((a, b) =>
      (b.standings.pts - a.standings.pts) ||
      (b.standings.gd - a.standings.gd) ||
      (b.standings.gf - a.standings.gf) ||
      (b.standings.firsts - a.standings.firsts)
    );
  }

  function getDivisionCup(teams) {
    return D.league.divisions.map(div => {
      const mem = teams.filter(t => t.division === div);
      const pts = mem.reduce((s, t) => s + t.standings.pts, 0);
      const gd = mem.reduce((s, t) => s + t.standings.gd, 0);
      const gf = mem.reduce((s, t) => s + t.standings.gf, 0);
      return { division: div, pts, gd, gf, teams: sortStandings(mem) };
    }).sort((a, b) => b.pts - a.pts || b.gd - a.gd);
  }

  function buildPreGamePreview(state, podTeamIds, roundInfo) {
    const ranked = sortStandings(state.teams);
    const rankMap = {};
    ranked.forEach((t, i) => { rankMap[t.id] = i + 1; });
    const roundsLeft = Math.max(0, 12 - state.round + 1);
    const cutoffPts = ranked[15] ? ranked[15].standings.pts : 0;
    const notes = [];

    podTeamIds.forEach(id => {
      const t = state.teams.find(x => x.id === id);
      const r = rankMap[id];
      const maxPts = t.standings.pts + roundsLeft * 4;
      if (state.phase === 'regular') {
        if (r <= 4 && state.round >= 8) notes.push(t.abbr + ' (#' + r + ', ' + t.standings.pts + ' pts) is a heavy target — expect the pod to gang up on the leader!');
        else if (maxPts < cutoffPts && state.round >= 8) {
          const rivalInPod = podTeamIds.find(oid => oid !== id && getRivalry(id, oid));
          if (rivalInPod) {
            const riv = getRivalry(id, rivalInPod);
            notes.push(t.abbr + ' is ELIMINATED and playing SPOILER — eyeing rival ' + rivalInPod + ' (' + riv.name + ')!');
          } else {
            notes.push(t.abbr + ' is eliminated and playing pure spoiler chaos.');
          }
        } else if (r >= 13 && r <= 19 && state.round >= 6) {
          notes.push(t.abbr + ' (#' + r + ') is on the playoff bubble — every goal differential matters.');
        }
      }
    });

    // Rivalries present
    for (let i = 0; i < podTeamIds.length; i++) {
      for (let j = i + 1; j < podTeamIds.length; j++) {
        const riv = getRivalry(podTeamIds[i], podTeamIds[j]);
        if (riv) notes.push('🔥 Rivalry Active: ' + riv.name + ' (' + podTeamIds[i] + ' vs ' + podTeamIds[j] + ' — ' + riv.trophy + ')');
      }
    }
    if (roundInfo && roundInfo.type.includes('Division War')) {
      notes.push('⚔️ DIVISION WAR: All 4 division rivals share the square — Division Cup points are on the line!');
    }
    if (!notes.length) notes.push('Fresh 4-goal square — every club starts hunting early placement points (1st=4, 2nd=2, 3rd=1, 4th=0).');
    return notes;
  }

  // ==================== 64x64 MATCH ENGINE (4-TEAM & 1v1 CROWN CLASH) ====================
  function createMatch(state, podTeamIds, meta = {}) {
    const isCrownClash = !!meta.isCrownClash; // 1v1 Final!
    const ranked = sortStandings(state.teams);
    const rankMap = {};
    ranked.forEach((t, i) => { rankMap[t.id] = i + 1; });
    const cutoffPts = ranked[15] ? ranked[15].standings.pts : 0;
    const roundsLeft = Math.max(1, 13 - state.round);

    const teamsInMatch = podTeamIds.map((id, slot) => {
      const t = state.teams.find(x => x.id === id);
      const isUser = id === state.userTeamId;
      const formId = t.formation || t.defaultForm || 'Balanced';
      const lineup = pickActiveLineup(t, formId, isCrownClash);
      const rank = rankMap[id] || 12;
      const eliminated = state.phase === 'regular' && state.round >= 8 && (t.standings.pts + roundsLeft * 4 < cutoffPts);
      const bubble = state.phase === 'regular' && state.round >= 6 && rank >= 12 && rank <= 19;
      return {
        slot,
        id: t.id,
        abbr: t.abbr,
        city: t.city,
        name: t.name,
        primary: t.primary,
        secondary: t.secondary,
        accent: t.accent,
        division: t.division,
        isUser,
        formation: formId,
        targetOverride: isUser ? (state.userTarget || 'auto') : 'auto',
        rank,
        eliminated,
        bubble,
        goals: 0,
        ga: 0,
        shots: 0,
        saves: 0,
        crushes: 0,
        steals: 0,
        yards: 0,
        streak: 0,
        onFire: false,
        onFireCount: 0,
        shotsByTarget: {},
        lineup,
        goalSides: isCrownClash ? (slot === 0 ? [0, 3] : [2, 1]) : [slot], // 1v1: Team 0 guards N+W, Team 1 guards S+E
        playerStats: {}
      };
    });

    teamsInMatch.forEach(tm => {
      tm.lineup.forEach(p => { tm.playerStats[p.id] = emptyStats(); tm.playerStats[p.id].games = 1; });
    });

    // Spawn 28 (or 14 in Crown Clash) pieces on the 64x64 grid
    const pieces = [];
    teamsInMatch.forEach(tm => {
      let gIdx = 0;
      tm.lineup.forEach((p, idx) => {
        const home = getHomePos(tm, p, idx, gIdx, isCrownClash);
        if (p.pos === 'G') gIdx++;
        pieces.push({
          id: p.id,
          player: p,
          teamSlot: tm.slot,
          teamId: tm.id,
          pos: p.pos,
          x: home.x,
          y: home.y,
          homeX: home.x,
          homeY: home.y,
          hasBall: false,
          stun: 0
        });
      });
    });

    const match = {
      id: uid('m'),
      round: state.round,
      label: meta.label || 'Round ' + state.round,
      isCrownClash,
      teams: teamsInMatch,
      pieces,
      ball: { x: 32, y: 32, vx: 0, vy: 0, holderId: null, lastPasserId: null, lastTeamSlot: -1, shotTargetSlot: -1 },
      bout: 1,
      maxBouts: 4,
      boutTicks: 0,
      ticksPerBout: 52, // 180 ticks total per match (~18-25s at 1x, ~5s at 4x!)
      totalTicks: 0,
      finished: false,
      lastScorerSlot: -1,
      effects: [], // visual sparks/popups for canvas
      log: [],
      intrigueNotes: buildPreGamePreview(state, podTeamIds, { type: meta.label || '' }),
      targetWeights: {},
      collusionSuspects: null
    };

    computeTargetWeights(match);
    addMatchLog(match, '🙏✨🎤 Dia Gratias: Welcome to ' + match.label + '! ' + teamsInMatch.map(t => t.abbr).join(' vs ') + ' on the 64×64 square!', 'dia');
    resetFaceoff(match);
    return match;
  }

  function getHomePos(tm, p, idx, gIdx, isCrownClash) {
    if (isCrownClash) {
      // Team 0 guards N (32,1) & W (1,32); Team 1 guards S (32,62) & E (62,32)
      if (p.pos === 'G') {
        const gSide = tm.goalSides[gIdx % tm.goalSides.length];
        return { x: GOAL_COORDS[gSide].creaseX, y: GOAL_COORDS[gSide].creaseY };
      }
      const base = tm.slot === 0 ? { x: 22, y: 22 } : { x: 42, y: 42 };
      const off = [[-8, 6], [6, -8], [0, 0], [8, 8], [-6, -6]][idx % 5];
      return { x: clamp(base.x + off[0], 8, 56), y: clamp(base.y + off[1], 8, 56) };
    }
    const g = GOAL_COORDS[tm.slot];
    if (p.pos === 'G') return { x: g.creaseX, y: g.creaseY };
    // Spread outfielders from goal toward center (32,32)
    const dx = 32 - g.x, dy = 32 - g.y;
    const depth = p.pos === 'D' ? 0.34 : p.pos === 'F' ? 0.62 : p.pos === 'W' ? 0.66 : 0.78;
    const lateral = (idx % 2 === 0 ? -1 : 1) * (p.pos === 'W' ? 12 : p.pos === 'D' ? 7 : 5);
    const px = g.x + dx * depth + (tm.slot % 2 === 0 ? lateral : 0);
    const py = g.y + dy * depth + (tm.slot % 2 === 1 ? lateral : 0);
    return { x: clamp(Math.round(px), 6, 58), y: clamp(Math.round(py), 6, 58) };
  }

  function addMatchLog(match, text, voice = 'play') {
    match.log.unshift({ tick: match.totalTicks, bout: match.bout, text, voice });
    if (match.log.length > 60) match.log.pop();
  }

  function computeTargetWeights(match) {
    if (match.isCrownClash) {
      match.targetWeights = { 0: { 1: 100 }, 1: { 0: 100 } };
      return;
    }
    // Find current in-match leader by GD
    const sorted = match.teams.slice().sort((a, b) => (b.goals - b.ga) - (a.goals - a.ga) || b.goals - a.goals);
    const leaderSlot = sorted[0].slot;

    match.teams.forEach(att => {
      const w = {};
      match.teams.forEach(def => {
        if (def.slot === att.slot) return;
        let weight = 30;
        if (att.targetOverride && att.targetOverride !== 'auto') {
          if (att.targetOverride === 'leader') weight += (def.slot === leaderSlot ? 90 : 10);
          else if (att.targetOverride === def.id) weight += 110;
          else weight = 12;
        } else {
          // Gang up on in-match leader & top-4 standings leader
          if (def.slot === leaderSlot && (sorted[0].goals - sorted[0].ga) > 0) weight += 32;
          if (def.rank <= 4) weight += 16;
          // Lore rivalry heat!
          const riv = getRivalry(att.id, def.id);
          if (riv) weight += att.eliminated ? 65 : 28;
          // Bubble tag-team: two bubble teams slightly ease off each other to jump a non-bubble leader
          if (att.bubble && def.bubble && !riv) weight -= 14;
          // Attack weaker Fortress less, Attack-formation goals more (open crease!)
          if (def.formation === 'Attack') weight += 10;
          if (def.formation === 'Fortress') weight -= 8;
        }
        w[def.slot] = Math.max(5, weight);
      });
      match.targetWeights[att.slot] = w;
    });
  }

  function chooseTargetSlot(match, attSlot) {
    if (match.isCrownClash) return attSlot === 0 ? 1 : 0;
    const weights = match.targetWeights[attSlot] || {};
    const entries = Object.entries(weights);
    const total = entries.reduce((s, [, v]) => s + v, 0);
    let r = Math.random() * total;
    for (const [slotStr, v] of entries) {
      r -= v;
      if (r <= 0) return Number(slotStr);
    }
    return Number(entries[0][0]);
  }

  function resetFaceoff(match) {
    match.pieces.forEach(pc => {
      pc.x = pc.homeX;
      pc.y = pc.homeY;
      pc.hasBall = false;
      pc.stun = 0;
    });
    match.ball.x = 32;
    match.ball.y = 32;
    match.ball.holderId = null;
    match.ball.lastPasserId = null;
    // Award center faceoff based on Fielder/Midfield ratings + formation midMod
    const contenders = match.teams.map(tm => {
      const f = tm.lineup.find(p => p.pos === 'F') || tm.lineup.find(p => p.pos !== 'G') || tm.lineup[0];
      const form = D.formations[tm.formation] || D.formations.Balanced;
      const score = (f.ratings.iq * 0.5 + f.ratings.spd * 0.5) * form.midMod * (tm.onFire ? 1.12 : 1) + rand(0, 28);
      return { tm, f, score };
    }).sort((a, b) => b.score - a.score);

    const winner = contenders[0];
    const pc = match.pieces.find(p => p.id === winner.f.id);
    if (pc) {
      pc.x = 32 + randInt(-2, 2);
      pc.y = 32 + randInt(-2, 2);
      pc.hasBall = true;
      match.ball.holderId = pc.id;
      match.ball.x = pc.x;
      match.ball.y = pc.y;
      match.ball.lastTeamSlot = pc.teamSlot;
      winner.tm.playerStats[pc.id].carries++;
    }
  }

  function stepMatch(match) {
    if (match.finished) return match;
    match.totalTicks++;
    match.boutTicks++;
    match.effects = match.effects.filter(e => e.ttl-- > 0);

    // Recompute intrigue weights periodically
    if (match.totalTicks % 15 === 0) computeTargetWeights(match);

    // Occasional live OSN intrigue callout
    if (match.totalTicks === 55 && !match.isCrownClash) {
      const spoiler = match.teams.find(t => t.eliminated);
      if (spoiler) {
        const rivTeam = match.teams.find(o => o.id !== spoiler.id && getRivalry(spoiler.id, o.id));
        if (rivTeam) {
          const riv = getRivalry(spoiler.id, rivTeam.id);
          addMatchLog(match, '🙏✨🎤 Dia Gratias: ' + spoiler.name + ' are eliminated and SWARMING ' + rivTeam.abbr + '\'s goal — ' + riv.name + ' never dies!', 'dia');
        }
      }
    }

    const holder = match.pieces.find(p => p.id === match.ball.holderId);
    if (!holder) {
      resetFaceoff(match);
    } else {
      const attTeam = match.teams[holder.teamSlot];
      const attForm = D.formations[attTeam.formation] || D.formations.Balanced;
      const targetSlot = chooseTargetSlot(match, holder.teamSlot);
      const defTeam = match.teams[targetSlot];
      const defForm = D.formations[defTeam.formation] || D.formations.Balanced;
      const targetSide = pick(defTeam.goalSides);
      const goal = GOAL_COORDS[targetSide];

      // Move all 28 pieces tile-by-tile!
      match.pieces.forEach(pc => {
        if (pc.stun > 0) { pc.stun--; return; }
        const myTeam = match.teams[pc.teamSlot];
        const speedTiles = 1.6 + (pc.player.ratings.spd / 45) * (myTeam.onFire ? 1.15 : 1);

        if (pc.pos === 'G') {
          // Goalie tracks crease toward ball
          const gSide = myTeam.goalSides.length === 2
            ? (Math.hypot(pc.homeX - GOAL_COORDS[myTeam.goalSides[0]].creaseX, pc.homeY - GOAL_COORDS[myTeam.goalSides[0]].creaseY) < 8 ? myTeam.goalSides[0] : myTeam.goalSides[1])
            : myTeam.goalSides[0];
          const gc = GOAL_COORDS[gSide];
          const tx = gc.creaseX + clamp((match.ball.x - gc.creaseX) * 0.12, -3, 3);
          const ty = gc.creaseY + clamp((match.ball.y - gc.creaseY) * 0.12, -3, 3);
          pc.x = clamp(pc.x + clamp(tx - pc.x, -1.5, 1.5), 1, 62);
          pc.y = clamp(pc.y + clamp(ty - pc.y, -1.5, 1.5), 1, 62);
          return;
        }

        let tx = pc.homeX, ty = pc.homeY;
        if (pc.id === holder.id) {
          tx = goal.creaseX; ty = goal.creaseY;
        } else if (pc.teamSlot === holder.teamSlot) {
          // Teammate advances toward target goal to get open for hook pass
          tx = goal.creaseX + (pc.pos === 'W' ? (pc.homeX < 32 ? -10 : 10) : randInt(-7, 7));
          ty = goal.creaseY + (pc.pos === 'W' ? (pc.homeY < 32 ? -10 : 10) : randInt(-7, 7));
        } else {
          // Defenders & Fielders converge on the Stone carrier!
          const chase = pc.pos === 'D' || pc.teamSlot === targetSlot || Math.hypot(pc.x - holder.x, pc.y - holder.y) < 22;
          if (chase) { tx = holder.x; ty = holder.y; }
        }
        const dx = tx - pc.x, dy = ty - pc.y;
        const dist = Math.hypot(dx, dy) || 1;
        const step = Math.min(dist, speedTiles);
        pc.x = clamp(pc.x + (dx / dist) * step, 2, 61);
        pc.y = clamp(pc.y + (dy / dist) * step, 2, 61);
      });

      // Record carrier yards (~1.5 yds per tile moved)
      const movedYds = randInt(2, 6);
      attTeam.yards += movedYds;
      attTeam.playerStats[holder.id].yards += movedYds;
      match.ball.x = holder.x;
      match.ball.y = holder.y;

      const distToGoal = Math.hypot(goal.x - holder.x, goal.y - holder.y);

      // 1) Check Crush / Tackle / Steal by nearby enemy pieces!
      const nearbyEnemies = match.pieces.filter(e =>
        e.teamSlot !== holder.teamSlot && e.pos !== 'G' && e.stun === 0 &&
        Math.hypot(e.x - holder.x, e.y - holder.y) < 4.8
      );

      let turnoverHappened = false;
      if (nearbyEnemies.length && Math.random() < 0.34) {
        const tackler = pick(nearbyEnemies);
        const tTeam = match.teams[tackler.teamSlot];
        const tForm = D.formations[tTeam.formation] || D.formations.Balanced;
        const crushPower = (tackler.player.ratings.pwr * 0.6 + tackler.player.ratings.spd * 0.4) * tForm.defMod;
        const carrierRes = (holder.player.ratings.pwr * 0.5 + holder.player.ratings.spd * 0.5) * attForm.atkMod * (attTeam.onFire ? 1.12 : 1);

        if (crushPower + rand(0, 26) > carrierRes + rand(0, 24)) {
          // CRUSH & STEAL!
          tTeam.crushes++;
          tTeam.steals++;
          tTeam.playerStats[tackler.id].crushes++;
          tTeam.playerStats[tackler.id].steals++;
          attTeam.playerStats[holder.id].drops++;
          holder.hasBall = false;
          holder.stun = 3;
          tackler.hasBall = true;
          match.ball.holderId = tackler.id;
          match.ball.lastPasserId = null;
          match.ball.lastTeamSlot = tackler.teamSlot;
          tTeam.playerStats[tackler.id].carries++;
          match.effects.push({ type: 'crush', x: holder.x, y: holder.y, color: tTeam.primary, text: 'CRUSH!', ttl: 10 });
          if (Math.random() < 0.35) {
            addMatchLog(match, '💥 ' + tackler.player.name + ' (' + tTeam.abbr + ') CRUSHES ' + holder.player.name + ' and steals the Stone!', 'play');
          }
          turnoverHappened = true;
        }
      }

      // 2) Hook Pass to an open Striker / Wing / Kicker!
      if (!turnoverHappened && distToGoal > 10 && Math.random() < 0.44) {
        const mates = match.pieces.filter(m => m.teamSlot === holder.teamSlot && m.id !== holder.id && m.pos !== 'G');
        if (mates.length) {
          const targetMate = mates.sort((a, b) => Math.hypot(goal.x - a.x, goal.y - a.y) - Math.hypot(goal.x - b.x, goal.y - b.y))[0];
          holder.hasBall = false;
          targetMate.hasBall = true;
          match.ball.lastPasserId = holder.id;
          match.ball.holderId = targetMate.id;
          match.ball.x = targetMate.x;
          match.ball.y = targetMate.y;
          attTeam.playerStats[targetMate.id].carries++;
          match.effects.push({ type: 'pass', x1: holder.x, y1: holder.y, x2: targetMate.x, y2: targetMate.y, color: attTeam.accent, ttl: 6 });
        }
      }

      // 3) SHOT ON GOAL! (Kicker can shoot from further out!)
      const activeHolder = match.pieces.find(p => p.id === match.ball.holderId);
      if (!turnoverHappened && activeHolder && activeHolder.teamSlot === holder.teamSlot) {
        const dGoal = Math.hypot(goal.x - activeHolder.x, goal.y - activeHolder.y);
        const shootRange = activeHolder.player.kicker ? 30 : (activeHolder.pos === 'S' ? 24 : 20);
        if (dGoal <= shootRange && Math.random() < 0.62) {
          // Resolve Shot vs Enemy Goalie!
          attTeam.shots++;
          attTeam.playerStats[activeHolder.id].shots++;
          attTeam.shotsByTarget[defTeam.id] = (attTeam.shotsByTarget[defTeam.id] || 0) + 1;

          const goaliePiece = match.pieces.find(p => p.teamSlot === defTeam.slot && p.pos === 'G' && Math.hypot(p.x - goal.x, p.y - goal.y) < 12)
            || match.pieces.find(p => p.teamSlot === defTeam.slot && p.pos === 'G');
          const gOvr = goaliePiece ? (goaliePiece.player.ratings.skl * 0.65 + goaliePiece.player.ratings.iq * 0.35) : 70;
          const shooterSkill = (activeHolder.player.ratings.skl * 0.65 + activeHolder.player.ratings.pwr * 0.35) * attForm.atkMod * (attTeam.onFire ? 1.18 : 1) * (activeHolder.player.kicker && dGoal > 18 ? 1.12 : 1);
          const distPenalty = Math.max(0, (dGoal - 10) * 1.1);
          const goalChance = clamp(0.36 + (shooterSkill - gOvr * defForm.defMod - distPenalty) * 0.0085, 0.14, 0.68);

          if (Math.random() < goalChance) {
            // GOAL!!
            attTeam.goals++;
            defTeam.ga++;
            attTeam.playerStats[activeHolder.id].goals++;
            if (match.ball.lastPasserId && match.ball.lastPasserId !== activeHolder.id && attTeam.playerStats[match.ball.lastPasserId]) {
              attTeam.playerStats[match.ball.lastPasserId].assists++;
            }
            if (goaliePiece) defTeam.playerStats[goaliePiece.id].ga++;

            // Hot Hand ON FIRE tracking (3 consecutive goals!)
            if (match.lastScorerSlot === attTeam.slot) {
              attTeam.streak++;
            } else {
              match.teams.forEach(t => { t.streak = 0; t.onFire = false; });
              attTeam.streak = 1;
              match.lastScorerSlot = attTeam.slot;
            }
            if (attTeam.streak >= 3 && !attTeam.onFire) {
              attTeam.onFire = true;
              attTeam.onFireCount++;
              addMatchLog(match, '🐉🔥🎤 DRAGON: ' + attTeam.name.toUpperCase() + ' ARE ON FIRE!! THREE STRAIGHT GOALS — HOT HAND ACTIVATED!!', 'dragon');
              match.effects.push({ type: 'fire', x: 32, y: 32, color: '#FF6B00', text: attTeam.abbr + ' ON FIRE!', ttl: 24 });
            }

            const shotType = activeHolder.player.kicker && dGoal > 18 ? 'cuju thunder-kick' : (activeHolder.pos === 'S' ? 'body-strike rocket' : 'war-hook rifle');
            addMatchLog(match, '🚨 GOAL ' + attTeam.abbr + '! ' + activeHolder.player.name + ' buries a ' + shotType + ' into ' + defTeam.abbr + '\'s net! (' + attTeam.abbr + ' ' + attTeam.goals + 'G)', 'goal');
            match.effects.push({ type: 'goal', x: goal.x, y: goal.y, color: attTeam.primary, text: 'GOAL ' + attTeam.abbr + '!', ttl: 18 });
            resetFaceoff(match);
          } else {
            // SAVE BY GOALIE!
            defTeam.saves++;
            if (goaliePiece) defTeam.playerStats[goaliePiece.id].saves++;
            activeHolder.hasBall = false;
            // Clear to a defender/fielder of defTeam
            const clearTarget = match.pieces.find(p => p.teamSlot === defTeam.slot && p.pos !== 'G') || goaliePiece;
            if (clearTarget) {
              clearTarget.hasBall = true;
              match.ball.holderId = clearTarget.id;
              match.ball.lastPasserId = null;
              match.ball.lastTeamSlot = defTeam.slot;
              defTeam.playerStats[clearTarget.id].carries++;
            }
            match.effects.push({ type: 'save', x: goal.creaseX, y: goal.creaseY, color: defTeam.accent, text: 'SAVE!', ttl: 12 });
            if (Math.random() < 0.45 && goaliePiece) {
              addMatchLog(match, '🧤 SAVE! ' + goaliePiece.player.name + ' (' + defTeam.abbr + ') denies ' + activeHolder.player.name + ' at the crease!', 'play');
            }
          }
        }
      }
    }

    // Bout / Match end check
    if (match.boutTicks >= match.ticksPerBout) {
      if (match.bout < match.maxBouts) {
        match.bout++;
        match.boutTicks = 0;
        addMatchLog(match, '🔔 End of Bout ' + (match.bout - 1) + '! Entering Bout ' + match.bout + ' — faceoff at (32,32).', 'play');
        resetFaceoff(match);
      } else {
        // Sudden-death tiebreaker ONLY for 1v1 Crown Clash if tied!
        if (match.isCrownClash && match.teams[0].goals === match.teams[1].goals) {
          match.boutTicks = match.ticksPerBout - 10;
          addMatchLog(match, '⚡ OVERTIME IN THE CROWN CLASH! Next goal claims the Anvil Crown!', 'dia');
        } else {
          finalizeMatch(match);
        }
      }
    }
    return match;
  }

  function finalizeMatch(match) {
    match.finished = true;
    const ranked = match.teams.slice().sort((a, b) =>
      ((b.goals - b.ga) - (a.goals - a.ga)) ||
      (b.goals - a.goals) ||
      (b.crushes - a.crushes)
    );
    const ptsTable = match.isCrownClash ? [4, 0] : [4, 2, 1, 0];
    ranked.forEach((tm, idx) => {
      tm.place = idx + 1;
      tm.ptsAwarded = ptsTable[idx] || 0;
      tm.gd = tm.goals - tm.ga;
    });
    match.rankings = ranked;

    // Check for 4-team Collusion / Tag-Team pile-on!
    if (!match.isCrownClash) {
      const victim = ranked[3];
      const attackers = ranked.slice(0, 3).filter(t => {
        const tot = Object.values(t.shotsByTarget).reduce((s, v) => s + v, 0) || 1;
        return ((t.shotsByTarget[victim.id] || 0) / tot) >= 0.55;
      });
      if (attackers.length >= 2 && Math.random() < 0.22) {
        match.collusionSuspects = { duo: [attackers[0].id, attackers[1].id], victim: victim.id };
      }
    }

    addMatchLog(match, '🏆 FINAL: ' + ranked.map(t => t.place + '. ' + t.abbr + ' (' + t.goals + 'G/' + t.ga + 'GA, GD ' + (t.gd >= 0 ? '+' : '') + t.gd + ')').join(' · '), 'dia');
  }

  function simMatchInstant(match) {
    if (match.isV3 && global.BattleTactics) return global.BattleTactics.simRestOfMatch(match);
    while (!match.finished) stepMatch(match);
    return match;
  }

  // ==================== FRANCHISE STATE & SEASON FLOW ====================
  function createFranchise(userTeamId) {
    const teams = D.teams.map(t => {
      const roster = buildTeamRoster(t);
      const coach = makeCoach(t);
      return {
        ...t,
        formation: t.defaultForm || 'Balanced',
        roster,
        coach,
        standings: { pts: 0, gf: 0, ga: 0, gd: 0, firsts: 0, seconds: 0, thirds: 0, fourths: 0, games: 0 },
        franchiseTitles: t.titles ? t.titles.length : 0
      };
    });

    const state = {
      version: 1,
      season: D.league.startSeason,
      round: 1,
      phase: 'regular', // regular | playoffs_qf | playoffs_sf | crown_clash | offseason
      userTeamId: userTeamId || 'STM',
      userTarget: 'auto',
      teams,
      schedule: generateSchedule(teams),
      playoffs: null,
      draft: null,
      history: D.history100.slice(),
      scandals: D.scandals.slice(),
      records: JSON.parse(JSON.stringify(D.seededRecords)),
      news: [
        { season: 2027, round: 0, voice: 'dia', text: '🙏✨🎤 Dia Gratias: ¡Bienvenidos to the 100th Centennial Season of the Iron Crown Battleball League! 24 clubs, 4 goals per square, and Nason Matlock is hunting the Anvil Crown!' },
        { season: 2027, round: 0, voice: 'silas', text: '📜⚜️ Silas Forgewright: 100 years since the Bellwether Hotel railroad spike charter in Galveston. Aurum Bay holds 6 Anvil Crowns; Dismal Harbor still holds zero.' },
        { season: 2027, round: 0, voice: 'dragon', text: '🐉🔥🎤 DRAGON: FOUR GOALS! TWENTY-EIGHT ARMORED PIECES! IF YOUR GOALIE BLINKS, YOUR SEASON IS OVER!!' }
      ],
      lastRoundResults: [],
      seasonAwardsHistory: []
    };
    return state;
  }

  function applyMatchToFranchise(state, match, countStandings = true) {
    match.rankings.forEach(tm => {
      const ft = state.teams.find(x => x.id === tm.id);
      if (!ft) return;
      if (countStandings) {
        ft.standings.games++;
        ft.standings.pts += tm.ptsAwarded;
        ft.standings.gf += tm.goals;
        ft.standings.ga += tm.ga;
        ft.standings.gd = ft.standings.gf - ft.standings.ga;
        if (tm.place === 1) { ft.standings.firsts++; ft.coach.firsts++; ft.coach.careerFirsts++; }
        if (tm.place === 2) ft.standings.seconds++;
        if (tm.place === 3) ft.standings.thirds++;
        if (tm.place === 4) ft.standings.fourths++;
      }
      // Decrement suspensions for players on this team
      ft.roster.forEach(p => { if (p.suspended > 0) p.suspended--; });

      // Merge player stats & check single-game records!
      Object.entries(tm.playerStats).forEach(([pid, st]) => {
        const pl = ft.roster.find(x => x.id === pid);
        if (!pl) return;
        ['games','goals','assists','shots','saves','ga','crushes','steals','carries','yards','drops'].forEach(k => {
          pl.seasonStats[k] = (pl.seasonStats[k] || 0) + (st[k] || 0);
          pl.careerStats[k] = (pl.careerStats[k] || 0) + (st[k] || 0);
        });
        // Check single-game records
        ['goals','assists','saves','crushes','yards'].forEach(k => {
          if (st[k] > state.records.singleGame[k].val) {
            state.records.singleGame[k] = { val: st[k], player: pl.name, teamId: ft.id, year: state.season };
            pl.story.push(state.season + ' R' + state.round + ': Set ICBL single-game record with ' + st[k] + ' ' + k + '!');
            state.news.unshift({ season: state.season, round: state.round, voice: 'silas', text: '📜⚜️ NEW ICBL RECORD! ' + pl.name + ' (' + ft.abbr + ') erupts for ' + st[k] + ' ' + k + ' in a single match!' });
          }
        });
        if (st.goals >= 4) {
          pl.story.push(state.season + ' R' + state.round + ': Exploded for ' + st.goals + ' goals in ' + match.label + '.');
        }
      });
    });

    // Collusion Scandal check!
    if (match.collusionSuspects) {
      const [tA, tB] = match.collusionSuspects.duo;
      const vic = match.collusionSuspects.victim;
      const teamA = state.teams.find(t => t.id === tA);
      const star = teamA ? teamA.roster.find(p => p.starter && p.pos !== 'G') : null;
      if (star) {
        star.suspended = 1;
        star.story.push(state.season + ' R' + state.round + ': Suspended 1 game in ICBL Collusion Probe (' + tA + '+' + tB + ' pile-on vs ' + vic + ').');
      }
      const entry = {
        year: state.season, teamId: tA, title: 'R' + state.round + ' Tag-Team Collusion Probe',
        severity: 'Suspension',
        desc: 'Commissioner Lafitte investigated ' + tA + ' and ' + tB + ' for brazenly double-teaming ' + vic + '\'s goal. ' + (star ? star.name + ' suspended 1 game.' : 'Heavy fines issued.')
      };
      state.scandals.unshift(entry);
      state.news.unshift({ season: state.season, round: state.round, voice: 'corvin', text: '🐦‍⬛📜 CORVIN BLACKBRIDGE: COLLUSION PROBE! ' + tA + ' & ' + tB + ' accused of tag-teaming ' + vic + '! ' + (star ? star.name + ' hit with 1-game ban!' : '') });
    }
  }

  function advanceRound(state, userCompletedMatch) {
    const roundResults = [];
    if (state.phase === 'regular') {
      const schedRound = state.schedule[state.round - 1];
      schedRound.pods.forEach(pod => {
        if (userCompletedMatch && pod.includes(state.userTeamId)) {
          applyMatchToFranchise(state, userCompletedMatch, true);
          roundResults.push(userCompletedMatch);
        } else {
          const m = createMatch(state, pod, { label: 'R' + state.round + ' · ' + schedRound.type });
          simMatchInstant(m);
          applyMatchToFranchise(state, m, true);
          roundResults.push(m);
        }
      });
      state.lastRoundResults = roundResults;

      // Generate OSN round recap
      const leader = sortStandings(state.teams)[0];
      state.news.unshift({
        season: state.season, round: state.round, voice: 'dia',
        text: '🙏✨🎤 Dia Gratias (Round ' + state.round + '): ' + leader.city + ' ' + leader.name + ' (' + leader.standings.pts + ' pts, GD ' + (leader.standings.gd >= 0 ? '+' : '') + leader.standings.gd + ') pace the ICBL!'
      });

      if (state.round < 12) {
        state.round++;
      } else {
        // Seed 16-Team Playoffs! (6 Division Winners + 10 Wild Cards)
        setupPlayoffs(state);
      }
    } else if (state.phase === 'playoffs_qf') {
      const advancers = [];
      state.playoffs.qfPods.forEach((pod, idx) => {
        let m;
        if (userCompletedMatch && pod.includes(state.userTeamId)) {
          m = userCompletedMatch;
        } else {
          m = createMatch(state, pod, { label: 'Quarterfinal Pod ' + (idx + 1) });
          simMatchInstant(m);
        }
        applyMatchToFranchise(state, m, false);
        roundResults.push(m);
        advancers.push(m.rankings[0].id, m.rankings[1].id); // Top 2 advance!
      });
      state.lastRoundResults = roundResults;
      state.playoffs.qfResults = roundResults.map(m => m.rankings.map(r => ({ id: r.id, abbr: r.abbr, goals: r.goals, ga: r.ga, place: r.place })));
      state.playoffs.sfPods = [
        [advancers[0], advancers[3], advancers[4], advancers[7]],
        [advancers[1], advancers[2], advancers[5], advancers[6]]
      ];
      state.phase = 'playoffs_sf';
      state.news.unshift({ season: state.season, round: 13, voice: 'dragon', text: '🐉🔥🎤 DRAGON: EIGHT CLUBS LEFT! TWO SEMIFINAL PODS — ONLY THE 1ST-PLACE WINNER OF EACH REACHES THE 1v1 CROWN CLASH!!' });
    } else if (state.phase === 'playoffs_sf') {
      const finalists = [];
      state.playoffs.sfPods.forEach((pod, idx) => {
        let m;
        if (userCompletedMatch && pod.includes(state.userTeamId)) {
          m = userCompletedMatch;
        } else {
          m = createMatch(state, pod, { label: 'Semifinal Pod ' + (idx + 1) });
          simMatchInstant(m);
        }
        applyMatchToFranchise(state, m, false);
        roundResults.push(m);
        finalists.push(m.rankings[0].id); // ONLY 1st place advances!
      });
      state.lastRoundResults = roundResults;
      state.playoffs.sfResults = roundResults.map(m => m.rankings.map(r => ({ id: r.id, abbr: r.abbr, goals: r.goals, ga: r.ga, place: r.place })));
      state.playoffs.finalists = finalists;
      state.phase = 'crown_clash';
      const f1 = state.teams.find(t => t.id === finalists[0]);
      const f2 = state.teams.find(t => t.id === finalists[1]);
      state.news.unshift({ season: state.season, round: 14, voice: 'dia', text: '🏆🙏✨ CROWN CLASH SET! 1v1 on the 64×64 square — ' + f1.city + ' ' + f1.name + ' vs ' + f2.city + ' ' + f2.name + '! Both teams dress TWO GOALIES to guard two adjacent goals!' });
    } else if (state.phase === 'crown_clash') {
      const m = userCompletedMatch || simMatchInstant(createMatch(state, state.playoffs.finalists, { label: state.season + ' CROWN CLASH (1v1 FINAL)', isCrownClash: true }));
      applyMatchToFranchise(state, m, false);
      state.lastRoundResults = [m];
      const champ = state.teams.find(t => t.id === m.rankings[0].id);
      const runner = state.teams.find(t => t.id === m.rankings[1].id);
      champ.franchiseTitles++;
      champ.coach.titles++;
      champ.roster.forEach(p => { if (p.starter) p.awards.push(state.season + ' Anvil Crown'); });

      // Compute Season Awards & Records!
      const awards = computeSeasonAwards(state, champ);
      state.playoffs.champion = champ.id;
      state.playoffs.finalScore = m.rankings[0].goals + '-' + m.rankings[1].goals;
      state.history.push({
        year: state.season, champ: champ.id, runner: runner.id,
        score: m.rankings[0].goals + '-' + m.rankings[1].goals,
        mvp: awards.mvp.name + ' (' + awards.mvp.pos + ', ' + awards.mvp.teamAbbr + ')',
        note: state.season + ' 1v1 Crown Clash — ' + champ.city + ' hoists the Anvil Crown!'
      });
      state.news.unshift({ season: state.season, round: 15, voice: 'dia', text: '🏆👑 ' + champ.city.toUpperCase() + ' ' + champ.name.toUpperCase() + ' WIN THE ' + state.season + ' ANVIL CROWN (' + m.rankings[0].goals + '-' + m.rankings[1].goals + ' over ' + runner.abbr + ')! Kettleman Hammer MVP: ' + awards.mvp.name + '!' });

      setupOffseasonDraft(state);
      state.phase = 'offseason';
    }
    if (state.news.length > 80) state.news.length = 80;
    return roundResults;
  }

  function setupPlayoffs(state) {
    const divWinners = D.league.divisions.map(div => sortStandings(state.teams.filter(t => t.division === div))[0]);
    const divWinIds = new Set(divWinners.map(t => t.id));
    const wildCards = sortStandings(state.teams.filter(t => !divWinIds.has(t.id))).slice(0, 10);
    const seeds = sortStandings(divWinners).concat(wildCards).map(t => t.id); // 16 seeds
    // Snake seed into 4 Quarterfinal pods
    const qfPods = [
      [seeds[0], seeds[7], seeds[8],  seeds[15]],
      [seeds[1], seeds[6], seeds[9],  seeds[14]],
      [seeds[2], seeds[5], seeds[10], seeds[13]],
      [seeds[3], seeds[4], seeds[11], seeds[12]]
    ];
    state.playoffs = { seeds, qfPods, qfResults: [], sfPods: [], sfResults: [], finalists: [], champion: null, finalScore: '' };
    state.phase = 'playoffs_qf';
    state.news.unshift({ season: state.season, round: 12, voice: 'dia', text: '🏆 PLAYOFFS SET! 16 clubs enter 4 Quarterfinal pods — Top 2 advance! #1 Seed: ' + seeds[0] + '!' });
  }

  function computeSeasonAwards(state, champTeam) {
    const allPlayers = [];
    state.teams.forEach(t => t.roster.forEach(p => allPlayers.push({ p, t })));

    // Check single-season & career records
    allPlayers.forEach(({ p, t }) => {
      ['goals','assists','saves','crushes','yards'].forEach(k => {
        if ((p.seasonStats[k] || 0) > state.records.singleSeason[k].val) {
          state.records.singleSeason[k] = { val: p.seasonStats[k], player: p.name, teamId: t.id, year: state.season };
        }
        if ((p.careerStats[k] || 0) > state.records.career[k].val) {
          state.records.career[k] = { val: p.careerStats[k], player: p.name, teamId: t.id, year: state.season };
        }
      });
    });

    const mvpScore = ({ p, t }) => (p.seasonStats.goals * 4 + p.seasonStats.assists * 2.5 + p.seasonStats.saves * 0.6 + p.seasonStats.crushes * 0.5 + t.standings.pts * 0.6);
    const mvpEntry = allPlayers.slice().sort((a, b) => mvpScore(b) - mvpScore(a))[0];
    const bootEntry = allPlayers.slice().sort((a, b) => b.p.seasonStats.goals - a.p.seasonStats.goals)[0];
    const keeperEntry = allPlayers.filter(x => x.p.pos === 'G').sort((a, b) => b.p.seasonStats.saves - a.p.seasonStats.saves)[0];
    const crusherEntry = allPlayers.slice().sort((a, b) => b.p.seasonStats.crushes - a.p.seasonStats.crushes)[0];
    const heartEntry = allPlayers.filter(x => x.p.trait === 'Brick by Brick' || x.p.trait === 'Matlock Truck' || x.p.seasonStats.crushes > 15).sort((a, b) => mvpScore(b) - mvpScore(a))[0] || mvpEntry;

    mvpEntry.p.awards.push(state.season + ' Kettleman Hammer MVP');
    mvpEntry.p.story.push(state.season + ': Won the Kettleman Hammer MVP (' + mvpEntry.p.seasonStats.goals + 'G, ' + mvpEntry.p.seasonStats.assists + 'A)!');
    bootEntry.p.awards.push(state.season + ' Golden Boot');
    keeperEntry.p.awards.push(state.season + ' Iron Wall Goalie');
    heartEntry.p.awards.push(state.season + ' Odin & Fae Award');

    const summary = {
      season: state.season,
      champ: champTeam.abbr,
      mvp: { name: mvpEntry.p.name, pos: mvpEntry.p.pos, teamAbbr: mvpEntry.t.abbr, line: mvpEntry.p.seasonStats.goals + 'G ' + mvpEntry.p.seasonStats.assists + 'A' },
      boot: { name: bootEntry.p.name, teamAbbr: bootEntry.t.abbr, val: bootEntry.p.seasonStats.goals },
      keeper: { name: keeperEntry.p.name, teamAbbr: keeperEntry.t.abbr, val: keeperEntry.p.seasonStats.saves },
      crusher: { name: crusherEntry.p.name, teamAbbr: crusherEntry.t.abbr, val: crusherEntry.p.seasonStats.crushes },
      heart: { name: heartEntry.p.name, teamAbbr: heartEntry.t.abbr }
    };
    state.seasonAwardsHistory.unshift(summary);
    return summary;
  }

  function setupOffseasonDraft(state) {
    // Generate 36 rookie prospects (3 rounds for user + AI picks)
    const positions = ['G', 'D', 'F', 'W', 'S'];
    const prospects = [];
    for (let i = 0; i < 40; i++) {
      const pos = positions[i % 5];
      const ovr = clamp(Math.round(70 + Math.random() * 19), 66, 89);
      const p = makePlayer(pos, 'FA', ovr, { age: randInt(19, 22), exp: 1, kicker: (i % 9 === 0) });
      p.story.push((state.season + 1) + ' ICBL Draft Prospect out of ' + p.hometown + '.');
      prospects.push(p);
    }
    prospects.sort((a, b) => b.ovr - a.ovr);
    state.draft = { round: 1, maxRounds: 3, prospects, userPicked: [] };
  }

  function userDraftPick(state, prospectId) {
    if (!state.draft) return null;
    const idx = state.draft.prospects.findIndex(p => p.id === prospectId);
    if (idx === -1) return null;
    const picked = state.draft.prospects.splice(idx, 1)[0];
    const userTeam = state.teams.find(t => t.id === state.userTeamId);
    picked.teamId = userTeam.id;
    picked.story.push((state.season + 1) + ' Draft Rd ' + state.draft.round + ': Selected by ' + userTeam.city + ' ' + userTeam.name + '.');
    userTeam.roster.push(picked);
    // Trim lowest-OVR non-essential reserve to stay at 21
    trimRosterTo21(userTeam);
    state.draft.userPicked.push(picked.name + ' (' + picked.pos + ', ' + picked.ovr + ')');

    // AI picks 6 prospects off the board each round
    const aiTeams = state.teams.filter(t => t.id !== state.userTeamId);
    for (let i = 0; i < 6 && state.draft.prospects.length; i++) {
      const aiP = state.draft.prospects.shift();
      const aiT = pick(aiTeams);
      aiP.teamId = aiT.id;
      aiT.roster.push(aiP);
      trimRosterTo21(aiT);
    }

    state.draft.round++;
    if (state.draft.round > state.draft.maxRounds) {
      startNextSeason(state);
    }
    return picked;
  }

  function trimRosterTo21(team) {
    while (team.roster.length > 21) {
      const goalies = team.roster.filter(p => p.pos === 'G').length;
      const kickers = team.roster.filter(p => p.kicker).length;
      const cuttable = team.roster
        .filter(p => !(p.pos === 'G' && goalies <= 2) && !(p.kicker && kickers <= 1))
        .sort((a, b) => a.ovr - b.ovr);
      const toCut = cuttable[0] || team.roster[team.roster.length - 1];
      const idx = team.roster.indexOf(toCut);
      if (idx !== -1) team.roster.splice(idx, 1);
    }
  }

  function startNextSeason(state) {
    state.season++;
    state.round = 1;
    state.phase = 'regular';
    state.playoffs = null;
    state.draft = null;
    state.lastRoundResults = [];

    state.teams.forEach(t => {
      t.standings = { pts: 0, gf: 0, ga: 0, gd: 0, firsts: 0, seconds: 0, thirds: 0, fourths: 0, games: 0 };
      t.coach.firsts = 0;
      t.roster.forEach(p => {
        p.age++;
        p.exp++;
        p.suspended = 0;
        // Young players progress, vets decline
        const delta = p.age <= 25 ? randInt(0, 3) : p.age >= 32 ? randInt(-3, 0) : randInt(-1, 1);
        p.ovr = clamp(p.ovr + delta, 58, 99);
        p.ratings.spd = clamp(p.ratings.spd + delta, 50, 99);
        p.ratings.pwr = clamp(p.ratings.pwr + delta, 50, 99);
        p.ratings.skl = clamp(p.ratings.skl + delta, 50, 99);
        p.ratings.iq  = clamp(p.ratings.iq + (p.age <= 30 ? 1 : 0), 50, 99);
        p.seasonStats = emptyStats();
      });
      // Replace retired 38+ veterans
      t.roster = t.roster.map(p => {
        if (p.age >= 38) {
          const rep = makePlayer(p.pos, t.id, t.baseOvr - 4, { age: 21, exp: 1, kicker: p.kicker });
          rep.story.push(state.season + ': Signed as rookie replacement for retiring vet ' + p.name + '.');
          return rep;
        }
        return p;
      });
      autoAssignStarters(t.roster, t.formation || t.defaultForm || 'Balanced');
    });

    state.schedule = generateSchedule(state.teams);
    state.news.unshift({ season: state.season, round: 0, voice: 'dia', text: '🙏✨🎤 Dia Gratias: Season ' + state.season + ' is LIVE! Fresh 12-round schedule, Division Wars, and a brand-new race for the Anvil Crown!' });
  }

  function getUserCurrentPod(state) {
    if (state.phase === 'regular') {
      const r = state.schedule[state.round - 1];
      const pod = r.pods.find(p => p.includes(state.userTeamId));
      return { pod, label: 'R' + state.round + ' · ' + r.type, isCrownClash: false };
    }
    if (state.phase === 'playoffs_qf') {
      const idx = state.playoffs.qfPods.findIndex(p => p.includes(state.userTeamId));
      if (idx !== -1) return { pod: state.playoffs.qfPods[idx], label: 'Quarterfinal Pod ' + (idx + 1), isCrownClash: false };
      return { pod: null, label: 'Quarterfinals (Spectating)', isCrownClash: false };
    }
    if (state.phase === 'playoffs_sf') {
      const idx = state.playoffs.sfPods.findIndex(p => p.includes(state.userTeamId));
      if (idx !== -1) return { pod: state.playoffs.sfPods[idx], label: 'Semifinal Pod ' + (idx + 1), isCrownClash: false };
      return { pod: null, label: 'Semifinals (Spectating)', isCrownClash: false };
    }
    if (state.phase === 'crown_clash') {
      const inFinal = state.playoffs.finalists.includes(state.userTeamId);
      return { pod: state.playoffs.finalists, label: state.season + ' CROWN CLASH (1v1 FINAL)', isCrownClash: true, spectating: !inFinal };
    }
    return { pod: null, label: 'Offseason Draft', isCrownClash: false };
  }

  const Sim = {
    GOAL_COORDS, createFranchise, validateRoster, autoAssignStarters, pickActiveLineup,
    generateSchedule, generateCrossroads8, getRivalry, sortStandings, getDivisionCup,
    buildPreGamePreview, createMatch, stepMatch, simMatchInstant, computeTargetWeights,
    advanceRound, userDraftPick, startNextSeason, getUserCurrentPod
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Sim;
  else global.Sim = Sim;
})(typeof window !== 'undefined' ? window : globalThis);
