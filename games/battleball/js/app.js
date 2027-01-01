/* ============================================================================
   ICBL BATTLEBALL — PHONE-FIRST UI CONTROLLER, WATCHABLE SIM & CARD BINDER
   ============================================================================ */
(function () {
  'use strict';

  const SAVE_KEY = 'icbl_battleball_save_v1';
  const D = window.LEAGUE_DATA;
  const Sim = window.Sim;
  const Cards = window.Cards;
  const FC = window.FieldCanvas;
  const SFX = window.SFX;
  const Art = window.BattleArt;
  const BT = window.BattleTactics;
  const S3D = window.BattleScene3D;
  const BP = window.BattlePowers;
  let rendererMode = (S3D && S3D.checkWebGL()) ? '3d' : '2d';
  const SPLASH_KEY = 'icbl_intro_splash';
  let introSplashEnabled = (localStorage.getItem(SPLASH_KEY) !== 'off');
  let lastShownSplashId = 0;
  let splashTimer = null;

  function crownArt(compact = false) {
    return Art.leagueImage('trophy', compact ? 'trophy-small' : 'trophy-art', 'Anvil Crown');
  }
  function championBanner() {
    const po = state && state.playoffs;
    const champ = po && po.champion ? getTeam(po.champion) : null;
    if (!champ) return '';
    return '<div class="card champion-banner">' + crownArt() + '<div>' + Art.crest(champ, 'large') +
      '<div class="card-title">' + state.season + ' CHAMPION</div><strong>' + champ.city + ' ' + champ.name +
      '</strong><div class="sb-meta">Crown Clash ' + (po.finalScore || '') + '</div></div></div>';
  }
  function historicalMVP(h) {
    const text = String(h.mvp || '');
    const m = text.match(/^(.*?)\s*\(([^,]*),\s*([^)]*)\)\s*$/);
    const name = m ? m[1] : text;
    const tid = m ? m[3].trim() : '';
    const d = D.teams.find(t => t.id === tid);
    const src = d ? Art.card({ name }, d) : '';
    return (src ? '<img class="pixel-art history-portrait" loading="lazy" src="' + src + '" alt="">' : '') + text;
  }

  let state = null;
  let activeTab = 'play';
  let subTab = { cards: 'depth', league: 'standings', lore: 'champs' };
  let binderTeamId = 'STM';
  let binderPosFilter = 'ALL';
  let activeMatch = null;
  let matchTimer = null;
  let simSpeed = 1; // 1x, 2x, 4x
  let simPaused = false;
  let lastBoxScoreMatch = null;

  function saveGame() {
    if (!state) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function loadGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.teams && parsed.teams.length === 24) return parsed;
      }
    } catch (e) {}
    return null;
  }

  function getTeam(id) {
    return state ? state.teams.find(t => t.id === id) : D.teams.find(t => t.id === id);
  }

  function findPlayerAnywhere(pid) {
    if (!state) return null;
    for (const t of state.teams) {
      const p = t.roster.find(x => x.id === pid);
      if (p) return { p, t };
      if (t.coach && t.coach.id === pid) return { p: t.coach, t, isCoach: true };
    }
    if (state.draft && state.draft.prospects) {
      const pr = state.draft.prospects.find(x => x.id === pid);
      if (pr) return { p: pr, t: null };
    }
    const hof = D.legends.find(l => l.id === pid);
    if (hof) return { p: hof, t: getTeam(hof.teamId), isHof: true };
    return null;
  }

  function openCardModal(id, type) {
    const found = findPlayerAnywhere(id);
    if (!found) return;
    const modal = document.getElementById('card-modal');
    const shell = document.getElementById('card-modal-shell');
    shell.innerHTML = Cards.renderFullCardHTML(found.p, found.t, {
      isHof: type === 'hof' || found.isHof,
      isCoach: type === 'coach' || found.isCoach
    }) + '<div style="text-align:center;margin-top:10px;"><button class="btn btn-gold" onclick="window.ICBL.closeModal()">Close Card</button></div>';
    modal.classList.add('open');
    if (SFX) SFX.flip();
  }

  function closeModal() {
    document.getElementById('card-modal').classList.remove('open');
  }

  function stopSimLoop() {
    if (matchTimer) { clearInterval(matchTimer); matchTimer = null; }
  }

  function startSimLoop() {
    stopSimLoop();
    const delay = simSpeed === 4 ? 70 : simSpeed === 2 ? 150 : 280;
    matchTimer = setInterval(() => {
      if (!activeMatch || simPaused || activeMatch.finished) return;
      if (activeMatch.isV3 && BT) {
        // Wait for human input on human turn!
        if (BT.isHumanTurn(activeMatch)) return;
        const prevGoals = activeMatch.teams.reduce((s, t) => s + t.goals, 0);
        BT.stepAITurn(activeMatch);
        const newGoals = activeMatch.teams.reduce((s, t) => s + t.goals, 0);
        if (SFX && newGoals > prevGoals) SFX.goal();
        updateLiveArenaDOM();
        if (activeMatch.finished) {
          stopSimLoop();
          if (S3D) S3D.unmount();
          if (SFX) SFX.whistle();
          lastBoxScoreMatch = activeMatch;
          Sim.advanceRound(state, activeMatch);
          saveGame();
          render();
        }
        return;
      }
      const prevGoals = activeMatch.teams.reduce((s, t) => s + t.goals, 0);
      const prevFire = activeMatch.teams.filter(t => t.onFire).length;
      Sim.stepMatch(activeMatch);
      const newGoals = activeMatch.teams.reduce((s, t) => s + t.goals, 0);
      const newFire = activeMatch.teams.filter(t => t.onFire).length;
      if (SFX) {
        if (newFire > prevFire) SFX.onFire();
        else if (newGoals > prevGoals) SFX.goal();
      }
      updateLiveArenaDOM();
      if (activeMatch.finished) {
        stopSimLoop();
        if (SFX) SFX.whistle();
        lastBoxScoreMatch = activeMatch;
        Sim.advanceRound(state, activeMatch);
        saveGame();
        render();
      }
    }, delay);
  }

  function renderTacticalControlsHTML(match) {
    if (!match || !match.isV3 || !BT) return '';
    const humanTurn = BT.isHumanTurn(match);
    const userTm = match.teams.find(t => t.isUser);
    const myUnits = userTm ? match.pieces.filter(p => p.teamSlot === userTm.slot) : [];
    const sel = match.pieces.find(p => p.id === match.selectedId && !p.ko) || null;
    const isMySel = !!(sel && userTm && sel.teamSlot === userTm.slot);
    const mode = match.actionMode || 'move';

    const canMove = humanTurn && isMySel && sel.mp > 0;
    const canJet = humanTurn && isMySel && BT.getJetpackTiles(match, sel).length > 0;
    const canBlade = humanTurn && isMySel && BT.getAdjacentEnemies(match, sel).length > 0;
    const canScoop = humanTurn && isMySel && BT.getScoopTargets(match, sel).length > 0;
    const canThrow = humanTurn && isMySel && BT.getThrowTargets(match, sel).length > 0;

    const rollTxt = match.lastRoll
      ? ('LAST d20: ' + match.lastRoll.label + ' — ' + match.lastRoll.shortStr + ' (vs DC/AC ' + match.lastRoll.dc + ')')
      : (humanTurn ? '⭐ YOUR TURN! Tap a warrior, then tap highlighted squares.' : '🤖 AI Turn in progress...');

    return `
      <div class="tac-roll-banner" id="tac-roll-banner">${rollTxt}</div>
      ${sel ? (() => {
        const selTm = match.teams[sel.teamSlot];
        const port = (window.BattlePortraits && window.BattlePortraits.renderComicPortraitDataURL)
          ? window.BattlePortraits.renderComicPortraitDataURL(sel.player, selTm, {})
          : '';
        const sObj = sel.player.surge && BP ? BP.getPower(sel.player.surge) : null;
        return '<div class="sel-hero-card" style="--sh-pri:' + (selTm ? selTm.primary : '#1D4ED8') + ';--sh-acc:' + (selTm ? selTm.accent : '#FACC15') + '" onclick="window.ICBL.openCard(\'' + sel.id + '\',\'player\')">'
          + '<img class="sel-hero-img" src="' + port + '" alt="' + sel.player.name + '" />'
          + '<div class="sel-hero-info">'
          + '<div class="sel-hero-name">' + sel.player.name + ' <span class="sel-hero-num">#' + sel.player.num + ' ' + sel.pos + '</span></div>'
          + '<div class="sel-hero-stats">MP <b>' + sel.mp + '/' + sel.maxMp + '</b> · AP <b>' + sel.ap + '/' + sel.maxAp + '</b> · HP <b>' + sel.hp + '/' + sel.maxHp + '</b> · AC <b>' + sel.ac + '</b></div>'
          + (sObj ? '<div class="sel-hero-pwr">' + (sel.surgeTurns > 0 ? '⚡ ACTIVE: ' : '⚡ ') + sObj.name + '</div>' : '')
          + '</div></div>';
      })() : ''}
      ${myUnits.length ? `
        <div class="tac-squad-bar">
          ${myUnits.map(u => {
            const cls = u.ko ? 'ko' : (u.id === match.selectedId ? 'selected' : (u.mp + u.ap === 0 ? 'done' : ''));
            return '<button class="tac-unit-btn ' + cls + '" onclick="window.ICBL.selectPiece(\'' + u.id + '\')">'
              + '<div>' + u.pos + ' #' + u.player.num + (u.hasBallId ? '🟡' : '') + (u.surgeTurns > 0 ? '⚡' : '') + '</div>'
              + '<div>' + (u.ko ? '💀 KO' : ('M' + u.mp + ' A' + u.ap + ' ❤️' + u.hp)) + '</div>'
              + '</button>';
          }).join('')}
        </div>
      ` : ''}
      <div class="tac-actions-grid">
        <button class="tac-act-btn ${mode === 'move' ? 'active' : ''}" ${!canMove ? 'disabled' : ''} onclick="window.ICBL.setActionMode('move')">🏃 Move</button>
        <button class="tac-act-btn ${mode === 'jetpack' ? 'active' : ''}" ${!canJet ? 'disabled' : ''} onclick="window.ICBL.setActionMode('jetpack')">🚀 Jet (${sel ? sel.fuel : 0})</button>
        <button class="tac-act-btn danger ${mode === 'blade' ? 'active' : ''}" ${!canBlade ? 'disabled' : ''} onclick="window.ICBL.setActionMode('blade')">⚔️ Blade</button>
        <button class="tac-act-btn danger ${mode === 'tackle' ? 'active' : ''}" ${!canBlade ? 'disabled' : ''} onclick="window.ICBL.setActionMode('tackle')">💥 Tackle</button>
        <button class="tac-act-btn ${mode === 'scoop' ? 'active' : ''}" ${!canScoop ? 'disabled' : ''} onclick="window.ICBL.setActionMode('scoop')">🥍 Scoop</button>
        <button class="tac-act-btn ${mode === 'throw' ? 'active' : ''}" ${!canThrow ? 'disabled' : ''} onclick="window.ICBL.setActionMode('throw')">🟡 Throw</button>
      </div>
      <div class="btn-row" style="margin-top:6px;">
        ${humanTurn ? '<button class="btn btn-gold btn-sm" onclick="window.ICBL.endTurn()">⏭ End Turn</button>' : ''}
        ${sel ? '<button class="btn btn-sm" onclick="window.ICBL.openCard(\'' + sel.id + '\',\'player\')">🃏 #' + sel.player.num + ' Card</button>' : ''}
        <button class="btn btn-sm ${match.autoPlay ? 'btn-green' : ''}" onclick="window.ICBL.toggleAutoPlay()">${match.autoPlay ? '🤖 Auto ON' : '🤖 Auto'}</button>
      </div>
    `;
  }

  function handleV3BoardTap(gx, gy, hitPiece) {
    if (!activeMatch || !activeMatch.isV3 || !BT || activeMatch.finished) return;
    const humanTurn = BT.isHumanTurn(activeMatch);
    const userTm = activeMatch.teams.find(t => t.isUser);
    const sel = activeMatch.pieces.find(p => p.id === activeMatch.selectedId && !p.ko) || null;
    const mode = activeMatch.actionMode || 'move';

    // During human turn, try executing active action on tapped square first!
    if (humanTurn && sel && userTm && sel.teamSlot === userTm.slot) {
      let acted = false;
      if (mode === 'move') acted = BT.movePiece(activeMatch, sel, gx, gy);
      else if (mode === 'jetpack') acted = BT.jetpackJump(activeMatch, sel, gx, gy);
      else if (mode === 'blade' && hitPiece && hitPiece.teamSlot !== sel.teamSlot) acted = BT.bladeStrike(activeMatch, sel, hitPiece);
      else if (mode === 'tackle' && hitPiece && hitPiece.teamSlot !== sel.teamSlot) acted = BT.tackleTarget(activeMatch, sel, hitPiece);
      else if (mode === 'scoop') acted = BT.scoopOrSteal(activeMatch, sel, gx, gy);
      else if (mode === 'throw') acted = BT.throwOrShoot(activeMatch, sel, gx, gy);

      if (acted) {
        if (SFX) SFX.flip();
        if (mode !== 'move') activeMatch.actionMode = 'move';
        updateLiveArenaDOM();
        return;
      }
    }

    // Otherwise: tapping your own warrior selects them; tapping an enemy opens their Trading Card!
    if (hitPiece && !hitPiece.ko) {
      if (userTm && hitPiece.teamSlot === userTm.slot) {
        activeMatch.selectedId = hitPiece.id;
        activeMatch.actionMode = 'move';
        updateLiveArenaDOM();
      } else {
        openCardModal(hitPiece.id, 'player');
      }
    }
  }

  function dismissPlayerSplash() {
    const el = document.getElementById('player-intro-splash');
    if (el) el.remove();
    if (splashTimer) { clearTimeout(splashTimer); splashTimer = null; }
  }

  function showPlayerIntroSplash(piece, team, tag) {
    if (!introSplashEnabled || !piece || !piece.player || !team) return;
    dismissPlayerSplash();
    const pl = piece.player;
    const parts = String(pl.name || 'HERO').trim().split(/\s+/);
    const last = parts.length > 1 ? parts[parts.length - 1] : parts[0];
    const first = parts.length > 1 ? parts.slice(0, -1).join(' ') : '';
    const portrait = (window.BattlePortraits && window.BattlePortraits.renderComicPortraitDataURL)
      ? window.BattlePortraits.renderComicPortraitDataURL(pl, team, {})
      : '';
    const div = document.createElement('div');
    div.id = 'player-intro-splash';
    div.className = 'intro-splash-overlay';
    div.style.setProperty('--sp-pri', team.primary || '#1D4ED8');
    div.style.setProperty('--sp-sec', team.secondary || '#0F172A');
    div.style.setProperty('--sp-acc', team.accent || '#FACC15');
    div.onclick = dismissPlayerSplash;
    div.innerHTML = '<div class="intro-splash-card">'
      + '<div class="intro-splash-tag">' + (tag || '🚨 PLAYER INTRO') + '</div>'
      + '<div class="intro-splash-body">'
      + '<img class="intro-splash-img" src="' + portrait + '" alt="' + pl.name + '" />'
      + '<div class="intro-splash-text">'
      + '<div class="intro-splash-team">' + team.city.toUpperCase() + ' ' + team.name.toUpperCase() + '</div>'
      + (first ? '<div class="intro-splash-first">' + first.toUpperCase() + '</div>' : '')
      + '<div class="intro-splash-last">' + last.toUpperCase() + '</div>'
      + '<div class="intro-splash-meta">#' + pl.num + ' · ' + piece.pos + ' · OVR ' + pl.ovr + '</div>'
      + '</div></div>'
      + '<div class="intro-splash-hint">Tap to dismiss</div></div>';
    document.body.appendChild(div);
    splashTimer = setTimeout(dismissPlayerSplash, 1600);
  }

  function updateLiveArenaDOM() {
    if (!activeMatch) return;
    if (activeMatch.lastSplash && activeMatch.lastSplash.id !== lastShownSplashId) {
      lastShownSplashId = activeMatch.lastSplash.id;
      showPlayerIntroSplash(activeMatch.lastSplash.piece, activeMatch.lastSplash.team, activeMatch.lastSplash.tag);
    }
    if (rendererMode === '3d' && S3D && S3D.checkWebGL()) {
      const stage = document.getElementById('arena-stage');
      if (stage) S3D.mount(stage, activeMatch);
    } else {
      if (S3D) S3D.unmount();
      const canvas = document.getElementById('field-canvas');
      if (canvas) FC.renderMatchCanvas(canvas, activeMatch);
    }
    const tac = document.getElementById('tac-controls-wrap');
    if (tac && activeMatch.isV3) tac.innerHTML = renderTacticalControlsHTML(activeMatch);
    const sb = document.getElementById('live-scoreboard');
    if (sb) sb.innerHTML = renderScoreboardHTML(activeMatch);
    const pbp = document.getElementById('live-pbp');
    if (pbp) {
      pbp.innerHTML = activeMatch.log.slice(0, 22).map(l => '<div class="pbp-item ' + l.voice + '">R' + l.bout + ' · ' + l.text + '</div>').join('');
    }
    const clk = document.getElementById('live-clock');
    if (clk) {
      if (activeMatch.isV3) {
        const tm = activeMatch.teams[activeMatch.activeSlot];
        clk.textContent = 'R' + activeMatch.bout + '/' + activeMatch.maxBouts + ' · ' + (tm ? tm.abbr : '');
      } else {
        const pct = Math.min(100, Math.round((activeMatch.boutTicks / activeMatch.ticksPerBout) * 100));
        clk.textContent = 'BOUT ' + activeMatch.bout + '/4 · ' + pct + '%';
      }
    }
  }

  function renderScoreboardHTML(match) {
    const sides = match.isCrownClash ? ['N+W', 'S+E'] : ['NORTH', 'EAST', 'SOUTH', 'WEST'];
    return match.teams.map((tm, i) => {
      const gd = tm.goals - tm.ga;
      return `
        <div class="sb-team ${tm.onFire ? 'fire' : ''}" style="border-left-color:${tm.primary}">
          <div>
            <div style="font-weight:800;font-size:13px;">${Art.crest(tm)}${tm.abbr} ${tm.isUser ? '⭐' : ''} ${tm.onFire ? '🔥' : ''}</div>
            <div class="sb-meta">${sides[i]} · ${tm.formation} · GD ${gd >= 0 ? '+' : ''}${gd}</div>
          </div>
          <div style="text-align:right">
            <div class="sb-score">${tm.goals}</div>
            <div class="sb-meta">GA ${tm.ga} · SV ${tm.saves}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  // ==================== MAIN RENDER ====================
  function render() {
    const root = document.getElementById('app');
    if (!state) {
      renderTeamSelect(root);
      return;
    }
    const userTeam = getTeam(state.userTeamId);
    const latestNews = state.news[0] ? state.news[0].text : 'Welcome to the Iron Crown Battleball League!';

    root.innerHTML = `
      <header class="topbar">
        <div class="brand">
          <div class="brand-badge brand-art">${Art.crest(userTeam)}</div>
          <div>
            <div class="brand-title">${userTeam.city} ${userTeam.name}</div>
            <div class="brand-sub">${state.season} ICBL · ${phaseLabel()} · ${userTeam.standings.pts} pts (GD ${userTeam.standings.gd >= 0 ? '+' : ''}${userTeam.standings.gd})</div>
          </div>
        </div>
        <div class="top-actions">
          ${Art.leagueImage('logo64', 'top-league-logo', 'Iron Crown Battleball League')}
          <button class="btn btn-sm" onclick="window.ICBL.openRules()">📖 Rules</button>
          <button class="btn btn-sm" onclick="window.ICBL.toggleAudio()">${SFX && SFX.isMuted() ? '🔇' : '🔊'}</button>
        </div>
      </header>
      <div class="osn-ticker">${latestNews}</div>
      <main class="main" id="main-view"></main>
      <nav class="bottom-nav">
        <button class="nav-btn ${activeTab === 'play' ? 'active' : ''}" onclick="window.ICBL.setTab('play')"><span class="ico">🏟️</span>Play</button>
        <button class="nav-btn ${activeTab === 'cards' ? 'active' : ''}" onclick="window.ICBL.setTab('cards')"><span class="ico">🃏</span>Cards</button>
        <button class="nav-btn ${activeTab === 'league' ? 'active' : ''}" onclick="window.ICBL.setTab('league')"><span class="ico">📊</span>League</button>
        <button class="nav-btn ${activeTab === 'lore' ? 'active' : ''}" onclick="window.ICBL.setTab('lore')"><span class="ico">📚</span>Lore</button>
        <button class="nav-btn ${activeTab === 'osn' ? 'active' : ''}" onclick="window.ICBL.setTab('osn')"><span class="ico">🎤</span>OSN</button>
      </nav>
    `;

    const view = document.getElementById('main-view');
    if (activeTab === 'play') renderPlayTab(view);
    else if (activeTab === 'cards') renderCardsTab(view);
    else if (activeTab === 'league') renderLeagueTab(view);
    else if (activeTab === 'lore') renderLoreTab(view);
    else if (activeTab === 'osn') renderOsnTab(view);

    if (activeTab === 'play' && activeMatch) {
      updateLiveArenaDOM();
      const stage = document.getElementById('arena-stage');
      if (stage && rendererMode === '3d' && S3D && S3D.checkWebGL()) {
        stage.onclick = (ev) => {
          const res = S3D.handleTap(ev.clientX, ev.clientY);
          if (res) handleV3BoardTap(res.gx, res.gy, res.piece);
        };
      } else {
        const canvas = document.getElementById('field-canvas');
        if (canvas) {
          canvas.onclick = (ev) => {
            if (activeMatch.isV3 && BT) {
              const rect = canvas.getBoundingClientRect();
              const gx = Math.floor(((ev.clientX - rect.left) / rect.width) * BT.GRID);
              const gy = Math.floor(((ev.clientY - rect.top) / rect.height) * BT.GRID);
              handleV3BoardTap(gx, gy, BT.getPieceAt(activeMatch, gx, gy));
              return;
            }
            const hit = FC.hitTestPiece(canvas, activeMatch, ev.clientX, ev.clientY);
            if (hit) openCardModal(hit.id, 'player');
          };
        }
      }
    } else if (S3D) {
      S3D.unmount();
    }
  }

  function phaseLabel() {
    if (state.phase === 'regular') return 'Round ' + state.round + '/12';
    if (state.phase === 'playoffs_qf') return 'Quarterfinals (16)';
    if (state.phase === 'playoffs_sf') return 'Semifinals (8)';
    if (state.phase === 'crown_clash') return '👑 CROWN CLASH 1v1';
    return 'Offseason Draft';
  }

  function renderTeamSelect(root) {
    const byDiv = {};
    D.league.divisions.forEach(div => { byDiv[div] = D.teams.filter(t => t.division === div); });
    root.innerHTML = `
      <header class="topbar">
        <div class="brand">
          ${Art.league('logo64') || Art.league('logo256') ? Art.leagueImage('logo64', 'brand-art', 'ICBL') : '<div class="brand-badge" style="background:#D4AF37;color:#111">ICBL</div>'}
          <div>
            <div class="brand-title">IRON CROWN BATTLEBALL LEAGUE</div>
            <div class="brand-sub">2027 Centennial Season · 24 Teams · 64×64 4-Goal Arena</div>
          </div>
        </div>
      </header>
      <main class="main">
        ${Art.league('logo256') || Art.league('logo64') ? '<div class="league-hero">' + Art.leagueImage('logo256', 'league-logo', 'Iron Crown Battleball League logo') + '<div><div class="league-hero-title">IRON CROWN</div><div class="league-hero-sub">BATTLEBALL</div></div></div>' : ''}
        <div class="card">
          <div class="card-title">👑 CHOOSE YOUR FRANCHISE (100th Season — 2027)</div>
          <p style="margin:0 0 8px;color:var(--muted);font-size:13px;">
            Pick any of the 24 clubs. Watch 4-team free-for-all Battleball on a 64×64 square grid, set formations &amp; goal targeting intrigue, collect 500+ trading cards (including <strong>Nason Matlock #6</strong> on Aurum Bay!), and chase the 1v1 <strong>Crown Clash</strong> for the Anvil Crown.
          </p>
        </div>
        ${D.league.divisions.map(div => `
          <div class="card">
            <div class="card-title">${div.toUpperCase()} DIVISION</div>
            <div class="team-grid">
              ${byDiv[div].map(t => `
                <button class="team-pick" onclick="window.ICBL.startNew('${t.id}')" style="border-left:5px solid ${t.primary}">
                  <div class="team-pick-heading">${Art.crest(t, 'large')} <span>${t.city} ${t.name}</span></div>
                  <div style="font-size:11px;color:var(--gold);margin:2px 0;">OVR ${t.baseOvr} · ${t.tier.toUpperCase()} · ${t.titles.length} 🏆</div>
                  <div style="font-size:11px;color:var(--muted);">${t.motto}</div>
                </button>
              `).join('')}
            </div>
          </div>
        `).join('')}
      </main>
    `;
  }

  // ==================== TAB 1: PLAY / WATCHABLE SIM / DRAFT ====================
  function renderPlayTab(view) {
    const userTeam = getTeam(state.userTeamId);

    // Offseason Draft View
    if (state.phase === 'offseason' && state.draft) {
      const dr = state.draft;
      view.innerHTML = `
        ${championBanner()}
        <div class="card">
          <div class="card-title">🎓 ${state.season + 1} ICBL ROOKIE DRAFT — ROUND ${dr.round} OF ${dr.maxRounds}</div>
          <p style="margin:0 0 8px;color:var(--muted);font-size:12px;">
            Tap a prospect's name to flip their Trading Card, or click <strong>Draft</strong> to add them to your 21-man roster.
            ${dr.userPicked.length ? '<br><strong style="color:var(--gold)">Your Picks:</strong> ' + dr.userPicked.join(' · ') : ''}
          </p>
          <div class="tbl-wrap">
            <table class="tbl">
              <thead><tr><th>PLAYER</th><th>POS</th><th>AGE</th><th>OVR</th><th>TRAIT</th><th>ACTION</th></tr></thead>
              <tbody>
                ${dr.prospects.slice(0, 18).map(p => `
                  <tr>
                    <td><span class="link-pl" onclick="window.ICBL.openCard('${p.id}','player')">${p.name}</span>${p.kicker ? ' ⚡K' : ''}</td>
                    <td>${p.pos}</td><td>${p.age}</td><td><strong>${p.ovr}</strong></td><td>${p.trait}</td>
                    <td><button class="btn btn-gold btn-sm" onclick="window.ICBL.draftPick('${p.id}')">Draft</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
      return;
    }

    // Active Live Watchable Match
    if (activeMatch && !activeMatch.finished) {
      const userInMatch = activeMatch.teams.find(t => t.isUser);
      const enemies = activeMatch.teams.filter(t => !t.isUser);
      view.innerHTML = `
        <div class="card">
          <div class="card-title">
            <span class="art-label">${activeMatch.isCrownClash ? (crownArt(true) || '👑 ') : '🏟️ '}${activeMatch.label}${window.BattleStadiums ? ' · ' + window.BattleStadiums.getStadiumForMatch(activeMatch).name : ''}</span>
            <span id="live-clock" style="font-family:monospace;white-space:nowrap;flex-shrink:0;font-size:11px;">BOUT ${activeMatch.bout}/4</span>
          </div>
          <div class="arena-wrap">
            <div>
              <div class="canvas-box">
                ${rendererMode === '3d' && S3D && S3D.checkWebGL()
                  ? '<div id="arena-stage" class="arena-stage-3d"></div>'
                  : '<canvas id="field-canvas" width="600" height="600"></canvas>'}
              </div>
              <div id="tac-controls-wrap">${activeMatch.isV3 ? renderTacticalControlsHTML(activeMatch) : ''}</div>
            </div>
            <div>
              <div class="scoreboard-4" id="live-scoreboard">${renderScoreboardHTML(activeMatch)}</div>
              <div class="btn-row" style="margin-bottom:8px;">
                <button class="btn btn-sm ${simPaused ? 'btn-green' : ''}" onclick="window.ICBL.togglePause()">${simPaused ? '▶ Resume' : '⏸ Pause'}</button>
                <button class="btn btn-sm ${simSpeed === 1 ? 'btn-gold' : ''}" onclick="window.ICBL.setSpeed(1)">1x</button>
                <button class="btn btn-sm ${simSpeed === 2 ? 'btn-gold' : ''}" onclick="window.ICBL.setSpeed(2)">2x</button>
                <button class="btn btn-sm ${simSpeed === 4 ? 'btn-gold' : ''}" onclick="window.ICBL.setSpeed(4)">4x</button>
                <button class="btn btn-sm btn-red" onclick="window.ICBL.skipMatch()">⏭ Skip to End</button>
                ${rendererMode === '3d' && S3D && S3D.checkWebGL()
                  ? '<button class="btn btn-sm" onclick="window.ICBL.toggleCamera3D()">' + (S3D.getCameraMode() === 'topdown' ? '🎥 3D Action' : '🗺️ Top-Down') + '</button>'
                  : ''}
                <button class="btn btn-sm" onclick="window.ICBL.toggleRendererMode()">${rendererMode === '3d' ? '📺 2D View' : '🎮 3D WebGL'}</button>
              </div>
              ${userInMatch && !activeMatch.isCrownClash ? `
                <div style="margin-bottom:8px;">
                  <div style="font-size:11px;color:var(--gold);font-weight:800;margin-bottom:4px;">LIVE INTRIGUE TARGETING:</div>
                  <div class="btn-row">
                    <button class="btn btn-sm ${userInMatch.targetOverride === 'auto' ? 'btn-gold' : ''}" onclick="window.ICBL.setLiveTarget('auto')">Auto</button>
                    <button class="btn btn-sm ${userInMatch.targetOverride === 'leader' ? 'btn-gold' : ''}" onclick="window.ICBL.setLiveTarget('leader')">Gang Up Leader</button>
                    ${enemies.map(e => '<button class="btn btn-sm ' + (userInMatch.targetOverride === e.id ? 'btn-gold' : '') + '" onclick="window.ICBL.setLiveTarget(\'' + e.id + '\')">Hit ' + Art.crest(e, 'tiny') + e.abbr + '</button>').join('')}
                  </div>
                </div>
              ` : ''}
              <div style="font-size:11px;color:var(--gold);font-weight:800;margin-bottom:4px;">LIVE OSN PLAY-BY-PLAY:</div>
              <div class="pbp-box" id="live-pbp"></div>
            </div>
          </div>
        </div>
      `;
      return;
    }

    // Pre-game Hub + Last Match Box Score
    const podInfo = Sim.getUserCurrentPod(state);
    const val = Sim.validateRoster(userTeam);
    const previewNotes = podInfo.pod ? Sim.buildPreGamePreview(state, podInfo.pod, { type: podInfo.label }) : [];

    view.innerHTML = `
      ${!val.valid ? `
        <div class="warn-box">
          <strong>⚠️ Roster Validation Error:</strong> ${val.errors.join(' ')}
          <div style="margin-top:6px;"><button class="btn btn-sm btn-gold" onclick="window.ICBL.autoFixRoster()">Auto-Fix Lineup</button></div>
        </div>
      ` : ''}

      <div class="card">
        <div class="card-title">
          <span class="art-label">${podInfo.isCrownClash ? (crownArt(true) || '👑 ') : '⚔️ '}NEXT UP: ${podInfo.label}</span>
          <span>${state.season} Season</span>
        </div>
        ${podInfo.pod ? `
          <div class="scoreboard-4">
            ${podInfo.pod.map((tid, idx) => {
              const t = getTeam(tid);
              const sideLbl = podInfo.isCrownClash ? (idx === 0 ? 'NORTH + WEST (2G)' : 'SOUTH + EAST (2G)') : ['NORTH GOAL','EAST GOAL','SOUTH GOAL','WEST GOAL'][idx];
              return `
                <div class="sb-team" style="border-left-color:${t.primary}">
                  <div>
                    <div style="font-weight:800">${Art.crest(t)}${t.city} ${t.name} ${t.id === state.userTeamId ? '⭐' : ''}</div>
                    <div class="sb-meta">${sideLbl} · ${t.division} · ${t.standings.pts} pts</div>
                  </div>
                  <div style="font-weight:900;color:var(--gold)">${t.baseOvr}</div>
                </div>
              `;
            }).join('')}
          </div>
          <div class="info-box">
            <strong>🔮 Pre-Game Intrigue &amp; Stakes:</strong><br>
            ${previewNotes.map(n => '• ' + n).join('<br>')}
          </div>
          ${podInfo.pod.includes(state.userTeamId) ? `
            <div style="margin-bottom:10px;">
              <div style="font-size:11px;color:var(--gold);font-weight:800;margin-bottom:4px;">COACH FORMATION (CHESS MATCH):</div>
              <div class="btn-row">
                ${Object.values(D.formations).map(f => `
                  <button class="btn btn-sm ${userTeam.formation === f.id ? 'btn-gold' : ''}" onclick="window.ICBL.setFormation('${f.id}')">${f.label}</button>
                `).join('')}
              </div>
            </div>
          ` : ''}
          <div class="btn-row">
            <button class="btn btn-gold" ${!val.valid ? 'disabled' : ''} onclick="window.ICBL.watchMatch()">📺 Watch Live 64×64 Sim</button>
            <button class="btn" ${!val.valid ? 'disabled' : ''} onclick="window.ICBL.quickSimRound()">⚡ Quick Sim Round</button>
          </div>
        ` : `
          <p style="color:var(--muted);margin:0 0 8px;">Your club was eliminated from this playoff round. Sim forward to watch the bracket unfold and reach the Draft!</p>
          <button class="btn btn-gold" onclick="window.ICBL.quickSimRound()">⚡ Sim Playoff Round</button>
        `}
      </div>

      ${lastBoxScoreMatch ? renderBoxScoreCardHTML(lastBoxScoreMatch) : ''}
    `;
  }

  function renderBoxScoreCardHTML(m) {
    const rows = [];
    m.teams.forEach(tm => {
      Object.entries(tm.playerStats).forEach(([pid, st]) => {
        if (st.goals || st.assists || st.saves || st.crushes >= 2) {
          const pl = tm.lineup.find(x => x.id === pid);
          if (pl) rows.push({ pl, tm, st });
        }
      });
    });
    rows.sort((a, b) => (b.st.goals * 4 + b.st.assists * 2 + b.st.saves * 0.5 + b.st.crushes * 0.4) - (a.st.goals * 4 + a.st.assists * 2 + a.st.saves * 0.5 + a.st.crushes * 0.4));

    return `
      <div class="card">
        <div class="card-title">📋 LAST MATCH BOX SCORE — ${m.label}</div>
        ${m.isCrownClash ? '<div class="champion-banner compact">' + crownArt() + '<div><strong>' + Art.label((m.rankings || m.teams)[0].id) + ' wins the Crown Clash</strong></div></div>' : ''}
        <div class="scoreboard-4">
          ${(m.rankings || m.teams).map(tm => `
            <div class="sb-team" style="border-left-color:${tm.primary}">
              <div>
                <div style="font-weight:800">#${tm.place || '-'} ${Art.crest(tm)}${tm.abbr} (+${tm.ptsAwarded || 0} pts)</div>
                <div class="sb-meta">SH ${tm.shots} · SV ${tm.saves} · CR ${tm.crushes}</div>
              </div>
              <div style="text-align:right">
                <div class="sb-score">${tm.goals}-${tm.ga}</div>
                <div class="sb-meta">GD ${tm.gd >= 0 ? '+' : ''}${tm.gd}</div>
              </div>
            </div>
          `).join('')}
        </div>
        <div class="tbl-wrap">
          <table class="tbl">
            <thead><tr><th>PLAYER</th><th>TM</th><th>POS</th><th>G</th><th>A</th><th>SH</th><th>SV</th><th>CR</th><th>YDS</th></tr></thead>
            <tbody>
              ${rows.slice(0, 12).map(({ pl, tm, st }) => `
                <tr>
                  <td><span class="link-pl" onclick="window.ICBL.openCard('${pl.id}','player')">${pl.name}</span></td>
                  <td>${Art.label(tm.id)}</td><td>${pl.pos}</td>
                  <td><strong>${st.goals}</strong></td><td>${st.assists}</td><td>${st.shots}</td>
                  <td>${st.saves}</td><td>${st.crushes}</td><td>${st.yards}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ==================== TAB 2: TRADING CARDS & DEPTH CHART ====================
  function renderCardsTab(view) {
    const userTeam = getTeam(state.userTeamId);
    const st = subTab.cards;
    let body = '';

    if (st === 'depth') {
      const val = Sim.validateRoster(userTeam);
      const starters = userTeam.roster.filter(p => p.starter);
      body = `
        <div class="card">
          <div class="card-title">
            <span>${Art.crest(userTeam)}${userTeam.city} ${userTeam.name} — 21-Man Roster (${starters.length}/7 Starters)</span>
            <button class="btn btn-sm btn-gold" onclick="window.ICBL.autoFixRoster()">Auto-Best 7</button>
          </div>
          ${!val.valid ? '<div class="warn-box">' + val.errors.join(' ') + '</div>' : ''}
          <div style="font-size:11px;color:var(--muted);margin-bottom:8px;">
            Formation: <strong>${userTeam.formation}</strong> · Tap any card to flip for Career Stats &amp; Story, or toggle Starters below.
          </div>
          <div style="margin-bottom:10px;">
            <div style="font-size:11px;color:var(--gold);font-weight:800;margin-bottom:4px;">HEAD COACH CARD</div>
            <div class="binder-grid" style="grid-template-columns:130px;">
              ${Cards.renderCardTileHTML(userTeam.coach, userTeam, { isCoach: true })}
            </div>
          </div>
          <div style="font-size:11px;color:var(--gold);font-weight:800;margin-bottom:6px;">ACTIVE 21-MAN ROSTER CARDS</div>
          <div class="binder-grid">
            ${userTeam.roster.slice().sort((a, b) => (b.starter ? 100 : 0) + b.ovr - ((a.starter ? 100 : 0) + a.ovr)).map(p => `
              <div>
                ${Cards.renderCardTileHTML(p, userTeam)}
                <button class="btn btn-sm ${p.starter ? 'btn-green' : ''}" style="width:100%;margin-top:4px;" onclick="window.ICBL.toggleStarter('${p.id}')">${p.starter ? '★ Starter' : 'Bench'}</button>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } else if (st === 'teams') {
      const t = getTeam(binderTeamId) || userTeam;
      body = `
        <div class="card">
          <div class="card-title">🗂️ TEAM CARD BINDER</div>
          <div class="pills">
            ${state.teams.map(tm => '<button class="pill ' + (tm.id === t.id ? 'active' : '') + '" onclick="window.ICBL.setBinderTeam(\'' + tm.id + '\')">' + Art.crest(tm, 'tiny') + tm.abbr + '</button>').join('')}
          </div>
          <div style="font-size:12px;color:var(--muted);margin-bottom:8px;"><strong>${Art.crest(t)}${t.city} ${t.name}</strong> (${t.division}) — ${t.identity}</div>
          <div class="binder-grid">
            ${Cards.renderCardTileHTML(t.coach, t, { isCoach: true })}
            ${t.roster.slice().sort((a, b) => b.ovr - a.ovr).map(p => Cards.renderCardTileHTML(p, t)).join('')}
          </div>
        </div>
      `;
    } else if (st === 'league') {
      const all = [];
      state.teams.forEach(t => t.roster.forEach(p => all.push({ p, t })));
      const filtered = all.filter(x => binderPosFilter === 'ALL' || x.p.pos === binderPosFilter).sort((a, b) => b.p.ovr - a.p.ovr).slice(0, 36);
      body = `
        <div class="card">
          <div class="card-title">💎 LEAGUE TOP CARDS (504 Active Players)</div>
          <div class="pills">
            ${['ALL','G','D','F','W','S'].map(pos => '<button class="pill ' + (binderPosFilter === pos ? 'active' : '') + '" onclick="window.ICBL.setPosFilter(\'' + pos + '\')">' + pos + '</button>').join('')}
          </div>
          <div class="binder-grid">
            ${filtered.map(({ p, t }) => Cards.renderCardTileHTML(p, t)).join('')}
          </div>
        </div>
      `;
    } else {
      body = `
        <div class="card">
          <div class="card-title">🏆 HALL OF FAME MYTHIC CARDS (100 Years of Legends)</div>
          <div class="binder-grid">
            ${D.legends.map(l => Cards.renderCardTileHTML(l, getTeam(l.teamId), { isHof: true })).join('')}
          </div>
        </div>
      `;
    }

    view.innerHTML = `
      <div class="pills">
        <button class="pill ${st === 'depth' ? 'active' : ''}" onclick="window.ICBL.setSub('cards','depth')">My Depth Chart</button>
        <button class="pill ${st === 'teams' ? 'active' : ''}" onclick="window.ICBL.setSub('cards','teams')">24-Team Binder</button>
        <button class="pill ${st === 'league' ? 'active' : ''}" onclick="window.ICBL.setSub('cards','league')">Top League Cards</button>
        <button class="pill ${st === 'hof' ? 'active' : ''}" onclick="window.ICBL.setSub('cards','hof')">HOF Legends</button>
      </div>
      ${body}
    `;
    bindCardClicks(view);
  }

  function bindCardClicks(container) {
    container.querySelectorAll('[data-card-id]').forEach(el => {
      el.onclick = () => openCardModal(el.getAttribute('data-card-id'), el.getAttribute('data-card-type'));
    });
  }

  // ==================== TAB 3: LEAGUE (STANDINGS, DIV CUP, PLAYOFFS, LEADERS, RECORDS) ====================
  function renderLeagueTab(view) {
    const st = subTab.league;
    let body = '';

    if (st === 'standings') {
      const ranked = Sim.sortStandings(state.teams);
      body = `
        <div class="card">
          <div class="card-title">📊 ICBL STANDINGS (Top 16 Qualify · 1st=4, 2nd=2, 3rd=1, 4th=0)</div>
          <div class="tbl-wrap">
            <table class="tbl">
              <thead><tr><th>#</th><th>TEAM</th><th>DIV</th><th>PTS</th><th>1ST</th><th>GF</th><th>GA</th><th>GD</th></tr></thead>
              <tbody>
                ${ranked.map((t, i) => `
                  <tr class="${t.id === state.userTeamId ? 'me' : ''}" style="${i === 15 ? 'border-bottom:2px solid var(--gold)' : ''}">
                    <td>${i + 1}</td>
                    <td>${Art.crest(t)}${t.city} ${t.name}</td>
                    <td>${t.division}</td>
                    <td><strong>${t.standings.pts}</strong></td>
                    <td>${t.standings.firsts}</td>
                    <td>${t.standings.gf}</td><td>${t.standings.ga}</td>
                    <td>${t.standings.gd >= 0 ? '+' : ''}${t.standings.gd}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (st === 'divcup') {
      const cup = Sim.getDivisionCup(state.teams);
      body = `
        <div class="card">
          <div class="card-title">🏆 DIVISION CUP STANDINGS</div>
          <p style="font-size:12px;color:var(--muted);margin:0 0 8px;">Every club's placement points feed its division's running total. Watch the Division Wars!</p>
          ${cup.map((d, idx) => `
            <div style="margin-bottom:10px;padding:8px;background:var(--panel2);border-radius:8px;">
              <div style="display:flex;justify-content:space-between;font-weight:800;margin-bottom:4px;">
                <span>#${idx + 1} ${d.division} Division</span>
                <span style="color:var(--gold)">${d.pts} PTS (GD ${d.gd >= 0 ? '+' : ''}${d.gd})</span>
              </div>
              <div style="font-size:12px;color:var(--muted);">
                ${d.teams.map(t => '<span class="art-label">' + Art.crest(t) + t.abbr + ' ' + t.standings.pts + 'pts</span>').join(' · ')}
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (st === 'playoffs') {
      const po = state.playoffs;
      if (!po) {
        body = '<div class="card"><div class="card-title">' + (crownArt(true) || '🏆 ') + ' PLAYOFF BRACKET (16 → 8 → 2 → 1v1 CROWN CLASH)</div><p style="color:var(--muted)">Complete all 12 regular-season rounds to lock the 16-team bracket (6 Division Winners + 10 Wild Cards).</p></div>';
      } else {
        body = `
          <div class="card">
            <div class="card-title">🏆 ${state.season} PLAYOFF BRACKET</div>
            <div style="font-weight:800;color:var(--gold);margin-bottom:4px;">QUARTERFINALS (4 Pods · Top 2 Advance)</div>
            <div class="scoreboard-4">
              ${po.qfPods.map((pod, i) => '<div class="sb-team"><div><strong>Pod ' + (i+1) + '</strong><div class="sb-meta">' + pod.map(id => Art.label(id)).join(' · ') + '</div></div></div>').join('')}
            </div>
            ${po.sfPods.length ? `
              <div style="font-weight:800;color:var(--gold);margin:8px 0 4px;">SEMIFINALS (2 Pods · Winner Only Advances)</div>
              <div class="scoreboard-4">
                ${po.sfPods.map((pod, i) => '<div class="sb-team"><div><strong>Semi ' + (i+1) + '</strong><div class="sb-meta">' + pod.map(id => Art.label(id)).join(' · ') + '</div></div></div>').join('')}
              </div>
            ` : ''}
            ${po.finalists.length ? `
              <div style="font-weight:800;color:var(--gold);margin:8px 0 4px;">👑 1v1 CROWN CLASH FINAL (2 Goalies Each!)</div>
              <div class="info-box champion-banner compact">${crownArt()}<strong><span>${Art.label(po.finalists[0])} vs ${Art.label(po.finalists[1])}${po.champion ? ' — 🏆 CHAMPION: ' + Art.label(po.champion) + ' (' + po.finalScore + ')' : ' — Ready to tip off!'}</span></strong></div>
            ` : ''}
          </div>
        `;
      }
    } else if (st === 'leaders') {
      const all = [];
      state.teams.forEach(t => t.roster.forEach(p => all.push({ p, t })));
      const cat = (title, key) => `
        <div class="card">
          <div class="card-title">${title}</div>
          <table class="tbl"><tbody>
            ${all.slice().sort((a, b) => (b.p.seasonStats[key] || 0) - (a.p.seasonStats[key] || 0)).slice(0, 6).map(({ p, t }, i) => `
              <tr><td>${i + 1}</td><td><span class="link-pl" onclick="window.ICBL.openCard('${p.id}','player')">${p.name}</span></td><td>${Art.label(t)}</td><td>${p.pos}</td><td><strong>${p.seasonStats[key] || 0}</strong></td></tr>
            `).join('')}
          </tbody></table>
        </div>
      `;
      body = cat('⚽ GOALS LEADERS', 'goals') + cat('🎯 ASSISTS LEADERS', 'assists') + cat('🧤 GOALIE SAVES LEADERS', 'saves') + cat('💥 CRUSHES LEADERS', 'crushes') + cat('🏃 YARDS LEADERS', 'yards');
    } else {
      const recTbl = (title, obj) => `
        <div class="card">
          <div class="card-title">${title}</div>
          <table class="tbl"><tbody>
            ${Object.entries(obj).map(([k, r]) => '<tr><td style="text-transform:uppercase">' + k + '</td><td><strong>' + r.val + '</strong></td><td>' + Art.crest(r.teamId, 'tiny') + ' ' + r.player + ' (' + r.teamId + ')</td><td>' + r.year + '</td></tr>').join('')}
          </tbody></table>
        </div>
      `;
      body = recTbl('🔥 SINGLE-GAME RECORDS', state.records.singleGame) + recTbl('📈 SINGLE-SEASON RECORDS', state.records.singleSeason) + recTbl('🏛️ ALL-TIME CAREER RECORDS', state.records.career);
    }

    view.innerHTML = `
      <div class="pills">
        <button class="pill ${st === 'standings' ? 'active' : ''}" onclick="window.ICBL.setSub('league','standings')">Standings</button>
        <button class="pill ${st === 'divcup' ? 'active' : ''}" onclick="window.ICBL.setSub('league','divcup')">Division Cup</button>
        <button class="pill ${st === 'playoffs' ? 'active' : ''}" onclick="window.ICBL.setSub('league','playoffs')">Playoffs</button>
        <button class="pill ${st === 'leaders' ? 'active' : ''}" onclick="window.ICBL.setSub('league','leaders')">Leaders</button>
        <button class="pill ${st === 'records' ? 'active' : ''}" onclick="window.ICBL.setSub('league','records')">Records</button>
      </div>
      ${body}
    `;
  }

  // ==================== TAB 4: 100-YEAR LORE & SCANDALS ====================
  function renderLoreTab(view) {
    const st = subTab.lore;
    let body = '';
    if (st === 'champs') {
      body = `
        <div class="card">
          <div class="card-title">🏆 100+ YEARS OF ANVIL CROWN CHAMPIONS (1927–${state.history[state.history.length - 1].year})</div>
          <div class="champion-banner compact">${crownArt()}<div><strong>THE ANVIL CROWN</strong><div class="sb-meta">Latest champion: ${Art.label(state.history[state.history.length - 1].champ)}</div></div></div>
          <div class="tbl-wrap" style="max-height:460px;overflow-y:auto;">
            <table class="tbl">
              <thead><tr><th>YEAR</th><th>CHAMP</th><th>SCORE</th><th>KETTLEMAN HAMMER MVP</th><th>NOTE</th></tr></thead>
              <tbody>
                ${state.history.slice().reverse().map(h => `
                  <tr><td><strong>${h.year}</strong></td><td>${Art.label(h.champ)}</td><td>${h.score}</td><td>${historicalMVP(h)}</td><td style="white-space:normal;min-width:180px;">${h.note}</td></tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (st === 'eras') {
      body = `
        <div class="card">
          <div class="card-title">📜 FOUNDING CHARTER (1927)</div>
          <p style="font-size:12px;margin:0;">${D.league.foundingStory}</p>
        </div>
        <div class="card">
          <div class="card-title">⏳ ICBL ERAS TIMELINE</div>
          ${D.eras.map(e => '<div style="margin-bottom:6px;font-size:12px;"><strong style="color:var(--gold)">' + e.start + '–' + e.end + ' · ' + e.name + ':</strong> ' + e.desc + '</div>').join('')}
        </div>
        <div class="card">
          <div class="card-title">⚖️ LEGENDARY RULE MOMENTS</div>
          ${D.ruleMoments.map(r => '<div style="margin-bottom:6px;font-size:12px;"><strong style="color:var(--gold)">' + r.year + ' · ' + r.name + ':</strong> ' + r.desc + '</div>').join('')}
        </div>
      `;
    } else if (st === 'rivalries') {
      body = `
        <div class="card">
          <div class="card-title">🔥 17 CANONICAL RIVALRIES &amp; TROPHIES</div>
          ${D.rivalries.map(r => '<div style="padding:6px 0;border-bottom:1px solid var(--border);font-size:12px;"><strong style="color:var(--gold)">' + r.name + '</strong> (' + Art.label(r.a) + ' vs ' + Art.label(r.b) + ' · 🏆 ' + r.trophy + ')<br><span style="color:var(--muted)">' + r.desc + '</span></div>').join('')}
        </div>
      `;
    } else {
      body = `
        <div class="card">
          <div class="card-title">🚨 ICBL SCANDAL &amp; COLLUSION ARCHIVE (${state.scandals.length})</div>
          ${state.scandals.map(s => '<div style="padding:6px 0;border-bottom:1px solid var(--border);font-size:12px;"><strong style="color:#f87171">[' + s.year + ' · ' + Art.label(s.teamId) + ' · ' + s.severity + '] ' + s.title + '</strong><br><span style="color:#cbd5e1">' + s.desc + '</span></div>').join('')}
        </div>
      `;
    }

    view.innerHTML = `
      <div class="pills">
        <button class="pill ${st === 'champs' ? 'active' : ''}" onclick="window.ICBL.setSub('lore','champs')">100-Yr Champions</button>
        <button class="pill ${st === 'eras' ? 'active' : ''}" onclick="window.ICBL.setSub('lore','eras')">Eras &amp; Rules</button>
        <button class="pill ${st === 'rivalries' ? 'active' : ''}" onclick="window.ICBL.setSub('lore','rivalries')">Rivalries</button>
        <button class="pill ${st === 'scandals' ? 'active' : ''}" onclick="window.ICBL.setSub('lore','scandals')">Scandal Archive</button>
      </div>
      ${body}
    `;
  }

  // ==================== TAB 5: OSN NEWSROOM & SETTINGS ====================
  function renderOsnTab(view) {
    view.innerHTML = `
      <div class="card">
        <div class="card-title">🎤 O'FAYDIN SPORTS NETWORK (OSN) LIVE WIRE</div>
        <div class="pbp-box" style="max-height:300px;">
          ${state.news.map(n => '<div class="pbp-item ' + n.voice + '"><strong>[' + n.season + ' R' + n.round + ']</strong> ' + n.text + '</div>').join('')}
        </div>
      </div>
      ${state.seasonAwardsHistory.length ? `
        <div class="card">
          <div class="card-title">🏅 RECENT SEASON AWARDS</div>
          ${state.seasonAwardsHistory.map(a => `
            <div style="padding:6px 0;border-bottom:1px solid var(--border);font-size:12px;">
              <strong style="color:var(--gold)">${a.season}</strong> · ${crownArt(true) || '🏆'} ${Art.label(a.champ)} · 🔨 MVP: ${a.mvp.name} (${a.mvp.line}) · ⚽ Boot: ${a.boot.name} (${a.boot.val}G) · 🧤 Wall: ${a.keeper.name} (${a.keeper.val} SV) · 💙 Odin &amp; Fae Award: ${a.heart.name}
            </div>
          `).join('')}
        </div>
      ` : ''}
      <div class="card">
        <div class="card-title">⚙️ FRANCHISE SETTINGS &amp; SAVE</div>
        <div class="btn-row">
          <button class="btn btn-sm" onclick="window.ICBL.toggleIntroSplash()">${introSplashEnabled ? "🎬 Intro Splash: ON" : "🎬 Intro Splash: OFF"}</button>
          <button class="btn btn-sm" onclick="window.ICBL.exportSave()">💾 Export Save JSON</button>
          <button class="btn btn-sm btn-red" onclick="window.ICBL.resetFranchise()">🔄 New Franchise (Pick Team)</button>
        </div>
      </div>
    `;
  }

  // ==================== PUBLIC ACTIONS ====================
  window.ICBL = {
    startNew(teamId) {
      stopSimLoop();
      activeMatch = null;
      lastBoxScoreMatch = null;
      state = Sim.createFranchise(teamId);
      binderTeamId = teamId;
      saveGame();
      activeTab = 'play';
      render();
    },
    setTab(t) { activeTab = t; render(); },
    setSub(tab, val) { subTab[tab] = val; render(); },
    setBinderTeam(id) { binderTeamId = id; render(); },
    setPosFilter(pos) { binderPosFilter = pos; render(); },
    openCard: openCardModal,
    closeModal,
    toggleAudio() { if (SFX) SFX.toggleMute(); render(); },
    setFormation(formId) {
      const t = getTeam(state.userTeamId);
      t.formation = formId;
      Sim.autoAssignStarters(t.roster, formId);
      saveGame();
      render();
    },
    autoFixRoster() {
      const t = getTeam(state.userTeamId);
      Sim.autoAssignStarters(t.roster, t.formation || 'Balanced');
      saveGame();
      render();
    },
    toggleStarter(pid) {
      const t = getTeam(state.userTeamId);
      const p = t.roster.find(x => x.id === pid);
      if (!p) return;
      const curStarters = t.roster.filter(x => x.starter).length;
      if (p.starter) p.starter = false;
      else if (curStarters < 7) p.starter = true;
      saveGame();
      render();
    },
    watchMatch() {
      const podInfo = Sim.getUserCurrentPod(state);
      if (!podInfo.pod) return;
      activeMatch = Sim.createMatch(state, podInfo.pod, { label: podInfo.label, isCrownClash: podInfo.isCrownClash });
      if (BT) BT.initTacticalMatch(activeMatch);
      simPaused = false;
      if (SFX) SFX.whistle();
      render();
      startSimLoop();
    },
    quickSimRound() {
      stopSimLoop();
      const podInfo = Sim.getUserCurrentPod(state);
      let userM = null;
      if (podInfo.pod && podInfo.pod.includes(state.userTeamId)) {
        userM = Sim.createMatch(state, podInfo.pod, { label: podInfo.label, isCrownClash: podInfo.isCrownClash });
        Sim.simMatchInstant(userM);
        lastBoxScoreMatch = userM;
      }
      Sim.advanceRound(state, userM);
      activeMatch = null;
      saveGame();
      render();
    },
    togglePause() { simPaused = !simPaused; render(); },
    toggleViewMode() { if (FC && FC.toggleViewMode) FC.toggleViewMode(); render(); },
    toggleCamera3D() { if (S3D) S3D.toggleCameraMode(); render(); },
    toggleRendererMode() {
      if (rendererMode === '3d') { rendererMode = '2d'; if (S3D) S3D.unmount(); }
      else if (S3D && S3D.checkWebGL()) { rendererMode = '3d'; }
      render();
    },
    selectPiece(pid) {
      if (!activeMatch) return;
      activeMatch.selectedId = pid;
      activeMatch.actionMode = 'move';
      updateLiveArenaDOM();
    },
    setActionMode(mode) {
      if (!activeMatch) return;
      activeMatch.actionMode = mode;
      updateLiveArenaDOM();
    },
    endTurn() {
      if (!activeMatch || !BT) return;
      BT.endCurrentTurn(activeMatch);
      updateLiveArenaDOM();
      if (activeMatch.finished) {
        stopSimLoop();
        if (S3D) S3D.unmount();
        lastBoxScoreMatch = activeMatch;
        Sim.advanceRound(state, activeMatch);
        saveGame();
        render();
      }
    },
    toggleIntroSplash() {
      introSplashEnabled = !introSplashEnabled;
      localStorage.setItem(SPLASH_KEY, introSplashEnabled ? 'on' : 'off');
      render();
    },
    triggerDemoSplash() {
      if (!activeMatch || !activeMatch.pieces.length) return;
      const pc = activeMatch.pieces.find(p => p.id === activeMatch.selectedId) || activeMatch.pieces[0];
      showPlayerIntroSplash(pc, activeMatch.teams[pc.teamSlot], '🚨 GOAL! NAT 20 CRIT!');
    },
    toggleAutoPlay() {
      if (!activeMatch) return;
      activeMatch.autoPlay = !activeMatch.autoPlay;
      updateLiveArenaDOM();
    },
    collectCard(pid) {
      const found = findEntityById(pid, 'player');
      if (!found || !found.entity) return;
      if (BP) BP.ensurePlayerV3(found.entity, true);
      if (!state.collectedCards) state.collectedCards = [];
      if (!state.collectedCards.includes(pid)) state.collectedCards.push(pid);
      saveGame();
      openCardModal(pid, 'player');
    },
    openRules() {
      const modal = document.getElementById('card-modal');
      const shell = document.getElementById('card-modal-shell');
      const surges = BP ? BP.allSurges() : [];
      const stars = BP ? BP.allStars() : [];
      shell.innerHTML = `
        <div class="rules-modal">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:16px;color:#FDE047;">📖 BATTLEBALL v3 — HOW TO PLAY</strong>
            <button class="btn btn-sm btn-gold" onclick="window.ICBL.closeModal()">Close</button>
          </div>
          <h3>♟️ Turn-Based 16×16 Tactical Grid</h3>
          <ul>
            <li>4 teams take turns (6 rounds; 8 rounds in 1v1 Crown Clash where each team guards 2 goals).</li>
            <li>Every warrior gets <b>MP (Movement Points)</b> and <b>AP (Action Points)</b> each turn. Tap a warrior, then tap highlighted squares!</li>
            <li><b>🚀 Jetpack Knight-Jump</b>: Leaps in an L-shape (like a chess knight) over players! Costs 1 Fuel + 1 AP.</li>
            <li><b>🟡 Three Gold Balls</b> are in play at once! Scoop, pass, or rifle them into any enemy goal with your <b>bladed jai alai cesta</b>.</li>
          </ul>
          <h3>🎲 Baldur's Gate d20 Rolls &amp; Cartoon Gore</h3>
          <ul>
            <li>Throws, catches, scoops, blade strikes, tackles, saves &amp; jetpack landings roll <b>d20 + Stat Mod vs DC or Armor Class (AC)</b>.</li>
            <li><b>Nat 20 = CRIT</b> (double damage / auto-goal) · <b>Nat 1 = FUMBLE</b> (dropped ball / stumble).</li>
            <li><b>⚔️ Blade Hits</b> spray cartoon blood &amp; armor sparks! At <b>0 HP</b>, a warrior is <b>KO'd</b> and stretchered off the field.</li>
          </ul>
          <h3>⚡ SURGE Powers (${surges.length} — activate after 2 straight d20 hits, last 3 turns)</h3>
          <ul>${surges.map(s => '<li><b>' + s.icon + ' ' + s.name + ':</b> ' + s.desc + '</li>').join('')}</ul>
          <h3>⭐ STAR Perks (${stars.length} — always active)</h3>
          <ul>${stars.map(s => '<li><b>' + s.icon + ' ' + s.name + ':</b> ' + s.desc + '</li>').join('')}</ul>
          <div style="text-align:center;margin-top:10px;">
            <button class="btn btn-gold" onclick="window.ICBL.closeModal()">Got It — Back to Field!</button>
          </div>
        </div>
      `;
      modal.classList.add('open');
    },
    setSpeed(sp) { simSpeed = sp; if (activeMatch && !activeMatch.finished) startSimLoop(); render(); },
    skipMatch() {
      if (!activeMatch) return;
      stopSimLoop();
      Sim.simMatchInstant(activeMatch);
      lastBoxScoreMatch = activeMatch;
      Sim.advanceRound(state, activeMatch);
      activeMatch = null;
      saveGame();
      render();
    },
    setLiveTarget(tgt) {
      state.userTarget = tgt;
      if (activeMatch) {
        const u = activeMatch.teams.find(t => t.isUser);
        if (u) { u.targetOverride = tgt; Sim.computeTargetWeights(activeMatch); }
      }
      render();
    },
    draftPick(pid) {
      Sim.userDraftPick(state, pid);
      saveGame();
      render();
    },
    exportSave() {
      const blob = new Blob([JSON.stringify(state)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'icbl-battleball-' + state.season + '.json';
      a.click();
    },
    resetFranchise() {
      if (!confirm('Start a brand-new ICBL Battleball franchise?')) return;
      stopSimLoop();
      localStorage.removeItem(SAVE_KEY);
      state = null;
      activeMatch = null;
      lastBoxScoreMatch = null;
      render();
    }
  };

  window.addEventListener('DOMContentLoaded', () => {
    state = loadGame();
    if (state) binderTeamId = state.userTeamId;
    render();
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  });
})();
